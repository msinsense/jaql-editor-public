import type { ReportFilter } from '@/lib/report-jaql';
import { useAppStore } from '@/store/app-store';

/**
 * Report Manager's "primary" flag. CSDK filters have no such setting, so
 * it's picked here and written as `jaql.isPrimary`.
 */
export function PrimaryFilters({ reportFilters }: { reportFilters: ReportFilter[] }) {
  const primaryGuids = useAppStore((s) => s.primaryGuids);
  const togglePrimary = useAppStore((s) => s.togglePrimary);
  const simple = reportFilters.filter((filter) => !filter.isCascading);
  if (simple.length === 0) return null;

  return (
    <fieldset className="flex flex-col gap-2 border-t pt-4">
      <legend className="text-sm font-medium">Primary filters</legend>
      {simple.map((filter) => {
        const id = `primary-${filter.instanceid}`;
        return (
          <label key={filter.instanceid} htmlFor={id} className="flex items-center gap-2 text-sm">
            <input
              id={id}
              type="checkbox"
              className="size-4 accent-primary"
              checked={primaryGuids.includes(filter.instanceid)}
              onChange={() => togglePrimary(filter.instanceid)}
            />
            {filter.jaql.title || filter.jaql.dim}
          </label>
        );
      })}
    </fieldset>
  );
}
