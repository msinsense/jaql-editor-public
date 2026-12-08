import { createFilterFromJaql, type Filter, filterFactory } from '@sisense/sdk-data';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppStore } from '@/store/app-store';
import { FiltersWorkspace } from './FiltersWorkspace';

type DashboardMockProps = {
  filters: Filter[];
  config: { filtersPanel?: { visible?: boolean } };
  onChange: (event: { type: string; payload: unknown }) => void;
};

const { useDashboardFilters, capturedPanel, capturedDashboard } = vi.hoisted(() => ({
  useDashboardFilters: vi.fn(),
  capturedPanel: {
    current: null as null | { filters: Filter[]; onFiltersChange: (f: Filter[]) => void },
  },
  capturedDashboard: { current: null as null | DashboardMockProps },
}));

vi.mock('@/hooks/useDashboardFilters', () => ({ useDashboardFilters }));
vi.mock('@sisense/sdk-ui', () => ({
  FiltersPanel: (props: { filters: Filter[]; onFiltersChange: (f: Filter[]) => void }) => {
    capturedPanel.current = props;
    return <div data-testid="filters-panel">{props.filters.length} filters</div>;
  },
  Dashboard: (props: DashboardMockProps) => {
    capturedDashboard.current = props;
    return <div data-testid="dashboard">dashboard with {props.filters.length} filters</div>;
  },
}));

const dashboardProps = { title: 'Sales', widgets: [], config: {} };

const datasource = { title: 'Sample ECommerce', id: 'ds-id', address: 'LocalHost', live: false };
const country = createFilterFromJaql(
  {
    table: 'Country',
    column: 'Country',
    dim: '[Country.Country]',
    datatype: 'text',
    title: 'Country',
    datasource,
    isPrimary: true,
    filter: { explicit: true, multiSelection: true, members: ['Brazil'] },
  } as never,
  'G1',
);

const gender = createFilterFromJaql(
  {
    table: 'Commerce',
    column: 'Gender',
    dim: '[Commerce.Gender]',
    datatype: 'text',
    title: 'Gender',
    datasource,
    filter: { explicit: false, multiSelection: true, all: true },
  } as never,
  'G2',
);

const initialState = useAppStore.getState();

function readJaql() {
  return JSON.parse((screen.getByLabelText('Filters JAQL') as HTMLTextAreaElement).value ?? '');
}

beforeEach(() => {
  useAppStore.setState(initialState, true);
  useAppStore.getState().selectDashboard({
    oid: 'd1',
    title: 'Sales',
    dataSource: 'Sample ECommerce',
  });
  useDashboardFilters.mockReset();
  capturedPanel.current = null;
  capturedDashboard.current = null;
});

