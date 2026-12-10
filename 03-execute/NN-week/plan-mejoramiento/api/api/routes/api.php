<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\EngineerController;
use App\Http\Controllers\Api\EngineerPortalController;
use App\Http\Controllers\Api\LoanController;
use App\Http\Controllers\Api\PlanController;
use App\Http\Controllers\Api\ReportController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {

    /*
    |--------------------------------------------------------------------------
    | Public Authentication
    |--------------------------------------------------------------------------
    */

    Route::post('auth/login', [
        AuthController::class,
        'login',
    ])->middleware('throttle:5,1');

    /*
    |--------------------------------------------------------------------------
    | Public Read-Only Endpoints
    |--------------------------------------------------------------------------
    */

    Route::get('categories', [
        CategoryController::class,
        'index',
    ]);

    Route::get('plans', [
        PlanController::class,
        'index',
    ]);

    Route::get('plans/{plan}', [
        PlanController::class,
        'show',
    ]);

    Route::get('reports/most-requested-plans', [
        ReportController::class,
        'mostRequested',
    ]);

    /*
    |--------------------------------------------------------------------------
    | Authenticated Endpoints
    |--------------------------------------------------------------------------
    */

    Route::middleware('auth:sanctum')->group(function (): void {

        /*
        |--------------------------------------------------------------------------
        | Account Management
        |--------------------------------------------------------------------------
        */

        Route::get('auth/me', [
            AuthController::class,
            'me',
        ]);

        Route::post('auth/logout', [
            AuthController::class,
            'logout',
        ]);

        /*
        |--------------------------------------------------------------------------
        | Administrator Operations
        |--------------------------------------------------------------------------
        */

        Route::middleware('role:admin')->group(function (): void {

            Route::post('plans', [
                PlanController::class,
                'store',
            ]);

            Route::patch('plans/{plan}', [
                PlanController::class,
                'update',
            ]);

            Route::delete('plans/{plan}', [
                PlanController::class,
                'destroy',
            ]);
        });

        /*
        |--------------------------------------------------------------------------
        | Administrator and Operator Operations
        |--------------------------------------------------------------------------
        */

        Route::middleware('role:admin,operator')
            ->group(function (): void {

                // Engineer management.

                Route::get('engineers', [
                    EngineerController::class,
                    'index',
                ]);

                Route::get('engineers/{engineer}', [
                    EngineerController::class,
                    'show',
                ]);

                Route::post('engineers', [
                    EngineerController::class,
                    'store',
                ]);

                Route::patch('engineers/{engineer}', [
                    EngineerController::class,
                    'update',
                ]);

                // Loan management.

                Route::get('loans', [
                    LoanController::class,
                    'index',
                ]);

                Route::get('loans/{loan}', [
                    LoanController::class,
                    'show',
                ]);

                Route::post('loans', [
                    LoanController::class,
                    'store',
                ]);

                // Return management.

                Route::post('loans/{loan}/returns', [
                    LoanController::class,
                    'returnLoan',
                ]);
            });

        /*
        |--------------------------------------------------------------------------
        | Engineer Portal
        |--------------------------------------------------------------------------
        */

        Route::prefix('engineer')
            ->middleware('role:engineer')
            ->name('engineer.')
            ->group(function (): void {

                // Personal profile.

                Route::get('profile', [
                    EngineerPortalController::class,
                    'profile',
                ])->name('profile');

                // Personal dashboard.

                Route::get('dashboard', [
                    EngineerPortalController::class,
                    'dashboard',
                ])->name('dashboard');

                // Personal loan history.

                Route::get('loans', [
                    EngineerPortalController::class,
                    'loans',
                ])->name('loans.index');

                // Individual loan details.

                Route::get('loans/{loan}', [
                    EngineerPortalController::class,
                    'showLoan',
                ])
                    ->whereNumber('loan')
                    ->name('loans.show');

                // Personal return history.

                Route::get('returns', [
                    EngineerPortalController::class,
                    'returns',
                ])->name('returns.index');
            });
    });
});