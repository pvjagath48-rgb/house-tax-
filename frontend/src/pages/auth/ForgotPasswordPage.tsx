import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { Alert } from '../../components/feedback/Alert';
import { LoadingButton } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { AuthLayout } from '../../layouts/AuthLayout';
import { ApiError } from '../../services/api';
import { authService } from '../../services/auth.service';

const forgotSchema = z.object({
  email: z.string().trim().email('Valid email address is required'),
});

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof forgotSchema>>({
    resolver: zodResolver(forgotSchema),
  });

  const onSubmit = async (values: z.infer<typeof forgotSchema>) => {
    setError(null);
    try {
      await authService.forgotPassword(values.email);
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to send recovery email.');
    }
  };

  return (
    <AuthLayout
      title="Password Recovery"
      subtitle="Enter your registered email address to receive a secure password reset link."
      footerNote={
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 font-medium text-[var(--color-emerald-primary)] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Citizen Login
        </Link>
      }
    >
      {sent ? (
        <Alert
          tone="success"
          title="Recovery Email Dispatched"
          description="If an account matches that email, a password reset link has been sent to your inbox."
        />
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {error && <Alert tone="error" title="Recovery Failed" description={error} />}
          <Input
            label="Email Address"
            type="email"
            required
            placeholder="citizen@example.com"
            error={errors.email?.message}
            {...register('email')}
          />
          <LoadingButton
            type="submit"
            fullWidth
            loading={isSubmitting}
            loadingText="Sending link..."
          >
            Send Reset Link
          </LoadingButton>
        </form>
      )}
    </AuthLayout>
  );
}
