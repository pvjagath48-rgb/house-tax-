import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { useToast } from '../hooks/useToast';
import { Alert } from './feedback/Alert';
import { EmptyState, ErrorState } from './feedback/EmptyState';
import { LoadingSpinner } from './feedback/LoadingSpinner';
import { ToastProvider } from './feedback/Toast';
import { Breadcrumbs } from './layout/Breadcrumbs';
import { Navbar } from './layout/Navbar';
import { ReducedMotionProvider } from '../context/ReducedMotionContext';
import { IconButton, LoadingButton, PrimaryButton } from './ui/Button';
import { Checkbox } from './ui/Checkbox';
import { ConfirmationDialog } from './ui/ConfirmationDialog';
import { DataTable } from './ui/DataTable';
import { Input } from './ui/Input';
import { Modal } from './ui/Modal';
import { Pagination } from './ui/Pagination';
import { SearchInput } from './ui/SearchInput';
import { Select } from './ui/Select';
import { Switch } from './ui/Switch';

function TestWrapper({ children }: { children: React.ReactNode }) {
  return (
    <ReducedMotionProvider>
      <ToastProvider>
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          {children}
        </MemoryRouter>
      </ToastProvider>
    </ReducedMotionProvider>
  );
}

describe('NIVARA Reusable UI Library', () => {
  it('supports accessible buttons including loading and icon states', () => {
    const onClick = vi.fn();
    render(
      <TestWrapper>
        <PrimaryButton onClick={onClick}>Save</PrimaryButton>
        <LoadingButton loading loadingText="Saving...">
          Save
        </LoadingButton>
        <IconButton aria-label="Settings action" icon={<span>*</span>} />
      </TestWrapper>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onClick).toHaveBeenCalledTimes(1);

    const busyBtn = screen.getByRole('button', { name: 'Saving...' });
    expect(busyBtn).toBeDisabled();
    expect(busyBtn).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button', { name: 'Settings action' })).toBeInTheDocument();
  });

  it('wires form inputs, select, checkbox, and switch with accessible attributes', () => {
    const onSwitch = vi.fn();
    render(
      <TestWrapper>
        <Input label="Email" required error="Invalid email" />
        <Select
          label="Ward"
          options={[{ label: 'Ward 1', value: 'w1' }]}
          placeholder="Choose ward"
        />
        <Checkbox label="Accept terms" defaultChecked />
        <Switch label="Email alerts" checked={false} onChange={onSwitch} />
      </TestWrapper>,
    );

    const input = screen.getByRole('textbox', { name: /Email/i });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Invalid email');
    expect(screen.getByLabelText('Ward')).toBeInTheDocument();
    expect(screen.getByLabelText('Accept terms')).toBeChecked();

    fireEvent.click(screen.getByRole('switch', { name: 'Email alerts' }));
    expect(onSwitch).toHaveBeenCalledWith(true);
  });

  it('opens and closes Modal via Escape key and ConfirmationDialog via confirm button', () => {
    const onClose = vi.fn();
    const onConfirm = vi.fn();
    render(
      <TestWrapper>
        <Modal open title="Test Modal" onClose={onClose}>
          <p>Modal content</p>
        </Modal>
        <ConfirmationDialog
          open
          title="Confirm Delete"
          description="Are you sure?"
          onClose={vi.fn()}
          onConfirm={onConfirm}
        />
      </TestWrapper>,
    );

    expect(screen.getAllByRole('dialog')).toHaveLength(2);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('renders and dismisses Toast notifications', async () => {
    function Trigger() {
      const { notify } = useToast();
      return (
        <PrimaryButton onClick={() => notify({ tone: 'success', title: 'Saved Notice' })}>
          Trigger Toast
        </PrimaryButton>
      );
    }

    render(
      <TestWrapper>
        <Trigger />
      </TestWrapper>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Trigger Toast' }));
    expect(screen.getByText('Saved Notice')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss Saved Notice' }));
    await waitFor(() => {
      expect(screen.queryByText('Saved Notice')).not.toBeInTheDocument();
    });
  });

  it('renders DataTable, SearchInput, Pagination, feedback states, Navbar, and Breadcrumbs', () => {
    const onSort = vi.fn();
    const onSearch = vi.fn();
    const onPage = vi.fn();
    const onRetry = vi.fn();

    render(
      <TestWrapper>
        <Navbar items={[{ label: 'Home', to: '/' }]} />
        <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Tokens' }]} />
        <SearchInput value="Oak" onValueChange={onSearch} />
        <DataTable
          columns={[
            {
              key: 'name',
              header: 'Name',
              sortable: true,
              render: (r: { id: string; name: string }) => r.name,
            },
          ]}
          data={[{ id: '1', name: 'Oakridge' }]}
          getRowKey={(r) => r.id}
          onSort={onSort}
        />
        <Pagination page={2} totalPages={4} onPageChange={onPage} />
        <Alert tone="warning" title="Pending check" />
        <LoadingSpinner label="Checking..." />
        <EmptyState title="Empty" description="Nothing here" />
        <ErrorState onRetry={onRetry} />
      </TestWrapper>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Name' }));
    expect(onSort).toHaveBeenCalledWith('name');

    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(onSearch).toHaveBeenCalledWith('');

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(onPage).toHaveBeenCalledWith(3);

    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
