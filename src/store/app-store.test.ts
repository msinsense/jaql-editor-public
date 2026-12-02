import type { Filter } from '@sisense/sdk-data';
import { beforeEach, describe, expect, it } from 'vitest';
import { useAppStore } from './app-store';

const initialState = useAppStore.getState();
const dashboard = { oid: 'd1', title: 'Sales', dataSource: 'Sample ECommerce' };
const filterA = { filterType: 'members' } as unknown as Filter;
const filterB = { filterType: 'members' } as unknown as Filter;

beforeEach(() => {
  useAppStore.setState(initialState, true);
});

describe('app store', () => {
  it('connects straight from a deep link with url and token', () => {
    useAppStore
      .getState()
      .applyDeepLink({ url: 'https://a.sisense.com', token: 't', dashboardId: 'd1' });
    const state = useAppStore.getState();
    expect(state.connection).toEqual({ url: 'https://a.sisense.com', token: 't' });
    expect(state.step).toBe('dashboard');
    expect(state.pendingDashboardId).toBe('d1');
  });

  it('only prefills the form when the deep link has no token', () => {
    useAppStore.getState().applyDeepLink({ url: 'https://a.sisense.com' });
    const state = useAppStore.getState();
    expect(state.connection).toBeNull();
    expect(state.connectionPrefill).toEqual({ url: 'https://a.sisense.com', token: undefined });
  });

  it('seeds filters once per dashboard', () => {
    const store = useAppStore.getState();
    store.selectDashboard(dashboard);
    store.seedFilters([filterA], ['g1']);
    store.seedFilters([filterB], []);
    expect(useAppStore.getState().filters).toEqual([filterA]);
    expect(useAppStore.getState().primaryGuids).toEqual(['g1']);

    store.changeDashboard();
    expect(useAppStore.getState()).toMatchObject({
      step: 'dashboard',
      dashboard: null,
      filters: [],
      filtersSeeded: false,
    });
  });

  it('toggles primary guids', () => {
    const store = useAppStore.getState();
    store.togglePrimary('g1');
    store.togglePrimary('g2');
    store.togglePrimary('g1');
    expect(useAppStore.getState().primaryGuids).toEqual(['g2']);
  });

  it('clears everything on disconnect', () => {
    const store = useAppStore.getState();
    store.connect({ url: 'https://a.sisense.com', token: 't' });
    store.selectDashboard(dashboard);
    store.disconnect();
    expect(useAppStore.getState()).toMatchObject({
      step: 'connect',
      connection: null,
      dashboard: null,
    });
  });
});
