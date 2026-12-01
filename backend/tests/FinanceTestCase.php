<?php

namespace Tests;

use App\Models\User;
use Illuminate\Foundation\Testing\TestCase as Base;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

abstract class FinanceTestCase extends Base
{
    use CreatesApplication;

    protected function setUp(): void
    {
        foreach ([
            'DB_CONNECTION' => 'sqlite',
            'DB_DATABASE' => ':memory:',
        ] as $key => $value) {
            putenv($key.'='.$value);
            $_ENV[$key] = $value;
            $_SERVER[$key] = $value;
        }
        putenv('DATABASE_URL');
        unset($_ENV['DATABASE_URL'], $_SERVER['DATABASE_URL']);

        parent::setUp();

        config()->set('database.default', 'sqlite');
        config()->set('database.connections.sqlite.database', ':memory:');
        DB::purge('sqlite');
        DB::setDefaultConnection('sqlite');
        DB::reconnect('sqlite');

        $this->bootFinanceSchema();
    }

    protected function bootFinanceSchema(): void
    {
        Schema::create('users', function ($table) {
            $table->id();
            $table->string('name');
            $table->string('email')->unique();
            $table->string('password');
            $table->string('role')->default('employee');
            $table->timestamps();
        });
        Schema::create('user_permissions', function ($table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('permission');
            $table->timestamps();
            $table->unique(['user_id', 'permission']);
        });
        Schema::create('clients', function ($table) {
            $table->id();
            $table->string('name');
            $table->string('client_type')->nullable();
            $table->boolean('has_contract')->default(false);
            $table->decimal('balance', 18, 2)->nullable();
            $table->timestamps();
        });
        Schema::create('work_orders', function ($table) {
            $table->id();
            $table->string('invoice_number')->unique();
            $table->unsignedBigInteger('client_id');
            $table->decimal('total', 15, 2)->default(0);
            $table->string('status')->default('confirmed');
            $table->date('delivery_date')->nullable();
            $table->timestamps();
        });
        Schema::create('finance_invoices', function ($table) {
            $table->id();
            $table->string('invoice_number');
            $table->string('from_name')->default('Dorra');
            $table->string('to_name')->default('Client');
            $table->date('date');
            $table->date('due_date')->nullable();
            $table->decimal('total', 15, 2)->default(0);
            $table->string('status')->default('sent');
            $table->timestamps();
        });
        Schema::create('finance_vendors', function ($table) {
            $table->id();
            $table->string('name');
            $table->timestamps();
        });

        $this->artisan('migrate', [
            '--path' => 'database/migrations/2026_11_10_120000_create_finance_treasury_module.php',
            '--force' => true,
        ]);
    }

    protected function makeUser(string $role = 'admin', string $email = 'admin@test.local'): User
    {
        return User::create([
            'name' => $role,
            'email' => $email,
            'password' => bcrypt('secret-secret'),
            'role' => $role,
        ]);
    }
}
