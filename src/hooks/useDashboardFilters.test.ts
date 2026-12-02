import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useDashboardFilters } from './useDashboardFilters';

const { useGetDashboardModel, toDashboardProps } = vi.hoisted(() => ({
  useGetDashboardModel: vi.fn(),
  toDashboardProps: vi.fn(),
}));

vi.mock('@sisense/sdk-ui', () => ({
  useGetDashboardModel,
  dashboardModelTranslator: { toDashboardProps },
}));

beforeEach(() => {
  useGetDashboardModel.mockReset();
  toDashboardProps.mockReset();
});

describe('useDashboardFilters', () => {
  it('asks for the dashboard with widgets and filters, only when there is an oid', () => {
    useGetDashboardModel.mockReturnValue({ dashboard: undefined, isLoading: true });
    renderHook(() => useDashboardFilters(''));
    expect(useGetDashboardModel).toHaveBeenCalledWith({
      dashboardOid: '',
      includeWidgets: true,
      includeFilters: true,
      enabled: false,
    });

    renderHook(() => useDashboardFilters('d1'));
    expect(useGetDashboardModel).toHaveBeenLastCalledWith(
      expect.objectContaining({ dashboardOid: 'd1', enabled: true }),
    );
  });

  it('returns nothing until the dashboard loads, passing the loading state through', () => {
    useGetDashboardModel.mockReturnValue({ dashboard: undefined, isLoading: true, isError: false });
    const { result } = renderHook(() => useDashboardFilters('d1'));
    expect(result.current).toMatchObject({
      filters: undefined,
      dashboardProps: undefined,
      isLoading: true,
      isError: false,
    });
    expect(toDashboardProps).not.toHaveBeenCalled();
  });

  it('reads the filters through the public translator', () => {
    const dashboard = { oid: 'd1' };
    const filters = [{ name: 'f1' }];
    const props = { title: 'Sales', widgets: [], filters };
    useGetDashboardModel.mockReturnValue({ dashboard, isLoading: false });
    toDashboardProps.mockReturnValue(props);

    const { result } = renderHook(() => useDashboardFilters('d1'));
    expect(toDashboardProps).toHaveBeenCalledWith(dashboard);
    expect(result.current.filters).toBe(filters);
    expect(result.current.dashboardProps).toBe(props);
  });

  it('gives an empty list when the dashboard has no filters', () => {
    useGetDashboardModel.mockReturnValue({ dashboard: { oid: 'd1' }, isLoading: false });
    toDashboardProps.mockReturnValue({ title: 'Sales', widgets: [] });
    const { result } = renderHook(() => useDashboardFilters('d1'));
    expect(result.current.filters).toEqual([]);
  });

  it('passes errors through', () => {
    const error = new Error('403');
    useGetDashboardModel.mockReturnValue({ dashboard: undefined, isError: true, error });
    const { result } = renderHook(() => useDashboardFilters('d1'));
    expect(result.current).toMatchObject({ isError: true, error });
  });
});
