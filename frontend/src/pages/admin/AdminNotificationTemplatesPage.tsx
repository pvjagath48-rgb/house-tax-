import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Mail } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorState } from '../../components/feedback/EmptyState';
import { SkeletonLoader } from '../../components/feedback/SkeletonLoader';
import { OutlineButton } from '../../components/ui/Button';
import { PremiumCard } from '../../components/ui/Card';
import { AdminLayout } from '../../layouts/AdminLayout';
import { adminService } from '../../services/admin.service';

export function AdminNotificationTemplatesPage() {
  const [selectedName, setSelectedName] = useState<string>('welcome');

  const catalogQuery = useQuery({
    queryKey: ['admin', 'email-templates'],
    queryFn: ({ signal }) => adminService.listEmailTemplates(signal),
  });

  const templates = useMemo(
    () => catalogQuery.data?.templates ?? [],
    [catalogQuery.data?.templates],
  );

  useEffect(() => {
    if (templates.length > 0 && !templates.some((t) => t.name === selectedName)) {
      setSelectedName(templates[0]!.name);
    }
  }, [templates, selectedName]);

  const previewQuery = useQuery({
    queryKey: ['admin', 'email-template-preview', selectedName],
    queryFn: ({ signal }) => adminService.previewEmailTemplate(selectedName, signal),
    enabled: Boolean(selectedName),
  });

  return (
    <AdminLayout
      breadcrumbs={[
        { label: 'Admin Console', to: '/admin/dashboard' },
        { label: 'Communications', to: '/admin/communications' },
        { label: 'Email Templates' },
      ]}
      headerActions={
        <Link to="/admin/communications">
          <OutlineButton size="sm">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Communication Centre
          </OutlineButton>
        </Link>
      }
    >
      <div className="space-y-6">
        <div>
          <h1 className="type-h2 text-[var(--color-text-primary)]">NIVARA Email Template Studio</h1>
          <p className="type-body-sm mt-1 text-[var(--color-text-secondary)]">
            Inspect responsive NIVARA HTML and plain-text templates used across citizen account,
            property, tax assessment, payment, and scheduled reminder events.
          </p>
        </div>

        {catalogQuery.isLoading ? (
          <PremiumCard>
            <SkeletonLoader lines={6} />
          </PremiumCard>
        ) : catalogQuery.isError ? (
          <ErrorState
            title="Unable to load template catalog"
            onRetry={() => void catalogQuery.refetch()}
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-2 lg:col-span-4">
              {templates.map((tpl) => {
                const active = tpl.name === selectedName;
                return (
                  <button
                    key={tpl.name}
                    type="button"
                    onClick={() => setSelectedName(tpl.name)}
                    className={`w-full cursor-pointer rounded-[var(--radius-md)] border p-3.5 text-left transition-colors ${
                      active
                        ? 'border-[var(--color-emerald-border)] bg-[var(--color-surface-elevated)]'
                        : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[var(--color-text-primary)]">
                        {tpl.label}
                      </span>
                      <span className="rounded bg-[var(--color-emerald-muted)] px-2 py-0.5 font-mono text-[10px] text-[var(--color-emerald-primary)] uppercase">
                        {tpl.category}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--color-text-muted)]">{tpl.description}</p>
                  </button>
                );
              })}
            </div>

            <div className="space-y-4 lg:col-span-8">
              <PremiumCard className="space-y-4">
                {previewQuery.isLoading || !previewQuery.data ? (
                  <SkeletonLoader lines={8} />
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-3">
                      <div className="flex items-center gap-2">
                        <Mail className="h-4 w-4 text-[var(--color-emerald-primary)]" />
                        <span className="text-sm font-semibold text-[var(--color-text-primary)]">
                          Subject: {previewQuery.data.rendered.subject}
                        </span>
                      </div>
                      <span className="font-mono text-xs text-[var(--color-text-muted)]">
                        {previewQuery.data.template.name}
                      </span>
                    </div>

                    <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[#050706]">
                      <iframe
                        title={`Email preview: ${previewQuery.data.template.label}`}
                        sandbox=""
                        srcDoc={previewQuery.data.rendered.html}
                        className="h-[480px] w-full border-0"
                      />
                    </div>

                    <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-3">
                      <p className="text-[11px] font-semibold tracking-wider text-[var(--color-text-muted)] uppercase">
                        Plain-Text Fallback
                      </p>
                      <p className="mt-1 font-mono text-xs text-[var(--color-text-secondary)]">
                        {previewQuery.data.rendered.text}
                      </p>
                    </div>
                  </>
                )}
              </PremiumCard>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
