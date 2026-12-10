<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Engineer extends Model
{
    protected $fillable = [
        'employee_code',
        'full_name',
        'email',
        'is_active',
    ];

    /**
     * Define the model attribute casts.
     */
    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }

    /**
     * Get the user account associated with the engineer.
     */
    public function user(): HasOne
    {
        return $this->hasOne(User::class, 'engineer_id');
    }

    /**
     * Get all loans associated with the engineer.
     */
    public function loans(): HasMany
    {
        return $this->hasMany(Loan::class);
    }

    /**
     * Get the engineer's outstanding loans.
     */
    public function activeLoans(): HasMany
    {
        return $this->loans()
            ->whereDoesntHave('loanReturn');
    }

    /**
     * Get the engineer's overdue loans.
     */
    public function overdueLoans(): HasMany
    {
        return $this->activeLoans()
            ->where('due_at', '<', now());
    }

    /**
     * Get the engineer's completed loans.
     */
    public function completedLoans(): HasMany
    {
        return $this->loans()
            ->whereHas('loanReturn');
    }

    /**
     * Determine whether the engineer is active.
     */
    public function isActive(): bool
    {
        return $this->is_active === true;
    }
}