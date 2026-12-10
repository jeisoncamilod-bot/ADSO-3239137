<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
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

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    public function isAdmin(): bool
    {
        return $this->role === self::ROLE_ADMIN;
    }

    public function isOperator(): bool
    {
        return $this->role === self::ROLE_OPERATOR;
    }

    public function isEngineer(): bool
    {
        return $this->role === self::ROLE_ENGINEER;
    }

    public function hasValidRole(): bool
    {
        return in_array($this->role, self::ROLES, true);
    }

    public function canManageInventory(): bool
    {
        return $this->isAdmin();
    }

    public function canManageEngineers(): bool
    {
        return $this->isAdmin() || $this->isOperator();
    }

    public function canManageLoans(): bool
    {
        return $this->isAdmin() || $this->isOperator();
    }

    public function canManageReturns(): bool
    {
        return $this->isAdmin() || $this->isOperator();
    }

    public function canAccessPersonalLoans(): bool
    {
        return $this->isEngineer();
    }

    public function canAccessProfile(): bool
    {
        return $this->hasValidRole();
    }
}