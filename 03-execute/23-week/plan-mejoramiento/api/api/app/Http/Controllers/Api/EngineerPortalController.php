<?php

namespace App\Http\Controllers\Api;

use App\Models\Engineer;
use App\Models\Loan;
use App\Models\LoanReturn;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;

class EngineerPortalController extends ApiController
{
    private const MAX_ACTIVE_LOANS = 3;

    private const UPCOMING_DEADLINE_HOURS = 48;

    /**
     * Return the authenticated engineer's profile.
     */
    public function profile(Request $request): JsonResponse
    {
        $engineer = $this->resolveEngineer($request);
        $user = $request->user();

        return response()->json([
            'data' => [
                'id' => $engineer->id,
                'user_id' => $user->id,
                'employee_code' => $engineer->employee_code,
                'full_name' => $engineer->full_name,
                'email' => $engineer->email,
                'account_email' => $user->email,
                'role' => $user->role,
                'is_active' => $engineer->is_active,
                'created_at' => $engineer->created_at,
            ],
        ]);
    }

    /**
     * Return personal loan statistics and recent activity.
     */
    public function dashboard(Request $request): JsonResponse
    {
        $engineer = $this->resolveEngineer($request);

        $now = Carbon::now('UTC');

        $loans = $this->personalLoanQuery($engineer);

        $totalLoans = (clone $loans)->count();

        $activeLoans = (clone $loans)
            ->whereDoesntHave('loanReturn')
            ->count();

        $overdueLoans = (clone $loans)
            ->whereDoesntHave('loanReturn')
            ->where('due_at', '<', $now)
            ->count();

        $completedLoans = (clone $loans)
            ->whereHas('loanReturn')
            ->count();

        $upcomingLoans = (clone $loans)
            ->whereDoesntHave('loanReturn')
            ->whereBetween('due_at', [
                $now,
                $now->copy()->addHours(
                    self::UPCOMING_DEADLINE_HOURS
                ),
            ])
            ->count();

        $availableSlots = max(
            0,
            self::MAX_ACTIVE_LOANS - $activeLoans
        );

        $canBorrow = $availableSlots > 0
            && $overdueLoans === 0;

        $recentLoans = (clone $loans)
            ->with(['plan', 'loanReturn'])
            ->orderByDesc('id')
            ->limit(5)
            ->get();

        $pendingLoans = (clone $loans)
            ->whereDoesntHave('loanReturn')
            ->with('plan')
            ->orderBy('due_at')
            ->limit(self::MAX_ACTIVE_LOANS)
            ->get();

        $recentReturns = $this->orderByReturnDate(
            (clone $loans)
                ->whereHas('loanReturn')
                ->with(['plan', 'loanReturn'])
        )
            ->limit(5)
            ->get();

        return response()->json([
            'data' => [
                'engineer' => [
                    'id' => $engineer->id,
                    'employee_code' => $engineer->employee_code,
                    'full_name' => $engineer->full_name,
                    'is_active' => $engineer->is_active,
                ],

                'statistics' => [
                    'total_loans' => $totalLoans,
                    'active_loans' => $activeLoans,
                    'overdue_loans' => $overdueLoans,
                    'completed_loans' => $completedLoans,
                    'upcoming_loans' => $upcomingLoans,
                    'available_slots' => $availableSlots,
                    'max_active_loans' => self::MAX_ACTIVE_LOANS,
                    'can_borrow' => $canBorrow,
                ],

                'recent_loans' => $recentLoans,
                'pending_loans' => $pendingLoans,
                'recent_returns' => $recentReturns,

                'generated_at' => $now->toIso8601String(),
            ],
        ]);
    }

    /**
     * Return paginated loans owned by the engineer.
     */
    public function loans(Request $request): JsonResponse
    {
        $engineer = $this->resolveEngineer($request);

        $validated = $request->validate([
            'status' => [
                'sometimes',
                'string',
                Rule::in([
                    'open',
                    'closed',
                    'overdue',
                ]),
            ],

            'plan_id' => [
                'sometimes',
                'integer',
                'min:1',
            ],
        ]);

        $query = $this->personalLoanQuery($engineer)
            ->with([
                'plan',
                'loanReturn',
            ]);

        if (isset($validated['plan_id'])) {
            $query->where(
                'plan_id',
                $validated['plan_id']
            );
        }

        if (isset($validated['status'])) {
            $status = $validated['status'];

            if ($status === 'closed') {
                $query->whereHas('loanReturn');
            } else {
                $query->whereDoesntHave('loanReturn');

                if ($status === 'overdue') {
                    $query->where(
                        'due_at',
                        '<',
                        Carbon::now('UTC')
                    );
                }
            }
        }

        return $this->collection(
            $query->orderByDesc('id'),
            $request
        );
    }

    /**
     * Return a single loan owned by the engineer.
     */
    public function showLoan(
        Request $request,
        string $loan
    ): JsonResponse {
        $engineer = $this->resolveEngineer($request);

        if (
            !ctype_digit($loan) ||
            filter_var(
                $loan,
                FILTER_VALIDATE_INT,
                ['options' => ['min_range' => 1]]
            ) === false
        ) {
            abort(404, 'Préstamo no encontrado.');
        }

        $record = $this->personalLoanQuery($engineer)
            ->with([
                'plan',
                'loanReturn',
            ])
            ->findOrFail($loan);

        return response()->json([
            'data' => $record,
        ]);
    }

    /**
     * Return the engineer's completed loan history.
     */
    public function returns(Request $request): JsonResponse
    {
        $engineer = $this->resolveEngineer($request);

        $query = $this->personalLoanQuery($engineer)
            ->whereHas('loanReturn')
            ->with([
                'plan',
                'loanReturn',
            ]);

        return $this->collection(
            $this->orderByReturnDate($query),
            $request
        );
    }

    /**
     * Build a loan query restricted to the authenticated engineer.
     */
    private function personalLoanQuery(
        Engineer $engineer
    ): Builder {
        return Loan::query()
            ->where('engineer_id', $engineer->id);
    }

    /**
     * Order completed loans by their return date.
     */
    private function orderByReturnDate(
        Builder $query
    ): Builder {
        return $query
            ->orderByDesc(
                LoanReturn::query()
                    ->select('returned_at')
                    ->whereColumn(
                        'loan_returns.loan_id',
                        'loans.id'
                    )
                    ->limit(1)
            )
            ->orderByDesc('id');
    }

    /**
     * Resolve the engineer from the authenticated account.
     */
    private function resolveEngineer(
        Request $request
    ): Engineer {
        $user = $request->user();

        abort_unless(
            $user instanceof User,
            401,
            'Debes iniciar sesión para continuar.'
        );

        abort_unless(
            $user->isEngineer(),
            403,
            'Esta funcionalidad es exclusiva de los ingenieros.'
        );

        abort_unless(
            $user->engineer_id !== null,
            403,
            'La cuenta no tiene un ingeniero asociado.'
        );

        $engineer = $user->engineer()
            ->where('is_active', true)
            ->first();

        abort_unless(
            $engineer instanceof Engineer,
            403,
            'La cuenta del ingeniero no está habilitada.'
        );

        return $engineer;
    }
}