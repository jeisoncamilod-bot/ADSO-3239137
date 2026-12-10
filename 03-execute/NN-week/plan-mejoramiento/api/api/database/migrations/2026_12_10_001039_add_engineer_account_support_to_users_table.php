<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Add engineer account support to the users table.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->foreignId('engineer_id')
                ->nullable()
                ->unique()
                ->constrained('engineers')
                ->restrictOnDelete();
        });
    }

    /**
     * Remove engineer account support from the users table.
     */
    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropForeign(['engineer_id']);
            $table->dropUnique(['engineer_id']);
            $table->dropColumn('engineer_id');
        });
    }
};