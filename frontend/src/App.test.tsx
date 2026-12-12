import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

describe('NIVARA App Routing (Phase 7)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.pushState({}, '', '/');
    vi.restoreAllMocks();
  });

  it('renders the public LandingPage at root route', () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Offline'));
    render(<App />);

    expect(screen.getByRole('heading', { name: /NIVARA\s*YOUR PROPERTY\.\s*YOUR WORLD\./i })).toBeInTheDocument();
    expect(screen.getAllByText('YOUR PROPERTY.').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('YOUR WORLD.')).toBeInTheDocument();
    expect(screen.getByText('01 / THE VISION')).toBeInTheDocument();
  });

  it('renders real LoginPage at /login and redirects unauthenticated /dashboard to /login', async () => {
    window.history.pushState({}, '', '/dashboard');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Citizen Login' })).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: 'Sign In to Portal' })).toBeInTheDocument();
  });

  it('lazy-loads DesignSystemShowcasePage at /design-system', async () => {
    window.history.pushState({}, '', '/design-system');
    render(<App />);
    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: 'NIVARA Design System' })).toBeInTheDocument();
      },
      { timeout: 7000 },
    );
  });

  it('renders NotFoundPage for unknown routes', () => {
    window.history.pushState({}, '', '/unknown-path');
    render(<App />);
    expect(
      screen.getByRole('heading', { name: 'The requested route does not exist.' }),
    ).toBeInTheDocument();
  });
});
