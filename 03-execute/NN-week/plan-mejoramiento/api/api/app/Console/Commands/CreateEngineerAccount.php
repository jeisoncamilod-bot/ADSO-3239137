<?php

namespace App\Console\Commands;

use App\Models\Engineer;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;
use RuntimeException;

class CreateEngineerAccount extends Command
{
    protected $signature = 'engineer:create-account
                            {engineer_id : Existing engineer identifier}
                            {email : Account email address}';

    protected $description = 'Create a secure account for an active engineer';

    public function handle(): int
    {
        $engineerId = $this->argument('engineer_id');

        $email = strtolower(
            trim((string) $this->argument('email'))
        );

        $validator = Validator::make([
            'engineer_id' => $engineerId,
            'email' => $email,
        ], [
            'engineer_id' => [
                'required',
                'integer',
                'min:1',
                'exists:engineers,id',
            ],
            'email' => [
                'required',
                'email',
                'max:180',
                'unique:users,email',
            ],
        ]);

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $error) {
                $this->error($error);
            }

            return self::FAILURE;
        }

        $engineer = Engineer::query()->find($engineerId);

        if (!$engineer || !$engineer->is_active) {
            $this->error('The engineer does not exist or is inactive.');

            return self::FAILURE;
        }

        if ($engineer->user()->exists()) {
            $this->error('The engineer already has a user account.');

            return self::FAILURE;
        }

        $this->info('Engineer account configuration');

        $this->table(
            ['Field', 'Value'],
            [
                ['Engineer ID', $engineer->id],
                ['Employee code', $engineer->employee_code],
                ['Full name', $engineer->full_name],
                ['Email', $email],
                ['Role', User::ROLE_ENGINEER],
            ]
        );

        $password = $this->secret('Enter the account password');

        $confirmation = $this->secret('Confirm the account password');

        $passwordValidator = Validator::make([
            'password' => $password,
            'password_confirmation' => $confirmation,
        ], [
            'password' => [
                'required',
                'confirmed',
                Password::min(12)
                    ->mixedCase()
                    ->numbers()
                    ->symbols(),
            ],
        ]);

        if ($passwordValidator->fails()) {
            foreach ($passwordValidator->errors()->all() as $error) {
                $this->error($error);
            }

            return self::FAILURE;
        }

        if (!$this->confirm('Create this engineer account?', false)) {
            $this->warn('Account creation cancelled.');

            return self::FAILURE;
        }

        try {
            $user = DB::transaction(function () use (
                $engineerId,
                $email,
                $password
            ): User {
                $engineer = Engineer::query()
                    ->lockForUpdate()
                    ->findOrFail($engineerId);

                if (!$engineer->is_active) {
                    throw new RuntimeException(
                        'The engineer is inactive.'
                    );
                }

                if ($engineer->user()->exists()) {
                    throw new RuntimeException(
                        'The engineer already has an account.'
                    );
                }

                if (User::query()->where('email', $email)->exists()) {
                    throw new RuntimeException(
                        'The email address is already registered.'
                    );
                }

                $user = new User();

                $user->name = $engineer->full_name;
                $user->email = $email;
                $user->password = Hash::make($password);
                $user->role = User::ROLE_ENGINEER;

                $user->engineer()->associate($engineer);

                $user->save();

                return $user;
            });
        } catch (RuntimeException $exception) {
            if (get_class($exception) === RuntimeException::class) {
                $this->error($exception->getMessage());
            } else {
                $this->error('The engineer account could not be created.');
            }

            return self::FAILURE;
        }

        $this->newLine();

        $this->info('Engineer account created successfully.');

        $this->table(
            ['Field', 'Value'],
            [
                ['User ID', $user->id],
                ['Engineer ID', $user->engineer_id],
                ['Name', $user->name],
                ['Email', $user->email],
                ['Role', $user->role],
            ]
        );

        return self::SUCCESS;
    }
}