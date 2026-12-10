import type { ReactNode } from 'react';
import { BrandMark } from '../components/common/BrandMark';
import type { NavItem } from '../components/layout/MobileNavigation';
import { Navbar } from '../components/layout/Navbar';
import { PageContainer } from '../components/layout/PageContainer';

export interface PublicLayoutProps {
  navItems: ReadonlyArray<NavItem>;
  navActions?: ReactNode;
  transparentHeader?: boolean;
  activeSection?: string;
  children: ReactNode;
  footerContent?: ReactNode;
}

export function PublicLayout({
  navItems,
  navActions,
  transparentHeader = false,
  activeSection,
  children,
  footerContent,
}: PublicLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-bg-primary)] text-[var(--color-text-primary)]">
      <Navbar
        items={navItems}
        actions={navActions}
        transparent={transparentHeader}
        activeSection={activeSection}
      />

      <main className="flex-1">{children}</main>

      <footer className="border-t border-[var(--color-border)] bg-[var(--color-bg-secondary)] py-12 sm:py-16">
        <PageContainer>
          {footerContent ?? (
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <BrandMark size="sm" withTagline />
              <p className="type-body-sm text-[var(--color-text-muted)]">
                Smarter Properties. Transparent Taxation. Digital Governance.
              </p>
            </div>
          )}
        </PageContainer>
      </footer>
    </div>
  );
}
