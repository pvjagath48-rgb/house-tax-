import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Compass, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { NIVARA_EASE } from '../../animations/motion';
import { ArchitecturalFacadeIllustration } from '../../assets/ArchitecturalVisuals';
import { useDialogBehavior } from '../../hooks/useDialogBehavior';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { cn } from '../../utils/cn';
import { scrollToSectionById } from '../../utils/formatters';
import { BrandMark } from '../common/BrandMark';
import { IconButton } from '../ui/Button';
import { PageContainer } from './PageContainer';

export interface NavItem {
  label: string;
  to: string;
  icon?: ReactNode;
}

export interface MobileNavigationProps {
  open: boolean;
  onClose: () => void;
  items: ReadonlyArray<NavItem>;
  actions?: ReactNode;
  activeSection?: string;
}

const ITEM_DESCRIPTIONS: Record<string, string> = {
  Home: 'Interactive 3D residence & liquid architecture overview',
  About: 'Digital property governance vision and live municipal telemetry',
  Features: 'Unified parcel registry, smart assessments & digital receipts',
  'Citizen Portal': 'Self-service property registry, dues, payments & PDF records',
  'Admin Login': 'Municipal verification, ward tariffs, analytics & audit console',
};

export function MobileNavigation({
  open,
  onClose,
  items,
  actions,
  activeSection,
}: MobileNavigationProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  useDialogBehavior(open, onClose);

  const handleHashClick = (to: string) => {
    onClose();
    if (location.pathname !== '/') {
      navigate(`/${to}`);
      return;
    }
    window.setTimeout(() => {
      scrollToSectionById(to, reducedMotion);
    }, 200);
  };

  const activeItem =
    hoveredIndex !== null ? items[hoveredIndex] : items.find((i) => i.to === `#${activeSection}`) ?? items[0];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="NIVARA fullscreen navigation"
          initial={reducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reducedMotion ? { opacity: 0 } : { opacity: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.35, ease: NIVARA_EASE }}
          className="fixed inset-0 z-[var(--z-drawer)] flex flex-col overflow-y-auto bg-[var(--color-bg-primary)]/96 backdrop-blur-2xl"
        >
          {/* Animated Architectural Backdrop Layers */}
          <motion.div
            aria-hidden="true"
            initial={reducedMotion ? false : { opacity: 0, scale: 1.05 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: reducedMotion ? 0 : 0.65, ease: NIVARA_EASE }}
            className="pointer-events-none fixed inset-0 overflow-hidden"
          >
            <div className="nivara-grid-bg absolute inset-0 opacity-40" />
            <div className="nivara-contour-bg absolute inset-0 opacity-65" />
            <div className="absolute -top-32 right-0 h-[34rem] w-[34rem] rounded-full bg-[var(--color-emerald-primary)]/10 blur-[140px]" />
            <div className="absolute bottom-0 left-1/4 h-72 w-72 rounded-full bg-[var(--color-lime)]/8 blur-[120px]" />
          </motion.div>

          {/* Top Bar */}
          <header className="relative z-10 border-b border-[var(--color-border)]">
            <PageContainer className="flex h-[4.75rem] items-center justify-between gap-4">
              <BrandMark size="sm" withTagline />
              <div className="flex items-center gap-3">
                <span className="hidden font-mono text-[11px] tracking-[0.2em] text-[var(--color-text-muted)] uppercase sm:inline">
                  ESC TO CLOSE
                </span>
                <IconButton
                  variant="outline"
                  aria-label="Close navigation menu"
                  data-cursor-label="CLOSE"
                  onClick={onClose}
                  icon={<X className="h-4 w-4" aria-hidden="true" />}
                  className="border-white/25 hover:border-[var(--color-lime)]"
                />
              </div>
            </PageContainer>
          </header>

          {/* Main Fullscreen Split Composition */}
          <PageContainer className="relative z-10 flex flex-1 items-center py-10 lg:py-14">
            <div className="grid w-full grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
              {/* Sequential Links Column */}
              <nav aria-label="Fullscreen navigation" className="lg:col-span-7">
                <p className="mb-5 font-mono text-[11px] tracking-[0.22em] text-[var(--color-lime)] uppercase">
                  NAVIGATION DIRECTORY
                </p>
                <ul className="divide-y divide-[var(--color-border)] border-y border-[var(--color-border)]">
                  {items.map((item, idx) => {
                    const isHash = item.to.startsWith('#');
                    const hashActive = isHash && activeSection === item.to.slice(1);
                    const isDimmed = hoveredIndex !== null && hoveredIndex !== idx;
                    const indexLabel = String(idx + 1).padStart(2, '0');

                    const linkContent = (isRouteActive: boolean) => (
                      <div
                        className={cn(
                          'group relative flex items-center justify-between gap-4 py-4 transition-all duration-300 sm:py-5',
                          isDimmed ? 'opacity-40' : 'opacity-100',
                        )}
                      >
                        <div className="flex items-baseline gap-4 sm:gap-6">
                          <span className="font-mono text-xs font-semibold text-[var(--color-lime)]">
                            {indexLabel}
                          </span>
                          <span
                            className={cn(
                              'font-display text-2xl font-extrabold tracking-tight transition-transform duration-300 group-hover:translate-x-2 sm:text-4xl lg:text-[2.75rem]',
                              isRouteActive || hashActive
                                ? 'text-[var(--color-lime)]'
                                : 'text-[var(--color-text-primary)] group-hover:text-[var(--color-metal-light)]',
                            )}
                          >
                            {item.label}
                          </span>
                        </div>

                        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 text-[var(--color-text-secondary)] transition-all duration-300 group-hover:border-[var(--color-lime)] group-hover:bg-[var(--color-lime)] group-hover:text-[#071008]">
                          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                        </span>
                      </div>
                    );

                    return (
                      <motion.li
                        key={item.to}
                        initial={reducedMotion ? false : { opacity: 0, y: 24 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: reducedMotion ? 0 : 0.42,
                          delay: reducedMotion ? 0 : 0.08 + idx * 0.06,
                          ease: NIVARA_EASE,
                        }}
                        onMouseEnter={() => setHoveredIndex(idx)}
                        onMouseLeave={() => setHoveredIndex(null)}
                      >
                        {isHash ? (
                          <a
                            href={item.to}
                            data-cursor-label="OPEN"
                            onClick={(e) => {
                              e.preventDefault();
                              handleHashClick(item.to);
                            }}
                            className="block focus-visible:outline-none"
                          >
                            {linkContent(false)}
                          </a>
                        ) : (
                          <NavLink
                            to={item.to}
                            data-cursor-label="OPEN"
                            onClick={onClose}
                            className="block focus-visible:outline-none"
                          >
                            {({ isActive }) => linkContent(isActive)}
                          </NavLink>
                        )}
                      </motion.li>
                    );
                  })}
                </ul>
              </nav>

              {/* Right Architectural Visual & Telemetry Panel */}
              <motion.aside
                initial={reducedMotion ? false : { opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: reducedMotion ? 0 : 0.5, delay: reducedMotion ? 0 : 0.22, ease: NIVARA_EASE }}
                className="space-y-6 lg:col-span-5"
              >
                <div className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-emerald-border)] bg-[var(--color-surface)]/85 shadow-[var(--shadow-elevated)]">
                  <div className="relative">
                    <ArchitecturalFacadeIllustration className="aspect-[16/10] w-full object-cover" />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050706] via-transparent to-transparent"
                    />
                    <div className="absolute right-4 bottom-4 left-4 flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[var(--color-lime)]">
                        <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                        {activeItem?.label.toUpperCase() ?? 'NIVARA'}
                      </span>
                      <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                        DIGITAL GOVERNANCE
                      </span>
                    </div>
                  </div>
                  <div className="border-t border-[var(--color-border)] p-5">
                    <p className="text-sm text-[var(--color-text-primary)]">
                      {ITEM_DESCRIPTIONS[activeItem?.label ?? ''] ??
                        'Smarter Properties. Transparent Taxation. Digital Governance.'}
                    </p>
                  </div>
                </div>

                {actions && (
                  <div className="flex flex-col gap-3 sm:flex-row lg:flex-col xl:flex-row">
                    {actions}
                  </div>
                )}
              </motion.aside>
            </div>
          </PageContainer>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
