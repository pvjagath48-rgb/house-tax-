import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import {
  getMotionProps,
  staggerContainerVariants,
  staggerItemVariants,
} from '../../animations/motion';
import { Alert } from '../../components/feedback/Alert';
import { LoadingButton } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../hooks/useAuth';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useToast } from '../../hooks/useToast';
import { AuthLayout } from '../../layouts/AuthLayout';
import { ApiError } from '../../services/api';

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const reducedMotion = useReducedMotion();
  const [serverError, setServerError] = useState<string | null>(null);

  const fromPath = (location.state as { from?: string } | null)?.from ?? '/dashboard';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const user = await login(values.email, values.password);
      notify({
        tone: 'success',
        title: 'Welcome back',
        description: `Signed in as ${user.full_name}`,
      });
      const destination =
        user.role === 'admin' || user.role === 'super_admin'
          ? fromPath.startsWith('/admin')
            ? fromPath
            : '/admin/dashboard'
          : fromPath;
      navigate(destination, { replace: true });
    } catch (err) {
      setServerError(
        err instanceof ApiError
          ? err.message
          : 'Unable to sign in. Please verify your credentials.',
      );
    }
  };

  return (
    <AuthLayout
      badge="CITIZEN PORTAL ACCESS"
      title="Citizen Login"
      subtitle="Access your properties, tax assessments, online payments, and digital receipts."
      footerNote={
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-text-muted)]">
          <span>
            New to NIVARA?{' '}
            <Link
              to="/register"
              className="font-medium text-[var(--color-emerald-primary)] hover:underline"
            >
              Create a citizen account
            </Link>
          </span>
          <Link
            to="/admin/login"
            className="font-medium text-[var(--color-emerald-primary)] hover:underline"
          >
            Admin login
          </Link>
        </div>
      }
    >
      <motion.form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        {...getMotionProps(reducedMotion, staggerContainerVariants)}
        className="space-y-4"
      >
        {serverError && <Alert tone="error" title="Sign-in Failed" description={serverError} />}

        <motion.div variants={staggerItemVariants}>
          <Input
            label="Email Address"
            type="email"
            autoComplete="email"
            required
            placeholder="citizen@example.com"
            error={errors.email?.message}
            {...register('email')}
          />
        </motion.div>

        <motion.div variants={staggerItemVariants}>
          <Input
            label="Password"
            type="password"
            autoComplete="current-password"
            required
            placeholder="Enter your password"
            error={errors.password?.message}
            {...register('password')}
          />
        </motion.div>

        <motion.div variants={staggerItemVariants} className="flex justify-end">
          <Link
            to="/forgot-password"
            className="text-xs font-medium text-[var(--color-emerald-primary)] hover:underline"
          >
            Forgot password?
          </Link>
        </motion.div>

        <motion.div variants={staggerItemVariants}>
          <LoadingButton
            type="submit"
            fullWidth
            loading={isSubmitting}
            loadingText="Signing in..."
            rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
          >
            Sign In to Portal
          </LoadingButton>
        </motion.div>
      </motion.form>
    </AuthLayout>
  );
}
