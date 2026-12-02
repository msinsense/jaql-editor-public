import { FiltersPanel } from '@sisense/sdk-ui';
import { Loader2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CrashGuard } from '@/components/CrashGuard';
import { DashboardPreview } from '@/components/DashboardPreview';
import { JaqlPanel } from '@/components/JaqlPanel';
import { PrimaryFilters } from '@/components/PrimaryFilters';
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

const VIEWS = [
  { id: 'preview', label: 'Preview' },
  { id: 'jaql', label: 'JAQL' },
] as const;

type View = (typeof VIEWS)[number]['id'];

/**
 * The main screen: the filters in CSDK's `FiltersPanel` on one side, and on
 * the other a live preview of the dashboard with those filters or the same
 * filters as dashboard JAQL (tabs).
 *
 * Filters come from a dashboard (seeded once per dashboard) or from pasted
 * JSON (no dashboard, so no preview). Either way they may be a plain list or
 * an AND/OR relations tree; the panel, preview and JAQL all handle both.
 */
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
  const [selectedView, setView] = useState<View>('preview');
  const view: View = dashboard ? selectedView : 'jaql';

  useEffect(() => {
    const loaded = dashboardFilters.filters;
    if (!loaded) return;
    seedFilters(loaded, getFilterList(loaded).filter(isSavedAsPrimary).map(getFilterGuid));
  }, [dashboardFilters.filters, seedFilters]);

  // New filters reuse the full datasource the loaded filters carry.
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

  // Hand-edited JAQL, loaded the same way as a paste. May throw (shown in the panel).
  const applyEdit = (edited: ReportJaqlDocument) =>
    applyEditedFilters(fromReportJaqlDocument(edited), getPrimaryInstanceIds(edited));

  const title = dashboard?.title ?? 'Pasted JAQL';
  const isLoading = !!dashboard && dashboardFilters.isLoading && !filtersSeeded;

  return (
    // On desktop, fills the window height (minus main's padding) so both panels can grow.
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

      <div className="flex flex-col gap-4 md:min-h-0 md:flex-1 md:flex-row">
        <Card className="md:min-h-0 md:w-96 md:shrink-0">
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

        <Card className="md:min-h-0 md:min-w-0 md:flex-1">
          {dashboard && (
            <CardHeader>
              <div role="tablist" aria-label="View" className="flex gap-1">
                {VIEWS.map((v) => (
                  <Button
                    key={v.id}
                    type="button"
                    role="tab"
                    id={`tab-${v.id}`}
                    aria-selected={view === v.id}
                    aria-controls={`panel-${v.id}`}
                    variant={view === v.id ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={() => setView(v.id)}
                  >
                    {v.label}
                  </Button>
                ))}
              </div>
            </CardHeader>
          )}
          {!dashboard && (
            <CardHeader>
              <CardTitle>JAQL</CardTitle>
            </CardHeader>
          )}
          <CardContent className="flex min-h-0 flex-1 flex-col">
            {/* Both stay mounted, so switching tabs doesn't re-query the preview. */}
            {dashboard && (
              <div
                role="tabpanel"
                id="panel-preview"
                aria-labelledby="tab-preview"
                hidden={view !== 'preview'}
                className="min-h-0 flex-1 overflow-auto"
              >
                {filtersSeeded && (
                  <CrashGuard name="preview" resetKey={filters}>
                    <DashboardPreview
                      dashboardProps={dashboardFilters.dashboardProps}
                      filters={filters}
                      onFiltersChange={setFilters}
                    />
                  </CrashGuard>
                )}
              </div>
            )}
            {dashboard ? (
              <div
                role="tabpanel"
                id="panel-jaql"
                aria-labelledby="tab-jaql"
                hidden={view !== 'jaql'}
                className="flex min-h-0 flex-1 flex-col"
              >
                <JaqlPanel document={document} fileTitle={title} onEdit={applyEdit} />
              </div>
            ) : (
              <JaqlPanel document={document} fileTitle={title} onEdit={applyEdit} />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
