<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserHasRole
{
    /**
     * Allow access only to authorized and active users.
     */
    public function handle(
        Request $request,
        Closure $next,
        string ...$roles
    ): Response {
        $user = $request->user();

        // Ensure the request belongs to an authenticated user.
        if (!$user instanceof User) {
            return response()->json([
                'message' => 'Debes iniciar sesión para continuar.',
                'error' => [
                    'code' => 'UNAUTHENTICATED',
                    'message' => 'No se encontró una sesión válida.',
                ],
            ], 401);
        }

        // Reject unsupported application roles.
        if (!$user->hasValidRole()) {
            return response()->json([
                'message' => 'El rol de usuario no está autorizado.',
                'error' => [
                    'code' => 'INVALID_ROLE',
                    'message' => 'La cuenta tiene un rol no reconocido.',
                ],
            ], 403);
        }

        // Verify that the account can access the system.
        if (!$user->canAccessSystem()) {
            return response()->json([
                'message' => 'La cuenta no está habilitada.',
                'error' => [
                    'code' => 'ACCOUNT_ACCESS_DENIED',
                    'message' => 'La cuenta no tiene acceso al sistema.',
                ],
            ], 403);
        }

        // Verify the roles required by the current endpoint.
        if (!in_array($user->role, $roles, true)) {
            return response()->json([
                'message' => 'No tienes permisos para realizar esta acción.',
                'error' => [
                    'code' => 'INSUFFICIENT_PERMISSIONS',
                    'message' => 'Tu rol no permite acceder a este recurso.',
                ],
            ], 403);
        }

        // Continue processing the authorized request.
        return $next($request);
    }
}