import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppStore } from '@/store/app-store';
import App from './App';

// The heavy children have their own tests; here only which screen shows matters.
vi.mock('@/components/SisenseConnection', () => ({
  SisenseConnection: ({ children }: { children: ReactNode }) => (
    <div data-testid="connection">{children}</div>
  ),
}));
vi.mock('@/components/DashboardPicker', () => ({
  DashboardPicker: () => <div data-testid="dashboard-picker" />,
}));
vi.mock('@/components/FiltersWorkspace', () => ({
  FiltersWorkspace: () => <div data-testid="filters-workspace" />,
}));
vi.mock('@/components/offline/OfflineEditor', () => ({
  OfflineEditor: () => <div data-testid="offline-editor" />,
}));

const initialState = useAppStore.getState();
const connection = { url: 'https://sisense.example.com', token: 'tok' };

beforeEach(() => {
  useAppStore.setState(initialState, true);
});

describe('App', () => {
  it('starts on the connection form, with the offline option', () => {
    render(<App />);
    expect(screen.getByRole('button', { name: 'Connect' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Work offline' })).toBeInTheDocument();
    expect(screen.queryByTestId('connection')).not.toBeInTheDocument();
  });

  it('opens the offline editor outside the Sisense connection', async () => {
    render(<App />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Work offline' }));
    expect(screen.getByTestId('offline-editor')).toBeInTheDocument();
    expect(screen.queryByTestId('connection')).not.toBeInTheDocument();
  });

  it('shows the dashboard picker once connected, and disconnects', async () => {
    useAppStore.getState().connect(connection);
    render(<App />);
    expect(screen.getByTestId('connection')).toContainElement(
      screen.getByTestId('dashboard-picker'),
    );

    await userEvent.setup().click(screen.getByRole('button', { name: 'Disconnect' }));
    expect(useAppStore.getState().connection).toBeNull();
    expect(screen.getByRole('button', { name: 'Connect' })).toBeInTheDocument();
  });

  it('shows the filters workspace for a selected dashboard', () => {
    useAppStore.getState().connect(connection);
    useAppStore.getState().selectDashboard({ oid: 'd1', title: 'Sales', dataSource: 'ds' });
    render(<App />);
    expect(screen.getByTestId('filters-workspace')).toBeInTheDocument();
  });

  it('loads pasted JAQL into the store and opens the workspace', async () => {
    useAppStore.getState().connect(connection);
    useAppStore.getState().openPaste();
    render(<App />);

    const json = JSON.stringify([
      {
        jaql: {
          table: 'Country',
          column: 'Country',
          dim: '[Country.Country]',
          datatype: 'text',
          title: 'Country',
          datasource: { title: 'Sample ECommerce', live: false },
          isPrimary: true,
          filter: { explicit: true, multiSelection: true, members: ['Brazil'] },
        },
        instanceid: 'G1',
        isCascading: false,
        disabled: false,
      },
    ]);
    fireEvent.change(screen.getByLabelText('Filters JSON'), { target: { value: json } });

    await waitFor(() => expect(screen.getByTestId('filters-workspace')).toBeInTheDocument());
    const state = useAppStore.getState();
    expect(state.dashboard).toBeNull();
    expect(state.primaryGuids).toEqual(['G1']);
    expect(state.filters).toHaveLength(1);
  });

  it('goes back to the dashboard picker from the paste screen', async () => {
    useAppStore.getState().connect(connection);
    useAppStore.getState().openPaste();
    render(<App />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Pick a dashboard instead' }));
    expect(screen.getByTestId('dashboard-picker')).toBeInTheDocument();
  });
});
