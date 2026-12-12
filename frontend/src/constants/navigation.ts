import type { NavItem } from '../components/layout/MobileNavigation';

export const LANDING_NAV_ITEMS: ReadonlyArray<NavItem> = [
  { label: 'Home', to: '#home' },
  { label: 'About', to: '#about' },
  { label: 'Features', to: '#services' },
  { label: 'Citizen Portal', to: '/login' },
  { label: 'Admin Login', to: '/admin/login' },
];
