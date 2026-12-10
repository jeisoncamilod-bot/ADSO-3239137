<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    public const ROLE_ADMIN = 'admin';
    public const ROLE_OPERATOR = 'operator';
    public const ROLE_ENGINEER = 'engineer';

    public const ROLES = [
        self::ROLE_ADMIN,
        self::ROLE_OPERATOR,
        self::ROLE_ENGINEER,
    ];

    protected $fillable = [
        'name',
        'email',
        'password',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * Define the model attribute casts.
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'engineer_id' => 'integer',
        ];
    }

    /**
     * Get the engineer associated with the user account.
     */
    public function engineer(): BelongsTo
    {
        return $this->belongsTo(Engineer::class);
    }

    /**
     * Determine whether the user is an administrator.
     */
    public function isAdmin(): bool
    {
        return $this->role === self::ROLE_ADMIN;
    }

    /**
     * Determine whether the user is an operator.
     */
    public function isOperator(): bool
    {
        return $this->role === self::ROLE_OPERATOR;
    }

    /**
     * Determine whether the user is an engineer.
     */
    public function isEngineer(): bool
    {
        return $this->role === self::ROLE_ENGINEER;
    }

    /**
     * Determine whether the user has a supported role.
     */
    public function hasValidRole(): bool
    {
        return in_array($this->role, self::ROLES, true);
    }

    /**
     * Determine whether the engineer account is active.
     */
    public function hasActiveEngineer(): bool
    {
        return $this->isEngineer()
            && $this->engineer_id !== null
            && $this->engineer()
                ->where('is_active', true)
                ->exists();
    }

    /**
     * Determine whether the user can access the system.
     */
    public function canAccessSystem(): bool
    {
        if (!$this->hasValidRole()) {
            return false;
        }

        if ($this->isEngineer()) {
            return $this->hasActiveEngineer();
        }

        return $this->isAdmin() || $this->isOperator();
    }

    /**
     * Determine whether the user can manage inventory.
     */
    public function canManageInventory(): bool
    {
        return $this->isAdmin();
    }

    /**
     * Determine whether the user can manage engineers.
     */
    public function canManageEngineers(): bool
    {
        return $this->isAdmin() || $this->isOperator();
    }

    /**
     * Determine whether the user can manage loans.
     */
    public function canManageLoans(): bool
    {
        return $this->isAdmin() || $this->isOperator();
    }

    /**
     * Determine whether the user can manage returns.
     */
    public function canManageReturns(): bool
    {
        return $this->isAdmin() || $this->isOperator();
    }

    /**
     * Determine whether the user can access personal loans.
     */
    public function canAccessPersonalLoans(): bool
    {
        return $this->hasActiveEngineer();
    }

    /**
     * Determine whether the user can access their profile.
     */
    public function canAccessProfile(): bool
    {
        return $this->canAccessSystem();
    }
}