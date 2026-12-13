import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NivaraChartTooltip } from './NivaraChartTooltip';
import { PropertyDistributionChart } from './PropertyDistributionChart';

vi.mock('recharts', async () => {
  const actual = await vi.importActual<typeof import('recharts')>('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactNode }) => (
      <div style={{ width: 224, height: 224 }}>{children}</div>
    ),
  };
});

describe('PropertyDistributionChart and NivaraChartTooltip', () => {
  it('renders readable property distribution details with percentages and formatted labels', () => {
    render(
      <PropertyDistributionChart
        total={10}
        items={[
          { propertyType: 'residential', count: 5 },
          { propertyType: 'commercial', count: 3 },
          { propertyType: 'mixed_use', count: 2 },
        ]}
      />,
    );

    expect(screen.getByText('10 props')).toBeInTheDocument();
    expect(screen.getByText('Residential')).toBeInTheDocument();
    expect(screen.getByText('5 properties')).toBeInTheDocument();
    expect(screen.getByText('(50.0%)')).toBeInTheDocument();

    expect(screen.getByText('Commercial')).toBeInTheDocument();
    expect(screen.getByText('3 properties')).toBeInTheDocument();
    expect(screen.getByText('(30.0%)')).toBeInTheDocument();

    expect(screen.getByText('Mixed Use')).toBeInTheDocument();
    expect(screen.getByText('2 properties')).toBeInTheDocument();
    expect(screen.getByText('(20.0%)')).toBeInTheDocument();
  });

  it('renders high-contrast light text inside NivaraChartTooltip when active', () => {
    render(
      <NivaraChartTooltip
        active
        hideLabel
        payload={[
          {
            name: 'Residential',
            value: 5,
            color: '#00E58A',
            payload: { label: 'Residential', percentage: 50 },
          },
        ]}
        valueFormatter={(val) => `${val} properties (50.0%)`}
      />,
    );

    const status = screen.getByRole('status');
    expect(status.className).toContain('text-[#F5F7F5]');
    expect(screen.getByText('Residential')).toBeInTheDocument();
    expect(screen.getByText('5 properties (50.0%)')).toBeInTheDocument();
  });
});
