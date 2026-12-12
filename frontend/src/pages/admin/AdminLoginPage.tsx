import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'framer-motion';
import { ShieldCheck } from 'lucide-react';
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

const adminLoginSchema = z.object({
  email: z.string().trim().email('Please enter a valid municipal administrator email'),
  password: z.string().min(1, 'Password is required'),
});

type AdminLoginFormValues = z.infer<typeof adminLoginSchema>;

export function AdminLoginPage() {
  const { login, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const reducedMotion = useReducedMotion();
  const [serverError, setServerError] = useState<string | null>(null);

  const requestedFrom = (location.state as { from?: string } | null)?.from;
  const targetRoute =
    requestedFrom && requestedFrom.startsWith('/admin') ? requestedFrom : '/admin/dashboard';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AdminLoginFormValues>({
    resolver: zodResolver(adminLoginSchema),
  });

  const onSubmit = async (values: AdminLoginFormValues) => {
    setServerError(null);
    try {
      const user = await login(values.email, values.password);
      if (user.role !== 'admin' && user.role !== 'super_admin') {
        await logout();
        setServerError(
          'Access denied: Citizen accounts cannot sign in to the Municipal Administration Console.',
        );
        return;
      }

      notify({
        tone: 'success',
        title: 'Administrator Authenticated',
        description: `Signed in as ${user.full_name} (${user.role.replace('_', ' ').toUpperCase()})`,
      });
      navigate(targetRoute, { replace: true });
    } catch (err) {
      setServerError(
        err instanceof ApiError
          ? err.message
          : 'Unable to sign in. Please verify your administrator credentials.',
      );
    }
  };

  return (
    <AuthLayout
      badge="RESTRICTED GOVERNANCE CONSOLE"
      title="Municipal Admin Console"
      subtitle="Authorized municipal administrators and Super Admins only. All actions are audited."
      footerNote={
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-text-muted)]">
          <span>Admin accounts are provisioned strictly by server-side governance.</span>
          <Link to="/login" className="text-[var(--color-emerald-primary)] hover:underline">
            Citizen Portal Login →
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
        {serverError && (
          <Alert tone="error" title="Administrator Sign-in Denied" description={serverError} />
        )}

        <motion.div variants={staggerItemVariants}>
          <Input
            label="Administrator Email"
            type="email"
            autoComplete="email"
            required
            placeholder="admin@municipality.gov.in"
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

        <motion.div variants={staggerItemVariants}>
          <LoadingButton type="submit" loading={isSubmitting} className="mt-2 w-full">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Sign In to Admin Console
          </LoadingButton>
        </motion.div>
      </motion.form>
    </AuthLayout>
  );
}
