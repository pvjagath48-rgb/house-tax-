import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Alert } from '../../components/feedback/Alert';
import { LoadingButton } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useToast } from '../../hooks/useToast';
import { AuthLayout } from '../../layouts/AuthLayout';
import { ApiError } from '../../services/api';
import { authService } from '../../services/auth.service';

const resetSchema = z
  .object({
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const { notify } = useToast();
  const [error, setError] = useState<string | null>(null);

  const recoveryToken = useMemo(() => {
    const hash = window.location.hash.replace(/^#/, '');
    const hashParams = new URLSearchParams(hash);
    const searchParams = new URLSearchParams(window.location.search);
    return hashParams.get('access_token') ?? searchParams.get('access_token') ?? undefined;
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof resetSchema>>({
    resolver: zodResolver(resetSchema),
  });

  const onSubmit = async (values: z.infer<typeof resetSchema>) => {
    setError(null);
    try {
      await authService.resetPassword({
        accessToken: recoveryToken,
        newPassword: values.newPassword,
        confirmPassword: values.confirmPassword,
      });
      notify({
        tone: 'success',
        title: 'Password Updated',
        description: 'You can now sign in with your new password.',
      });
      navigate('/login', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to reset password.');
    }
  };

  return (
    <AuthLayout
      title="Set New Password"
      subtitle="Choose a strong password for your NIVARA citizen account."
      footerNote={
        <Link
          to="/login"
          className="font-medium text-[var(--color-emerald-primary)] hover:underline"
        >
          Return to Login
        </Link>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {!recoveryToken && (
          <Alert
            tone="warning"
            title="Recovery Link Required"
            description="Open this page from the password reset link sent to your email, or request a new recovery link if yours has expired."
          />
        )}
        {error && <Alert tone="error" title="Reset Failed" description={error} />}
        <Input
          label="New Password"
          type="password"
          required
          error={errors.newPassword?.message}
          {...register('newPassword')}
        />
        <Input
          label="Confirm New Password"
          type="password"
          required
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <LoadingButton type="submit" fullWidth loading={isSubmitting} loadingText="Updating...">
          Update Password
        </LoadingButton>
      </form>
    </AuthLayout>
  );
}
