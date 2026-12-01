<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('machines', function (Blueprint $table) {
            $table->id();
            $table->string('name');                         // Display name e.g. "ماكينة الطباعة HP"
            $table->string('code')->unique();               // URL-safe slug e.g. "hp", "gly"
            $table->string('color', 7)->default('#6366f1'); // Hex color for UI badges
            $table->text('description')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('machines');
    }
};
