import {
  type DashboardProps,
  dashboardModelTranslator,
  useGetDashboardModel,
} from '@sisense/sdk-ui';
import { useMemo } from 'react';
import type { FiltersOrRelations } from '@/lib/to-report-jaql';

/**
 * Loads a dashboard with its widgets and its own filters as CSDK filters —
 * a list, or an AND/OR relations tree when the dashboard saved one.
 *
 * Read through the public `dashboardModelTranslator.toDashboardProps`, since
 * `DashboardModel.filters` is marked internal in the SDK. `dashboardProps`
 * feeds the preview's `Dashboard` component.
 */
export function useDashboardFilters(dashboardOid: string) {
  const { dashboard, isLoading, isError, error } = useGetDashboardModel({
    dashboardOid,
    includeWidgets: true,
    includeFilters: true,
    enabled: !!dashboardOid,
  });

  const result = useMemo<{
    filters: FiltersOrRelations | undefined;
    dashboardProps: DashboardProps | undefined;
  }>(() => {
    if (!dashboard) return { filters: undefined, dashboardProps: undefined };
    const dashboardProps = dashboardModelTranslator.toDashboardProps(dashboard);
    return { filters: dashboardProps.filters ?? [], dashboardProps };
  }, [dashboard]);

  return { ...result, isLoading, isError, error };
}
