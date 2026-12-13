import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation } from 'react-router';
import { FormAlert } from '../components/forms/FormAlert.tsx';
import { PasswordField } from '../components/forms/PasswordField.tsx';
import { Button } from '../components/ui/Button.tsx';
import { TextField } from '../components/ui/TextField.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useToast } from '../contexts/ToastContext.tsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';
import { applyServerErrors } from '../utils/formErrors.ts';
import { PASSWORD_HINT, registerSchema, type RegisterValues } from '../validation/auth.ts';

export function RegisterPage() {
  useDocumentTitle('Sign up');
  const { register: createAccount } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({ resolver: zodResolver(registerSchema) });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const user = await createAccount(values);
      toast.success(`Welcome to Encore, ${user.name.split(' ')[0]}!`);
    } catch (error) {
      setFormError(
        applyServerErrors(error, setError, ['name', 'email', 'password'], {
          'Email is already registered': 'email',
        }),
      );
    }
  });

  return (
    <>
      <h1 className="text-2xl font-semibold">Create your account</h1>
      <p className="mt-1 text-sm text-muted">Book tickets in seconds and keep them in one place.</p>

      <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
        <FormAlert message={formError} />
        <TextField
          label="Name"
          autoComplete="name"
          error={errors.name?.message}
          {...register('name')}
        />
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <PasswordField
          label="Password"
          autoComplete="new-password"
          hint={PASSWORD_HINT}
          error={errors.password?.message}
          {...register('password')}
        />
        <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
          Create account
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        Already have an account?{' '}
        <Link
          to="/login"
          state={location.state}
          className="font-medium text-accent hover:underline"
        >
          Log in
        </Link>
      </p>
    </>
  );
}
