import {
  combineFiltersAndRelations,
  convertFilterRelationsModelToRelationRules,
  createFilterFromJaql,
  type DataSource,
  type Filter,
  type FilterJaql,
  type FilterRelations,
  type FilterRelationsModelNode,
  filterFactory,
  filterRelationRulesToFilterRelationsModel,
  splitFiltersAndRelations,
} from '@sisense/sdk-data';
import type {
  ReportDatasource,
  ReportFilter,
  ReportFilterJaql,
  ReportJaqlDocument,
  ReportRelationsNode,
} from './report-jaql';

export type {
  ReportDatasource,
  ReportFilter,
  ReportFilterJaql,
  ReportJaqlDocument,
} from './report-jaql';

/**
 * Turns Compose SDK filters into the dashboard-filter JSON that Sisense
 * dashboards (and the Report Manager) store, e.g.
 * `{ jaql: { table, column, dim, datatype, datasource, title, filter }, instanceid, isCascading, disabled }`.
 *
 * This is not what CSDK's own `filter.jaql()` returns: that is a query
 * element (`{ jaql: {...}, panel: 'scope' }`, no `instanceid`/`isCascading`,
 * and an empty filter when disabled).
 *
 * CSDK has no public API for this conversion, so this is the one module that
 * reads filter fields marked internal in the SDK's type definitions
 * (`config`, `attribute.jaql()`, `filterJaql()`, a cascading filter's
 * `filters`) and calls sdk-data helpers marked internal
 * (`createFilterFromJaql` and the filter-relations converters). Keep every
 * such use in this file, and re-check it against the
 * installed `.d.ts` files when the SDK version changes.
 */

export interface ReportJaqlOptions {
  /** Used when a filter carries no data source of its own (e.g. one just
   * added in the filters panel). */
  fallbackDatasource?: ReportDatasource;
  /** Filter guids to mark `isPrimary` in the output. */
  primaryGuids?: ReadonlySet<string>;
}

type JaqlObject = Record<string, unknown>;

/** The internal surface read here — see the note at the top of the file. */
interface InternalFilter {
  filterType: string;
  config: { guid: string; disabled?: boolean; originalFilterJaql?: unknown };
  attribute: { jaql(nested: true): JaqlObject; dataSource?: DataSource };
  filterJaql(): unknown;
  filters?: Filter[];
}

function asInternal(filter: Filter): InternalFilter {
  return filter as unknown as InternalFilter;
}

function isObject(value: unknown): value is JaqlObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** `[Commerce.Revenue]` → `{ table: 'Commerce', column: 'Revenue' }`. Date
 * dims like `[Commerce.Date (Calendar)]` drop the calendar suffix. */
export function parseDim(dim: unknown): { table?: string; column?: string } {
  if (typeof dim !== 'string') return {};
  const match = /^\[([^.\]]+)\.(.+)\]$/.exec(dim.trim());
  if (!match) return {};
  return { table: match[1], column: match[2].replace(/ \([^)]*\)$/, '') };
}

/** A CSDK `DataSource` (a title, or `{ title, type }`) as dashboard JSON. */
export function toReportDatasource(
  dataSource: DataSource | undefined,
): ReportDatasource | undefined {
  if (!dataSource) return undefined;
  if (typeof dataSource === 'string') return { title: dataSource };
  if (isObject(dataSource) && typeof dataSource.title === 'string') {
    return {
      title: dataSource.title,
      ...(dataSource.type ? { live: dataSource.type === 'live' } : {}),
    };
  }
  return undefined;
}

/**
 * Dashboard JSON spells members selections out: `explicit` says a list was
 * picked, `all` that nothing was. CSDK leaves both implicit.
 */
function toReportFilterBody(filterJaql: unknown, multiSelection: boolean): JaqlObject {
  if (!isObject(filterJaql)) return {};
  if (Array.isArray(filterJaql.members)) {
    if (filterJaql.members.length === 0) {
      return { explicit: false, multiSelection, all: true };
    }
    return { explicit: true, multiSelection, members: filterJaql.members };
  }
  if (isObject(filterJaql.exclude) && Array.isArray(filterJaql.exclude.members)) {
    return { explicit: false, multiSelection, exclude: filterJaql.exclude };
  }
  return filterJaql;
}

function toLevelJaql(filter: Filter, options: ReportJaqlOptions): ReportFilterJaql {
  const internal = asInternal(filter);
  const original = isObject(internal.config.originalFilterJaql)
    ? internal.config.originalFilterJaql
    : {};
  const { sort, ...attribute } = internal.attribute.jaql(true);
  const { filter: _staleFilter, ...originalRest } = original;
  const config = internal.config as { enableMultiSelection?: boolean };

  const jaql: ReportFilterJaql = {
    ...parseDim(attribute.dim),
    ...originalRest,
    ...attribute,
    // A title renamed on the dashboard lives only in the saved JAQL.
    title: String(original.title ?? attribute.title ?? ''),
    dim: String(attribute.dim ?? original.dim ?? ''),
    datatype: String(attribute.datatype ?? original.datatype ?? ''),
    filter: toReportFilterBody(internal.filterJaql(), config.enableMultiSelection ?? true),
  };
  // Date attributes add a default sort; keep it only if the dashboard saved one.
  if (sort !== undefined && original.sort !== undefined) jaql.sort = original.sort;

  const datasource =
    (isObject(original.datasource) ? (original.datasource as ReportDatasource) : undefined) ??
    toReportDatasource(internal.attribute.dataSource) ??
    options.fallbackDatasource;
  if (datasource) jaql.datasource = datasource;

  if (options.primaryGuids) {
    if (options.primaryGuids.has(internal.config.guid)) jaql.isPrimary = true;
    else delete jaql.isPrimary;
  }
  return jaql;
}

