import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Alert } from '../../components/feedback/Alert';
import { LoadingButton, OutlineButton } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Textarea } from '../../components/ui/Textarea';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { AuthLayout } from '../../layouts/AuthLayout';
import { ApiError } from '../../services/api';

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required'),
    email: z.string().trim().email('Valid email address is required'),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9\s-]{7,18}$/, 'Enter a valid phone number'),
    address: z.string().trim().min(5, 'Address must be at least 5 characters'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string(),
  })
  .refine((val) => val.password === val.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { register: registerCitizen } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const [verificationEmail, setVerificationEmail] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      const result = await registerCitizen(values);
      if (result.requiresEmailVerification) {
        setVerificationEmail(values.email);
        notify({
          tone: 'info',
          title: 'Verify Your Email',
          description: 'A verification link has been sent to your inbox.',
        });
        return;
      }
      notify({
        tone: 'success',
        title: 'Account Created',
        description: 'Welcome to NIVARA Citizen Portal.',
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(
        err instanceof ApiError ? err.message : 'Registration failed. Please check your details.',
      );
    }
  };

  if (verificationEmail) {
    return (
      <AuthLayout
        title="Verify Your Email"
        subtitle="One last step before entering the citizen portal."
      >
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-[var(--radius-md)] border border-[var(--color-emerald-border)] bg-[var(--color-emerald-muted)] p-4">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-emerald-primary)]" />
            <div>
              <p className="type-label text-[var(--color-text-primary)]">Verification link sent</p>
              <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
                Please confirm the verification link sent to <strong>{verificationEmail}</strong>{' '}
                and then sign in.
              </p>
            </div>
          </div>
          <OutlineButton fullWidth onClick={() => navigate('/login')}>
            Proceed to Citizen Login
          </OutlineButton>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Create Citizen Account"
      subtitle="Register to manage properties, view tax assessments, and pay securely online."
      footerNote={
        <span>
          Already registered?{' '}
          <Link
            to="/login"
            className="font-medium text-[var(--color-emerald-primary)] hover:underline"
          >
            Sign in here
          </Link>
        </span>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {serverError && <Alert tone="error" title="Registration Error" description={serverError} />}

        <Input
          label="Full Name"
          required
          placeholder="e.g., Ananya Rao"
          error={errors.fullName?.message}
          {...register('fullName')}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Email Address"
            type="email"
            required
            placeholder="citizen@example.com"
            error={errors.email?.message}
            {...register('email')}
          />
          <Input
            label="Phone Number"
            type="tel"
            required
            placeholder="+91 9876543210"
            error={errors.phone?.message}
            {...register('phone')}
          />
        </div>

        <Textarea
          label="Residential Address"
          rows={2}
          required
          placeholder="House / Street / Ward"
          error={errors.address?.message}
          {...register('address')}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Password"
            type="password"
            required
            placeholder="Min 8 chars, 1 upper, 1 digit"
            error={errors.password?.message}
            {...register('password')}
          />
          <Input
            label="Confirm Password"
            type="password"
            required
            placeholder="Re-enter password"
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />
        </div>

        <LoadingButton
          type="submit"
          fullWidth
          loading={isSubmitting}
          loadingText="Creating account..."
          rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
        >
          Create Citizen Account
        </LoadingButton>
      </form>
    </AuthLayout>
  );
}