describe('FiltersWorkspace', () => {
  it('shows a loading state until the filters load', () => {
    useDashboardFilters.mockReturnValue({ isLoading: true, filters: undefined });
    render(<FiltersWorkspace />);
    expect(screen.getByText('Loading dashboard filters…')).toBeInTheDocument();
    expect(screen.queryByTestId('filters-panel')).not.toBeInTheDocument();
  });

  it('seeds the panel and the JAQL from the dashboard filters, keeping isPrimary', () => {
    useDashboardFilters.mockReturnValue({ isLoading: false, filters: [country], dashboardProps });
    render(<FiltersWorkspace />);

    expect(screen.getByTestId('filters-panel')).toHaveTextContent('1 filters');
    expect(readJaql()).toEqual([
      {
        jaql: {
          table: 'Country',
          column: 'Country',
          dim: '[Country.Country]',
          datatype: 'text',
          title: 'Country',
          datasource,
          isPrimary: true,
          filter: { explicit: true, multiSelection: true, members: ['Brazil'] },
        },
        instanceid: 'G1',
        isCascading: false,
        disabled: false,
      },
    ]);
    expect(screen.getByRole('checkbox', { name: 'Country' })).toBeChecked();
  });

  it('updates the JAQL when the primary flag or the filters change', async () => {
    const user = userEvent.setup();
    useDashboardFilters.mockReturnValue({ isLoading: false, filters: [country], dashboardProps });
    render(<FiltersWorkspace />);

    await user.click(screen.getByRole('checkbox', { name: 'Country' }));
    expect(readJaql()[0].jaql).not.toHaveProperty('isPrimary');

    // biome-ignore lint/style/noNonNullAssertion: set by the mocked panel on render
    capturedPanel.current!.onFiltersChange([]);
    expect(await screen.findByText(/0 filters,/)).toBeInTheDocument();
    expect(readJaql()).toEqual([]);
  });

  it('writes AND/OR relations from the dashboard next to the filters', () => {
    const relations = filterFactory.logic.or(country, gender);
    useDashboardFilters.mockReturnValue({ isLoading: false, filters: relations, dashboardProps });
    render(<FiltersWorkspace />);

    const output = readJaql();
    expect(output.filters.map((f: { instanceid: string }) => f.instanceid)).toEqual(['G1', 'G2']);
    expect(output.filterRelations[0].filterRelations).toEqual({
      type: 'LogicalExpression',
      operator: 'OR',
      left: { type: 'Identifier', instanceId: 'G1' },
      right: { type: 'Identifier', instanceId: 'G2' },
    });
  });

  it('shows pasted filters next to the JAQL, with no preview column', () => {
    useDashboardFilters.mockReturnValue({ isLoading: false, filters: undefined });
    useAppStore.getState().loadPastedFilters([country], []);
    render(<FiltersWorkspace />);

    expect(screen.getByRole('heading', { name: 'Pasted JAQL' })).toBeInTheDocument();
    expect(screen.getByTestId('filters-panel')).toBeVisible();
    expect(screen.queryByText('Preview')).not.toBeInTheDocument();
    expect(screen.queryByTestId('dashboard')).not.toBeInTheDocument();
    expect(readJaql()).toHaveLength(1);
  });

  it('goes back to the dashboard picker', async () => {
    const user = userEvent.setup();
    useDashboardFilters.mockReturnValue({ isLoading: false, filters: [], dashboardProps });
    render(<FiltersWorkspace />);

    await user.click(screen.getByRole('button', { name: 'Change dashboard' }));
    expect(useAppStore.getState().step).toBe('dashboard');
  });

  it('shows the filters, the preview and the JAQL together, with no tabs', () => {
    useDashboardFilters.mockReturnValue({ isLoading: false, filters: [country], dashboardProps });
    render(<FiltersWorkspace />);

    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.getByTestId('filters-panel')).toBeVisible();
    expect(screen.getByTestId('dashboard')).toBeVisible();
    expect(screen.getByLabelText('Filters JAQL')).toBeVisible();
  });

  it('previews the dashboard with the edited filters and its own panel hidden', () => {
    useDashboardFilters.mockReturnValue({ isLoading: false, filters: [country], dashboardProps });
    render(<FiltersWorkspace />);

    expect(screen.getByTestId('dashboard')).toHaveTextContent('dashboard with 1 filters');
    expect(capturedDashboard.current?.config.filtersPanel).toEqual({ visible: false });
  });

  it('takes filter changes made inside the preview', async () => {
    useDashboardFilters.mockReturnValue({ isLoading: false, filters: [country], dashboardProps });
    render(<FiltersWorkspace />);

    // biome-ignore lint/style/noNonNullAssertion: set by the mocked Dashboard on render
    capturedDashboard.current!.onChange({ type: 'filters/updated', payload: [] });
    expect(await screen.findByText(/0 filters,/)).toBeInTheDocument();
    expect(useAppStore.getState().filters).toEqual([]);
  });

  it('applies hand-edited JAQL to the filters CSDK uses', async () => {
    useDashboardFilters.mockReturnValue({ isLoading: false, filters: [country], dashboardProps });
    render(<FiltersWorkspace />);

    const edited = readJaql();
    edited[0].disabled = true;
    edited[0].jaql.isPrimary = false;
    fireEvent.change(screen.getByLabelText('Filters JAQL'), {
      target: { value: JSON.stringify(edited) },
    });

    await waitFor(() => {
      const [filter] = useAppStore.getState().filters as Filter[];
      expect(filter.config.disabled).toBe(true);
    });
    expect(useAppStore.getState().primaryGuids).toEqual([]);
    expect(useAppStore.getState().dashboard?.oid).toBe('d1');
  });
});
