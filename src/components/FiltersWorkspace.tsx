import { FiltersPanel } from '@sisense/sdk-ui';
import { Loader2 } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { CrashGuard } from '@/components/CrashGuard';
import { DashboardPreview } from '@/components/DashboardPreview';
import { JaqlPanel } from '@/components/JaqlPanel';
import { PrimaryFilters } from '@/components/PrimaryFilters';
import { type WorkspaceColumn, WorkspaceColumns } from '@/components/WorkspaceColumns';
import { useDashboardFilters } from '@/hooks/useDashboardFilters';
import { getPrimaryInstanceIds, type ReportJaqlDocument } from '@/lib/report-jaql';
import {
  findSavedDatasource,
  fromReportJaqlDocument,
  getFilterGuid,
  getFilterList,
  isSavedAsPrimary,
  toReportDatasource,
  toReportJaqlDocument,
} from '@/lib/to-report-jaql';
import { getErrorMessage } from '@/shared/bootstrap';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { useAppStore } from '@/store/app-store';

export function FiltersWorkspace() {
  const dashboard = useAppStore((s) => s.dashboard);
  const filters = useAppStore((s) => s.filters);
  const filtersSeeded = useAppStore((s) => s.filtersSeeded);
  const primaryGuids = useAppStore((s) => s.primaryGuids);
  const seedFilters = useAppStore((s) => s.seedFilters);
  const setFilters = useAppStore((s) => s.setFilters);
  const applyEditedFilters = useAppStore((s) => s.applyEditedFilters);
  const changeDashboard = useAppStore((s) => s.changeDashboard);
  const openPaste = useAppStore((s) => s.openPaste);
  const disconnect = useAppStore((s) => s.disconnect);

  const dashboardFilters = useDashboardFilters(dashboard?.oid ?? '');

  useEffect(() => {
    const loaded = dashboardFilters.filters;
    if (!loaded) return;
    seedFilters(loaded, getFilterList(loaded).filter(isSavedAsPrimary).map(getFilterGuid));
  }, [dashboardFilters.filters, seedFilters]);

  const fallbackDatasource = useMemo(
    () =>
      findSavedDatasource(getFilterList(dashboardFilters.filters ?? filters)) ??
      toReportDatasource(dashboard?.dataSource),
    [dashboardFilters.filters, filters, dashboard?.dataSource],
  );

  const document = useMemo(
    () =>
      toReportJaqlDocument(filters, { fallbackDatasource, primaryGuids: new Set(primaryGuids) }),
    [filters, fallbackDatasource, primaryGuids],
  );

  const applyEdit = (edited: ReportJaqlDocument) =>
    applyEditedFilters(fromReportJaqlDocument(edited), getPrimaryInstanceIds(edited));

  const title = dashboard?.title ?? 'Pasted JAQL';
  const isLoading = !!dashboard && dashboardFilters.isLoading && !filtersSeeded;

  const filtersCard = (
    <Card className="h-full min-h-0">
      <CardHeader>
        <CardTitle>Filters</CardTitle>
        <CardDescription>
          {dashboard ? 'Loaded from the dashboard.' : 'Loaded from your JSON.'} Edit them here.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto">
        {isLoading && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Loading dashboard filters…
          </p>
        )}
        {dashboardFilters.isError && (
          <p className="text-sm text-destructive" role="alert">
            Couldn't load the dashboard's filters:{' '}
            {getErrorMessage(dashboardFilters.error, 'unknown error')}
          </p>
        )}
        {filtersSeeded && (
          <>
            <CrashGuard name="filters panel" resetKey={filters}>
              <FiltersPanel
                filters={filters}
                defaultDataSource={dashboard?.dataSource ?? fallbackDatasource?.title}
                onFiltersChange={setFilters}
                config={{
                  actions: {
                    addFilter: { enabled: true },
                    editFilter: { enabled: true },
                    deleteFilter: { enabled: true },
                  },
                }}
              />
            </CrashGuard>
            <PrimaryFilters reportFilters={document.filters} />
          </>
        )}
      </CardContent>
    </Card>
  );

  const jaqlCard = <JaqlPanel document={document} fileTitle={title} onEdit={applyEdit} />;

  const columns: WorkspaceColumn[] = dashboard
    ? [
        { id: 'filters', defaultSize: '25', minSize: 280, content: filtersCard },
        {
          id: 'preview',
          defaultSize: '45',
          minSize: 400,
          content: (
            <Card className="h-full min-h-0">
              <CardHeader>
                <CardTitle>Preview</CardTitle>
                <CardDescription>{dashboard.title}</CardDescription>
              </CardHeader>
              <CardContent className="min-h-0 flex-1 overflow-auto">
                {filtersSeeded && (
                  <CrashGuard name="preview" resetKey={filters}>
                    <DashboardPreview
                      dashboardProps={dashboardFilters.dashboardProps}
                      filters={filters}
                      onFiltersChange={setFilters}
                    />
                  </CrashGuard>
                )}
              </CardContent>
            </Card>
          ),
        },
        { id: 'jaql', defaultSize: '30', minSize: 320, content: jaqlCard },
      ]
    : [
        { id: 'filters', defaultSize: '40', minSize: 280, content: filtersCard },
        { id: 'jaql', defaultSize: '60', minSize: 320, content: jaqlCard },
      ];

  return (
    <div className="flex w-full flex-col gap-4 md:h-[calc(100svh-3.5rem)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold">{title}</h1>
          <p className="text-sm text-muted-foreground">
            {dashboard ? 'Dashboard filters as JAQL' : 'Pasted filters, edited with Compose SDK'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={changeDashboard}>
            {dashboard ? 'Change dashboard' : 'Pick a dashboard'}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={openPaste}>
            Paste JAQL
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={disconnect}>
            Disconnect
          </Button>
        </div>
      </div>

      <WorkspaceColumns layoutId={dashboard ? 'dashboard' : 'pasted'} columns={columns} />
    </div>
  );
}
