export function formatInteger(value: number): string {
  return new Intl.NumberFormat('en-IN').format(value);
}

export function formatCurrency(value: number, currency = 'INR'): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatCurrencyExact(value: number, currency = 'INR'): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function scrollToSectionById(sectionId: string, reducedMotion = false): boolean {
  if (typeof document === 'undefined') return false;
  const cleanId = sectionId.replace(/^#/, '');
  const target = document.getElementById(cleanId);
  if (!target) return false;

  const lenisActive = document.documentElement.classList.contains('lenis');
  if (lenisActive) {
    void import('../animations/lenis').then(({ scrollWithLenis }) => {
      if (!scrollWithLenis(target, reducedMotion) && typeof target.scrollIntoView === 'function') {
        target.scrollIntoView({
          behavior: reducedMotion ? 'auto' : 'smooth',
          block: 'start',
        });
      }
    });
    return true;
  }

  if (typeof target.scrollIntoView === 'function') {
    target.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  }
  return true;
}
