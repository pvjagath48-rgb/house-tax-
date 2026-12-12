import { zodResolver } from '@hookform/resolvers/zod';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { NIVARA_EASE } from '../../animations/motion';
import { Alert } from '../../components/feedback/Alert';
import { LoadingButton, OutlineButton, PrimaryButton } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Textarea } from '../../components/ui/Textarea';
import { useAuth } from '../../hooks/useAuth';
import { useReducedMotion } from '../../hooks/useReducedMotion';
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

const REGISTRATION_STEPS = [
  {
    id: 0,
    code: '01',
    title: 'Identity',
    subtitle: 'Your legal name and primary citizen email',
    fields: ['fullName', 'email'] as const,
  },
  {
    id: 1,
    code: '02',
    title: 'Residence',
    subtitle: 'Contact number and municipal residential address',
    fields: ['phone', 'address'] as const,
  },
  {
    id: 2,
    code: '03',
    title: 'Security',
    subtitle: 'Set a strong password to protect your records',
    fields: ['password', 'confirmPassword'] as const,
  },
] as const;

export function RegisterPage() {
  const { register: registerCitizen } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();
  const [serverError, setServerError] = useState<string | null>(null);
  const [step, setStep] = useState(0);

  const {
    register,
    handleSubmit,
    trigger,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    mode: 'onTouched',
  });

  const currentStep = REGISTRATION_STEPS[step] ?? REGISTRATION_STEPS[0]!;
  const progressRatio = (step + 1) / REGISTRATION_STEPS.length;
  const emailPreview = watch('email');
  const namePreview = watch('fullName');

  const handleNext = async () => {
    setServerError(null);
    const valid = await trigger([...currentStep.fields]);
    if (valid) {
      setStep((prev) => Math.min(REGISTRATION_STEPS.length - 1, prev + 1));
    }
  };

  const handleBack = () => {
    setServerError(null);
    setStep((prev) => Math.max(0, prev - 1));
  };

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      await registerCitizen(values);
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

  return (
    <AuthLayout
      badge={`STEP ${currentStep.code} OF 03 · CITIZEN ONBOARDING`}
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
      {/* Multi-step Progress Indicator */}
      <div className="mb-6 space-y-3">
        <div className="grid grid-cols-3 gap-2">
          {REGISTRATION_STEPS.map((item, idx) => {
            const isCurrent = idx === step;
            const isCompleted = idx < step;
            return (
              <button
                key={item.code}
                type="button"
                disabled={idx > step}
                onClick={() => {
                  if (idx < step) setStep(idx);
                }}
                className={`flex items-center gap-2 rounded-[var(--radius-sm)] border px-2.5 py-2 text-left transition-colors ${
                  isCurrent
                    ? 'border-[var(--color-lime)]/60 bg-[var(--color-lime-soft)] text-[var(--color-text-primary)]'
                    : isCompleted
                      ? 'cursor-pointer border-[var(--color-emerald-border)] bg-[var(--color-emerald-muted)] text-[var(--color-emerald-primary)]'
                      : 'cursor-default border-white/10 bg-white/[0.02] text-[var(--color-text-muted)]'
                }`}
              >
                <span
                  className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                    isCurrent
                      ? 'bg-[var(--color-lime)] text-[#071008]'
                      : isCompleted
                        ? 'bg-[var(--color-emerald-primary)] text-[#050706]'
                        : 'bg-white/10 text-[var(--color-text-muted)]'
                  }`}
                >
                  {isCompleted ? <Check className="h-3 w-3" aria-hidden="true" /> : item.code}
                </span>
                <span className="truncate text-xs font-medium">{item.title}</span>
              </button>
            );
          })}
        </div>

        <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
          <motion.div
            initial={false}
            animate={{ scaleX: progressRatio }}
            transition={{ duration: reducedMotion ? 0 : 0.35, ease: NIVARA_EASE }}
            className="h-full origin-left bg-gradient-to-r from-[var(--color-emerald-primary)] to-[var(--color-lime)]"
          />
        </div>
        <p className="text-xs text-[var(--color-text-muted)]">{currentStep.subtitle}</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {serverError && <Alert tone="error" title="Registration Error" description={serverError} />}

        <AnimatePresence mode="wait">
          {step === 0 && (
            <motion.div
              key="step-0"
              initial={reducedMotion ? false : { opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: -16 }}
              transition={{ duration: reducedMotion ? 0 : 0.22, ease: NIVARA_EASE }}
              className="space-y-4"
            >
              <Input
                label="Full Name"
                required
                placeholder="e.g., Ananya Rao"
                error={errors.fullName?.message}
                {...register('fullName')}
              />

              <Input
                label="Email Address"
                type="email"
                required
                placeholder="citizen@example.com"
                error={errors.email?.message}
                {...register('email')}
              />
            </motion.div>
          )}

          {step === 1 && (
            <motion.div
              key="step-1"
              initial={reducedMotion ? false : { opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: -16 }}
              transition={{ duration: reducedMotion ? 0 : 0.22, ease: NIVARA_EASE }}
              className="space-y-4"
            >
              <Input
                label="Phone Number"
                type="tel"
                required
                placeholder="+91 9876543210"
                error={errors.phone?.message}
                {...register('phone')}
              />

              <Textarea
                label="Residential Address"
                rows={3}
                required
                placeholder="House / Street / Ward"
                error={errors.address?.message}
                {...register('address')}
              />
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step-2"
              initial={reducedMotion ? false : { opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: -16 }}
              transition={{ duration: reducedMotion ? 0 : 0.22, ease: NIVARA_EASE }}
              className="space-y-4"
            >
              {(namePreview || emailPreview) && (
                <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)]/80 px-3.5 py-2.5 text-xs">
                  <span className="text-[var(--color-text-muted)]">Creating citizen account for </span>
                  <span className="font-semibold text-[var(--color-text-primary)]">
                    {namePreview || emailPreview}
                  </span>
                  {namePreview && emailPreview && (
                    <span className="text-[var(--color-emerald-primary)]"> ({emailPreview})</span>
                  )}
                </div>
              )}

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
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex items-center gap-3 pt-2">
          {step > 0 && (
            <OutlineButton
              type="button"
              onClick={handleBack}
              leftIcon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}
            >
              Back
            </OutlineButton>
          )}

          {step < REGISTRATION_STEPS.length - 1 ? (
            <PrimaryButton
              type="button"
              fullWidth
              onClick={() => void handleNext()}
              rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
            >
              Continue
            </PrimaryButton>
          ) : (
            <LoadingButton
              type="submit"
              fullWidth
              loading={isSubmitting}
              loadingText="Creating account..."
              rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
            >
              Create Citizen Account
            </LoadingButton>
          )}
        </div>
      </form>
    </AuthLayout>
  );
}