export function isCascading(filter: Filter): boolean {
  return filter.filterType === 'cascading';
}

/** Guid CSDK keeps for each filter — the dashboard's `instanceid` when the
 * filter was loaded from one. */
export function getFilterGuid(filter: Filter): string {
  return asInternal(filter).config.guid;
}

/** Whether the saved dashboard JAQL marked this filter primary. */
export function isSavedAsPrimary(filter: Filter): boolean {
  const original = asInternal(filter).config.originalFilterJaql;
  return isObject(original) && original.isPrimary === true;
}

export function toReportFilter(filter: Filter, options: ReportJaqlOptions = {}): ReportFilter {
  const internal = asInternal(filter);
  const instanceid = internal.config.guid;
  const disabled = internal.config.disabled ?? false;

  if (isCascading(filter)) {
    return {
      // Each level keeps its own instanceid: filter relations point to it.
      levels: (internal.filters ?? []).map((level) => ({
        ...toLevelJaql(level, options),
        instanceid: asInternal(level).config.guid,
      })),
      instanceid,
      isCascading: true,
      disabled,
    };
  }

  return {
    jaql: toLevelJaql(filter, options),
    instanceid,
    isCascading: false,
    disabled,
  };
}

export function toReportFilters(
  filters: Filter[],
  options: ReportJaqlOptions = {},
): ReportFilter[] {
  return filters.map((filter) => toReportFilter(filter, options));
}

/** First full datasource object found in the filters' saved JAQL — a
 * dashboard's own filters carry the complete one (address, id, …), which
 * new filters should reuse. */
export function findSavedDatasource(filters: Filter[]): ReportDatasource | undefined {
  for (const filter of filters) {
    const internal = asInternal(filter);
    const candidates = isCascading(filter) ? (internal.filters ?? []) : [filter];
    for (const candidate of candidates) {
      const original = asInternal(candidate).config.originalFilterJaql;
      if (isObject(original) && isObject(original.datasource)) {
        return original.datasource as ReportDatasource;
      }
    }
  }
  return undefined;
}

/** CSDK keeps filters with AND/OR relations as a tree, otherwise a list. */
export type FiltersOrRelations = Filter[] | FilterRelations;

/** The plain list of filters, whether or not they have relations. */
export function getFilterList(filters: FiltersOrRelations): Filter[] {
  return splitFiltersAndRelations(filters).filters;
}

/**
 * CSDK filters (and their AND/OR relations, if any) as dashboard JSON. A
 * dashboard saves relations next to the filter list, as a tree of
 * `instanceId` references, under the data source's name.
 */
export function toReportJaqlDocument(
  filtersOrRelations: FiltersOrRelations,
  options: ReportJaqlOptions = {},
): ReportJaqlDocument {
  const { filters, relations } = splitFiltersAndRelations(filtersOrRelations);
  const document: ReportJaqlDocument = { filters: toReportFilters(filters, options) };
  const model = filterRelationRulesToFilterRelationsModel(relations, filters);
  if (model) {
    const datasource = options.fallbackDatasource;
    document.filterRelations = [
      {
        datasource: String(datasource?.fullname ?? datasource?.title ?? ''),
        filterRelations: model as ReportRelationsNode,
      },
    ];
  }
  return document;
}

function toCsdkFilter(filter: ReportFilter): Filter {
  if (!filter.isCascading) {
    return createFilterFromJaql(
      filter.jaql as unknown as FilterJaql,
      filter.instanceid,
      filter.disabled,
    );
  }
  const levels = filter.levels.map((level) =>
    createFilterFromJaql(level as unknown as FilterJaql, level.instanceid),
  );
  return filterFactory.cascading(levels, {
    guid: filter.instanceid,
    disabled: filter.disabled,
  });
}

/**
 * Pasted dashboard JSON as CSDK filters — the same way CSDK loads a
 * dashboard's own filters, so the saved JAQL is kept on each filter and the
 * round trip back through `toReportJaqlDocument` keeps its extra fields.
 */
export function fromReportJaqlDocument(document: ReportJaqlDocument): FiltersOrRelations {
  const filters = document.filters.map((filter, index) => {
    try {
      return toCsdkFilter(filter);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(`Filter ${index + 1} can't be read: ${reason}`);
    }
  });
  const model = document.filterRelations?.[0]?.filterRelations;
  if (!model) return filters;
  const rules = convertFilterRelationsModelToRelationRules(
    model as FilterRelationsModelNode,
    filters,
  );
  return combineFiltersAndRelations(filters, rules);
}
