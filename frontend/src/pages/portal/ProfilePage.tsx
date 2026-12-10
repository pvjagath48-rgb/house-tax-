import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera, KeyRound, LogOut } from 'lucide-react';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { SkeletonLoader } from '../../components/feedback/SkeletonLoader';
import { LoadingButton, OutlineButton } from '../../components/ui/Button';
import { PremiumCard } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { CitizenLayout } from '../../layouts/CitizenLayout';
import { ApiError } from '../../services/api';
import { profileService } from '../../services/profile.service';

const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required'),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s-]{7,18}$/, 'Invalid phone format'),
  address: z.string().trim().min(5, 'Address is required'),
  wardId: z.string().optional(),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export function ProfilePage() {
  const { logout, refreshUser } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const profileQuery = useQuery({
    queryKey: ['citizen-profile'],
    queryFn: ({ signal }) => profileService.getMe(signal),
  });

  const wardsQuery = useQuery({
    queryKey: ['public-wards'],
    queryFn: ({ signal }) => profileService.listWards(signal),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
  });

  useEffect(() => {
    const p = profileQuery.data?.profile;
    if (p) {
      reset({
        fullName: p.full_name,
        phone: p.phone ?? '',
        address: p.address ?? '',
        wardId: p.ward_id ?? '',
      });
    }
  }, [profileQuery.data?.profile, reset]);

  const updateMutation = useMutation({
    mutationFn: (values: ProfileFormValues) =>
      profileService.updateMe({
        fullName: values.fullName,
        phone: values.phone,
        address: values.address,
        wardId: values.wardId ? values.wardId : null,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['citizen-profile'] });
      await refreshUser();
      notify({ tone: 'success', title: 'Profile Updated' });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Update Failed',
        description: err instanceof ApiError ? err.message : 'Could not update profile.',
      });
    },
  });

  const avatarMutation = useMutation({
    mutationFn: (file: File) => profileService.uploadAvatar(file),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['citizen-profile'] });
      notify({ tone: 'success', title: 'Profile Image Updated' });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Avatar Upload Failed',
        description: err instanceof ApiError ? err.message : 'Upload JPG or PNG image (max 5 MB).',
      });
    },
  });

  const profile = profileQuery.data?.profile;
  const avatarUrl = profileQuery.data?.avatarSignedUrl;
  const initials = (profile?.full_name ?? 'C')
    .split(' ')
    .map((x) => x[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <CitizenLayout
      breadcrumbs={[{ label: 'Citizen Portal', to: '/dashboard' }, { label: 'My Profile' }]}
    >
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="type-h1 text-[var(--color-text-primary)]">My Profile</h1>
          <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
            Manage permitted contact details, ward preference, and account security.
          </p>
        </div>

        {profileQuery.isLoading ? (
          <PremiumCard interactive={false}>
            <SkeletonLoader lines={5} />
          </PremiumCard>
        ) : (
          <PremiumCard interactive={false} className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-border)] pb-6">
              <div className="flex items-center gap-4">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={`${profile?.full_name ?? 'Citizen'} profile`}
                    className="h-16 w-16 rounded-full border border-[var(--color-emerald-border)] object-cover"
                  />
                ) : (
                  <span className="inline-flex h-16 w-16 items-center justify-center rounded-full border border-[var(--color-emerald-border)] bg-[var(--color-emerald-muted)] text-lg font-bold text-[var(--color-emerald-primary)]">
                    {initials}
                  </span>
                )}
                <div>
                  <p className="type-h4 text-[var(--color-text-primary)]">{profile?.full_name}</p>
                  <p className="text-xs text-[var(--color-text-secondary)]">{profile?.email}</p>
                  <span className="mt-1 inline-block rounded-full border border-[var(--color-border)] px-2 py-0.5 text-[10px] uppercase text-[var(--color-text-muted)]">
                    Role: {profile?.role ?? 'citizen'} (Read-only)
                  </span>
                </div>
              </div>

              <label className="type-label inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] px-3.5 text-xs text-[var(--color-text-primary)] hover:border-[var(--color-emerald-primary)]">
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{avatarMutation.isPending ? 'Uploading...' : 'Change Photo'}</span>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) avatarMutation.mutate(file);
                    e.target.value = '';
                  }}
                  className="sr-only"
                />
              </label>
            </div>

            <form
              onSubmit={handleSubmit((vals) => updateMutation.mutate(vals))}
              noValidate
              className="space-y-4"
            >
              <Input
                label="Email Address"
                value={profile?.email ?? ''}
                disabled
                hint="Email address is managed through verified account authentication."
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Full Name"
                  required
                  error={errors.fullName?.message}
                  {...register('fullName')}
                />
                <Input
                  label="Phone Number"
                  required
                  error={errors.phone?.message}
                  {...register('phone')}
                />
              </div>

              <Select
                label="Preferred Municipal Ward"
                placeholder="Select ward"
                options={(wardsQuery.data ?? []).map((w) => ({
                  label: `${w.code} — ${w.name}`,
                  value: w.id,
                }))}
                {...register('wardId')}
              />

              <Textarea
                label="Residential Address"
                rows={3}
                required
                error={errors.address?.message}
                {...register('address')}
              />

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-5">
                <div className="flex flex-wrap gap-2.5">
                  <OutlineButton
                    size="sm"
                    leftIcon={<KeyRound className="h-4 w-4" aria-hidden="true" />}
                    onClick={() => navigate('/reset-password')}
                  >
                    Reset Password
                  </OutlineButton>
                  <OutlineButton
                    size="sm"
                    leftIcon={<LogOut className="h-4 w-4" aria-hidden="true" />}
                    onClick={async () => {
                      await logout();
                      navigate('/login', { replace: true });
                    }}
                  >
                    Logout
                  </OutlineButton>
                </div>

                <LoadingButton
                  type="submit"
                  loading={updateMutation.isPending}
                  loadingText="Saving..."
                >
                  Save Profile
                </LoadingButton>
              </div>
            </form>
          </PremiumCard>
        )}
      </div>
    </CitizenLayout>
  );
}
