<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

class AuthController extends Controller
{
    /**
     * Authenticate a user and issue an API token.
     */
    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => [
                'required',
                'email',
                'max:180',
            ],
            'password' => [
                'required',
                'string',
            ],
        ]);

        $user = User::query()
            ->where('email', trim($credentials['email']))
            ->first();

        if (
            !$user ||
            !Hash::check(
                $credentials['password'],
                $user->password
            )
        ) {
            throw ValidationException::withMessages([
                'email' => [
                    'Las credenciales proporcionadas son incorrectas.',
                ],
            ]);
        }

        if (!$user->canAccessSystem()) {
            return response()->json([
                'message' => 'La cuenta no tiene acceso al sistema.',
                'error' => [
                    'code' => 'ACCOUNT_ACCESS_DENIED',
                    'message' => 'La cuenta no está habilitada para acceder al sistema.',
                ],
            ], 403);
        }

        if (Hash::needsRehash($user->password)) {
            $user->password = Hash::make(
                $credentials['password']
            );

            $user->save();
        }

        if ($user->isEngineer()) {
            $user->load('engineer');
        }

        $token = $user->createToken(
            'plans-archive-api'
        )->plainTextToken;

        return response()->json([
            'data' => [
                'user' => $user,
                'token' => $token,
                'token_type' => 'Bearer',
            ],
        ]);
    }

    /**
     * Return the authenticated user and account information.
     */
    public function me(Request $request): JsonResponse
    {
        $user = $request->user();

        if (!$user instanceof User) {
            return response()->json([
                'message' => 'No autenticado.',
            ], 401);
        }

        if (!$user->canAccessSystem()) {
            $this->revokeCurrentToken($user);

            return response()->json([
                'message' => 'La cuenta no está habilitada para acceder al sistema.',
                'error' => [
                    'code' => 'ACCOUNT_ACCESS_DENIED',
                    'message' => 'La sesión ya no está autorizada.',
                ],
            ], 401);
        }

        if ($user->isEngineer()) {
            $user->load('engineer');
        }

        return response()->json([
            'data' => $user,
        ]);
    }

    /**
     * Revoke the current API token.
     */
    public function logout(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user instanceof User) {
            $this->revokeCurrentToken($user);
        }

        return response()->json([
            'message' => 'Sesión cerrada correctamente.',
        ]);
    }

    /**
     * Revoke the current personal access token safely.
     */
    private function revokeCurrentToken(User $user): void
    {
        $token = $user->currentAccessToken();

        if ($token instanceof PersonalAccessToken) {
            $token->delete();
        }
    }
}