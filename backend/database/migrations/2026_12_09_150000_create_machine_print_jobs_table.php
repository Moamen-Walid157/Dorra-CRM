<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (Schema::hasTable('machine_print_jobs')) {
            return;
        }

        Schema::create('machine_print_jobs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('work_order_id')->nullable()->constrained('work_orders')->nullOnDelete();
            $table->foreignId('machine_id')->constrained('machines')->cascadeOnDelete();
            $table->foreignId('submitted_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('dfe_job_id', 160)->unique();
            $table->string('job_name', 160)->nullable();
            $table->string('original_filename', 255)->nullable();
            $table->unsignedInteger('copies')->default(1);
            $table->string('faces', 8)->default('1');
            $table->string('colors', 40)->nullable();
            $table->string('submit_mode', 16)->default('queue');
            $table->string('status', 32)->default('submitted'); // submitted|ripping|printing|completed|aborted|failed
            $table->unsignedInteger('estimated_impressions')->nullable();
            $table->unsignedInteger('impressions')->nullable(); // actual clicks from press AuditPool
            $table->unsignedInteger('sheets')->nullable();
            $table->json('ink_impressions')->nullable();
            $table->string('asset_unc', 500)->nullable();
            $table->string('jdf_unc', 500)->nullable();
            $table->text('audit_xml')->nullable();
            $table->timestamp('printed_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();

            $table->index(['work_order_id', 'status']);
            $table->index(['machine_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('machine_print_jobs');
    }
};
