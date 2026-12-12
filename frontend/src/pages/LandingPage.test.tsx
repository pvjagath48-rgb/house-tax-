import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../components/feedback/Toast';
import { AuthProvider } from '../context/AuthContext';
import { ReducedMotionProvider } from '../context/ReducedMotionContext';
import { LoginPage } from './auth/LoginPage';
import { RegisterPage } from './auth/RegisterPage';
import { LandingPage } from './LandingPage';
import { LegalInfoPage } from './LegalInfoPage';

function renderWithRouter(initialPath = '/') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <ReducedMotionProvider>
      <ToastProvider>
        <QueryClientProvider client={client}>
          <AuthProvider>
            <MemoryRouter
              initialEntries={[initialPath]}
              future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
            >
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/privacy" element={<LegalInfoPage topic="privacy" />} />
                <Route path="/terms" element={<LegalInfoPage topic="terms" />} />
                <Route path="/contact" element={<LegalInfoPage topic="contact" />} />
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </QueryClientProvider>
      </ToastProvider>
    </ReducedMotionProvider>,
  );
}

describe('NIVARA Landing Page', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders all core editorial sections and dynamic footer year', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Backend unavailable'));
    renderWithRouter('/');

    expect(screen.getByText('THE NEXT GENERATION OF DIGITAL GOVERNANCE')).toBeInTheDocument();
    expect(screen.getByText('A BETTER WAY TO MANAGE WHAT MATTERS.')).toBeInTheDocument();
    expect(screen.getByText(/EVERYTHING\. CONNECTED\./i)).toBeInTheDocument();
    expect(screen.getByText('EVERY RUPEE')).toBeInTheDocument();
    expect(screen.getByText('INSTANT')).toBeInTheDocument();
    expect(screen.getByText('ARCHIVE')).toBeInTheDocument();
    expect(screen.getByText('FIVE STEPS. ONE SIMPLE EXPERIENCE.')).toBeInTheDocument();
    expect(screen.getByText('FROM PAPERWORK TO POSSIBILITY.')).toBeInTheDocument();
    expect(screen.getByText('06 / BUILT FOR EVERYONE')).toBeInTheDocument();
    expect(screen.getByText('YOUR CITY.')).toBeInTheDocument();
    expect(screen.getByText('YOUR NIVARA.')).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`${new Date().getFullYear()} NIVARA`))).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Live Platform Statistics Unavailable')).toBeInTheDocument();
    });
  });

  it('displays live statistics when GET /api/public/statistics returns valid data', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            registeredProperties: 1250,
            totalAssessments: 2400,
            taxesCollected: 5000000,
            outstandingDues: 450000,
            currency: 'INR',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    renderWithRouter('/');

    await waitFor(
      () => {
        expect(screen.getByText('1,250')).toBeInTheDocument();
        expect(screen.getByText('2,400')).toBeInTheDocument();
      },
      { timeout: 3000 },
    );
  });

  it('respects prefers-reduced-motion without crashing count-up or sections', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            registeredProperties: 500,
            totalAssessments: 800,
            taxesCollected: 100000,
            outstandingDues: 25000,
            currency: 'INR',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    })) as typeof window.matchMedia;

    try {
      renderWithRouter('/');
      await waitFor(() => {
        expect(screen.getByText('500')).toBeInTheDocument();
      });
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });

  it('navigates to /login and /register from header buttons', () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Offline'));
    renderWithRouter('/');

    fireEvent.click(screen.getByRole('button', { name: 'Citizen Login' }));
    expect(screen.getByRole('heading', { name: 'Citizen Login' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'Create a citizen account' }));
    expect(screen.getByRole('heading', { name: 'Create Citizen Account' })).toBeInTheDocument();
  });

  it('opens responsive mobile menu and triggers section scroll without errors', () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Offline'));
    const scrollIntoViewMock = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoViewMock;

    renderWithRouter('/');

    fireEvent.click(screen.getByRole('button', { name: 'EXPLORE NIVARA' }));
    expect(scrollIntoViewMock).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Windows & Glazing/i }));
    expect(screen.getByRole('button', { name: /Property Boundaries/i })).toBeInTheDocument();

    const storySection = document.getElementById('story');
    expect(storySection).not.toBeNull();
    expect(storySection!.className).toContain('overflow-x-clip');
    expect(storySection!.className).not.toContain('overflow-hidden');

    fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    const navDialog = screen.getByRole('dialog');
    expect(navDialog).toBeInTheDocument();
    expect(screen.getByText('NAVIGATION DIRECTORY')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close navigation menu' }));
  });
});
