import type { Filter } from '@sisense/sdk-data';
import type { DashboardProps } from '@sisense/sdk-ui';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardPreview } from './DashboardPreview';

type DashboardMockProps = DashboardProps & {
  onChange: (event: { type: string; payload: unknown }) => void;
};

const { captured } = vi.hoisted(() => ({
  captured: { current: null as null | DashboardMockProps },
}));

vi.mock('@sisense/sdk-ui', () => ({
  Dashboard: (props: DashboardMockProps) => {
    captured.current = props;
    return <div data-testid="dashboard">{props.title}</div>;
  },
}));

const savedFilter = { name: 'saved' } as unknown as Filter;
const editedFilter = { name: 'edited' } as unknown as Filter;

const dashboardProps = {
  title: 'Sales',
  widgets: [],
  filters: [savedFilter],
  config: { widgetsPanel: { responsive: true }, filtersPanel: { visible: true } },
} as unknown as DashboardProps;

beforeEach(() => {
  captured.current = null;
});

describe('DashboardPreview', () => {
  it('shows a loading message until the dashboard props arrive', () => {
    render(<DashboardPreview dashboardProps={undefined} filters={[]} onFiltersChange={vi.fn()} />);
    expect(screen.getByText('Loading dashboard…')).toBeInTheDocument();
    expect(screen.queryByTestId('dashboard')).not.toBeInTheDocument();
  });

  it('renders the dashboard with the edited filters and its own panel hidden', () => {
    render(
      <DashboardPreview
        dashboardProps={dashboardProps}
        filters={[editedFilter]}
        onFiltersChange={vi.fn()}
      />,
    );
    expect(screen.getByTestId('dashboard')).toHaveTextContent('Sales');
    expect(captured.current?.filters).toEqual([editedFilter]);
    expect(captured.current?.config).toEqual({
      widgetsPanel: { responsive: true },
      filtersPanel: { visible: false },
    });
  });

  it('passes filters/updated events back and ignores other events', () => {
    const onFiltersChange = vi.fn();
    render(
      <DashboardPreview
        dashboardProps={dashboardProps}
        filters={[]}
        onFiltersChange={onFiltersChange}
      />,
    );
    captured.current?.onChange({ type: 'filtersPanel/collapse/changed', payload: true });
    expect(onFiltersChange).not.toHaveBeenCalled();

    captured.current?.onChange({ type: 'filters/updated', payload: [editedFilter] });
    expect(onFiltersChange).toHaveBeenCalledWith([editedFilter]);
  });
});
