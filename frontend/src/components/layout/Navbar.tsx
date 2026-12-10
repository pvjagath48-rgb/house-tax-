import { motion } from 'framer-motion';
import { Menu } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { cn } from '../../utils/cn';
import { scrollToSectionById } from '../../utils/formatters';
import { BrandMark } from '../common/BrandMark';
import { IconButton } from '../ui/Button';
import { MobileNavigation, type NavItem } from './MobileNavigation';
import { PageContainer } from './PageContainer';

export interface NavbarProps {
  items: ReadonlyArray<NavItem>;
  actions?: ReactNode;
  transparent?: boolean;
  activeSection?: string;
}

export function Navbar({ items, actions, transparent = false, activeSection }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const solidHeader = !transparent || scrolled;

  const handleHashNavigation = (e: React.MouseEvent<HTMLAnchorElement>, to: string) => {
    e.preventDefault();
    if (location.pathname !== '/') {
      navigate(`/${to}`);
      return;
    }
    scrollToSectionById(to, reducedMotion);
  };

  return (
    <>
      <header
        className={cn(
          'z-[var(--z-navbar)] w-full transition-all duration-300',
          transparent ? 'fixed top-0 right-0 left-0' : 'sticky top-0',
          solidHeader
            ? 'border-b border-[var(--color-border)] bg-[var(--color-bg-primary)]/85 backdrop-blur-xl'
            : 'border-b border-transparent bg-transparent',
        )}
      >
        <PageContainer
          className={cn(
            'flex items-center justify-between gap-4 transition-[height] duration-300',
            scrolled ? 'h-[3.85rem]' : 'h-[4.75rem]',
          )}
        >
          <Link to="/" aria-label="NIVARA Home" className="shrink-0">
            <BrandMark size="sm" />
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
            {items.map((item) => {
              const isHash = item.to.startsWith('#');
              const isHashActive = isHash && activeSection === item.to.slice(1);

              if (isHash) {
                return (
                  <a
                    key={item.to}
                    href={item.to}
                    onClick={(e) => handleHashNavigation(e, item.to)}
                    className={cn(
                      'relative rounded-[var(--radius-md)] px-3.5 py-2 text-sm font-medium transition-colors',
                      isHashActive
                        ? 'text-[var(--color-emerald-primary)]'
                        : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]',
                    )}
                  >
                    {item.label}
                    {isHashActive && (
                      <motion.span
                        layoutId="nivara-nav-indicator"
                        transition={{ duration: reducedMotion ? 0 : 0.25 }}
                        className="absolute right-3.5 bottom-1 left-3.5 h-[2px] rounded-full bg-[var(--color-emerald-primary)]"
                      />
                    )}
                  </a>
                );
              }

              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      'relative rounded-[var(--radius-md)] px-3.5 py-2 text-sm font-medium transition-colors',
                      isActive
                        ? 'text-[var(--color-emerald-primary)]'
                        : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]',
                    )
                  }
                >
                  {item.label}
                </NavLink>
              );
            })}
          </nav>

          <div className="hidden items-center gap-3 lg:flex">{actions}</div>

          <IconButton
            variant="outline"
            aria-label="Open navigation menu"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen(true)}
            icon={<Menu className="h-5 w-5" aria-hidden="true" />}
            className="lg:hidden"
          />
        </PageContainer>
      </header>

      <MobileNavigation
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        items={items}
        actions={actions}
        activeSection={activeSection}
      />
    </>
  );
}
