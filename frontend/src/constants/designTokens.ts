export const BREAKPOINTS = {
  mobileSm: 320,
  mobileMd: 375,
  mobileLg: 425,
  tablet: 768,
  laptop: 1024,
  desktop: 1440,
  desktopWide: 1920,
} as const;

export const COLOR_PALETTE = [
  {
    name: 'Primary Background',
    token: '--color-bg-primary',
    hex: '#050706',
    role: 'Canvas & viewport foundation',
  },
  {
    name: 'Secondary Background',
    token: '--color-bg-secondary',
    hex: '#0B100E',
    role: 'Section contrast & sidebar base',
  },
  {
    name: 'Surface',
    token: '--color-surface',
    hex: '#101714',
    role: 'Standard cards & panels',
  },
  {
    name: 'Surface Elevated',
    token: '--color-surface-elevated',
    hex: '#151D19',
    role: 'Modals, dropdowns & hover states',
  },
  {
    name: 'Primary Emerald',
    token: '--color-emerald-primary',
    hex: '#00E58A',
    role: 'Primary CTA, active indicator & glow',
  },
  {
    name: 'Secondary Emerald',
    token: '--color-emerald-secondary',
    hex: '#00A86B',
    role: 'Secondary accents & subtle strokes',
  },
  {
    name: 'Primary Text',
    token: '--color-text-primary',
    hex: '#F5F7F5',
    role: 'Headings & primary content',
  },
  {
    name: 'Secondary Text',
    token: '--color-text-secondary',
    hex: '#929B96',
    role: 'Supporting copy & metadata',
  },
  {
    name: 'Muted Text',
    token: '--color-text-muted',
    hex: '#65716A',
    role: 'Captions & disabled labels',
  },
  {
    name: 'Success',
    token: '--color-success',
    hex: '#00D68F',
    role: 'Verified & paid states',
  },
  {
    name: 'Warning',
    token: '--color-warning',
    hex: '#F5B942',
    role: 'Pending review & due reminders',
  },
  {
    name: 'Error',
    token: '--color-error',
    hex: '#FF5C5C',
    role: 'Validation & overdue alerts',
  },
  {
    name: 'Info',
    token: '--color-info',
    hex: '#65A8FF',
    role: 'System notices & neutral status',
  },
] as const;

export const TYPOGRAPHY_SCALE = [
  {
    name: 'Display',
    className: 'type-display',
    spec: 'Manrope 800 · clamp(2.5rem, 5.5vw, 4.75rem)',
  },
  { name: 'H1', className: 'type-h1', spec: 'Manrope 700 · clamp(2rem, 4vw, 3.25rem)' },
  { name: 'H2', className: 'type-h2', spec: 'Manrope 700 · clamp(1.5rem, 3vw, 2.25rem)' },
  { name: 'H3', className: 'type-h3', spec: 'Manrope 600 · clamp(1.25rem, 2vw, 1.625rem)' },
  { name: 'H4', className: 'type-h4', spec: 'Manrope 600 · clamp(1.0625rem, 1.4vw, 1.25rem)' },
  { name: 'Body Large', className: 'type-body-lg', spec: 'Inter 400 · 1.125rem' },
  { name: 'Body', className: 'type-body', spec: 'Inter 400 · 1rem' },
  { name: 'Body Small', className: 'type-body-sm', spec: 'Inter 400 · 0.875rem' },
  { name: 'Caption', className: 'type-caption uppercase', spec: 'Inter 500 · 0.75rem' },
  { name: 'Button Label', className: 'type-label', spec: 'Manrope 600 · 0.875rem' },
] as const;
