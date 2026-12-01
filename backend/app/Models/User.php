<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    /**
     * The attributes that are mass assignable.
     *
     * @var array<int, string>
     */
    protected $fillable = [
        'name',
        'email',
        'phone',
        'avatar',
        'password',
        'role',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var array<int, string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * The attributes that should be cast.
     *
     * @var array<string, string>
     */
    protected $casts = [
        'email_verified_at' => 'datetime',
    ];

    /**
     * Get the permissions for the user.
     */
    public function permissions()
    {
        return $this->hasMany(UserPermission::class);
    }

    public function roles()
    {
        return $this->belongsToMany(Role::class, 'role_user')->withTimestamps();
    }

    /**
     * Get the employee record for the user.
     */
    public function employees()
    {
        return $this->hasMany(Employee::class);
    }

    /**
     * Get the permission names as an array.
     */
    public function getPermissionNamesAttribute()
    {
        $names = $this->permissions->pluck('permission')->all();
        if (\Illuminate\Support\Facades\Schema::hasTable('role_permissions')) {
            $fromRoles = \Illuminate\Support\Facades\DB::table('role_user')
                ->join('role_permissions', 'role_permissions.role_id', '=', 'role_user.role_id')
                ->where('role_user.user_id', $this->id)
                ->pluck('role_permissions.permission')
                ->all();
            $names = array_values(array_unique(array_merge($names, $fromRoles)));
        }

        return $names;
    }

    /**
     * Check if user has a specific permission (direct or via a role).
     */
    public function hasPermission(string $permission): bool
    {
        return in_array($permission, $this->permission_names, true);
    }

    /**
     * Check if user is an admin.
     */
    public function isAdmin(): bool
    {
        return $this->role === 'admin';
    }

    /**
     * Check if user is an employee.
     */
    public function isEmployee(): bool
    {
        return $this->role === 'employee';
    }
}
