import { Dashboard, type DashboardProps } from '@sisense/sdk-ui';
import { Loader2 } from 'lucide-react';
import type { FiltersOrRelations } from '@/lib/to-report-jaql';

interface DashboardPreviewProps {
  dashboardProps: DashboardProps | undefined;
  filters: FiltersOrRelations;
  onFiltersChange: (filters: FiltersOrRelations) => void;
}

/**
 * A live render of the dashboard with the edited filters applied.
 *
 * Uses `Dashboard` with the dashboard's own props rather than `DashboardById`,
 * which only takes an oid and would always show the saved filters. Its own
 * filters panel is hidden — the panel beside it is the editor — but filter
 * changes made inside the preview (e.g. cross-filtering from a widget) are
 * passed back, so the JAQL follows them.
 */
export function DashboardPreview({
  dashboardProps,
  filters,
  onFiltersChange,
}: DashboardPreviewProps) {
  if (!dashboardProps) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Loading dashboard…
      </p>
    );
  }

  return (
    <Dashboard
      {...dashboardProps}
      filters={filters}
      config={{ ...dashboardProps.config, filtersPanel: { visible: false } }}
      onChange={(event) => {
        if (event.type === 'filters/updated') {
          onFiltersChange(event.payload);
        }
      }}
    />
  );
}
