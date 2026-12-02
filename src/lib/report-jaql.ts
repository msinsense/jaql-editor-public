/**
 * The dashboard-filter JSON that Sisense dashboards and the Report Manager
 * store, and how to read and write it. No Compose SDK here: the offline
 * editor works on these types directly. Converting to and from CSDK filters
 * lives in `to-report-jaql.ts`.
 */

export interface ReportDatasource {
  title: string;
  live?: boolean;
  fullname?: string;
  [key: string]: unknown;
}

export interface ReportFilterJaql {
  table?: string;
  column?: string;
  dim: string;
  datatype: string;
  title: string;
  datasource?: ReportDatasource;
  filter: Record<string, unknown>;
  isPrimary?: boolean;
  [key: string]: unknown;
}

export interface ReportSimpleFilter {
  jaql: ReportFilterJaql;
  instanceid: string;
  isCascading: false;
  disabled: boolean;
  [key: string]: unknown;
}

/** A cascading level is a filter JAQL plus its own `instanceid`, which
 * filter relations point to. */
export type ReportCascadeLevel = ReportFilterJaql & { instanceid?: string };

export interface ReportCascadingFilter {
  levels: ReportCascadeLevel[];
  instanceid: string;
  isCascading: true;
  disabled: boolean;
  [key: string]: unknown;
}

export type ReportFilter = ReportSimpleFilter | ReportCascadingFilter;

/** A node of the AND/OR tree dashboards save. Leaves point to filters by
 * `instanceId`; a cascading filter is a `CascadingIdentifier` of its levels. */
export type ReportRelationsNode =
  | { type: 'Identifier'; instanceId: string }
  | { type: 'CascadingIdentifier'; levels: { type: 'Identifier'; instanceId: string }[] }
  | { type: 'ParenthesizedLogicalExpression'; value: ReportRelationsNode }
  | {
      type: 'LogicalExpression';
      operator: 'AND' | 'OR';
      left: ReportRelationsNode;
      right: ReportRelationsNode;
    };

export interface ReportFilterRelations {
  datasource: string;
  filterRelations: ReportRelationsNode;
}

/** Filters plus their AND/OR relations, if any. */
export interface ReportJaqlDocument {
  filters: ReportFilter[];
  filterRelations?: ReportFilterRelations[];
}

export class ReportJaqlError extends Error {}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** An id in the shape Sisense uses for `instanceid`, e.g. `5BE57-434B-09`. */
export function newInstanceId(random: () => number = Math.random): string {
  const hex = (length: number) =>
    Array.from({ length }, () => Math.floor(random() * 16).toString(16))
      .join('')
      .toUpperCase();
  return `${hex(5)}-${hex(4)}-${hex(2)}`;
}

function readJaql(value: unknown, where: string): ReportFilterJaql {
  if (!isObject(value)) throw new ReportJaqlError(`${where}: "jaql" must be an object.`);
  if (typeof value.dim !== 'string' && !(value.table && value.column)) {
    throw new ReportJaqlError(`${where}: the JAQL needs a "dim" (or "table" and "column").`);
  }
  const dim = typeof value.dim === 'string' ? value.dim : `[${value.table}.${value.column}]`;
  return {
    ...value,
    dim,
    datatype: typeof value.datatype === 'string' ? value.datatype : 'text',
    title: typeof value.title === 'string' ? value.title : String(value.column ?? dim),
    filter: isObject(value.filter) ? value.filter : {},
  } as ReportFilterJaql;
}

function readFilter(value: unknown, index: number): ReportFilter {
  const where = `Filter ${index + 1}`;
  if (!isObject(value)) throw new ReportJaqlError(`${where} isn't an object.`);
  const instanceid =
    typeof value.instanceid === 'string' && value.instanceid ? value.instanceid : newInstanceId();
  const disabled = value.disabled === true;

  if (value.isCascading === true || Array.isArray(value.levels)) {
    if (!Array.isArray(value.levels) || value.levels.length === 0) {
      throw new ReportJaqlError(`${where} is cascading but has no "levels".`);
    }
    return {
      ...value,
      levels: value.levels.map((level, i) => {
        const jaql = readJaql(level, `${where}, level ${i + 1}`);
        return { ...jaql, instanceid: String(jaql.instanceid ?? newInstanceId()) };
      }),
      instanceid,
      isCascading: true,
      disabled,
    };
  }

  return { ...value, jaql: readJaql(value.jaql, where), instanceid, isCascading: false, disabled };
}

/**
 * Reads pasted JSON: a list of filters, a single filter, or an object with
 * `filters` (and optionally `filterRelations`), such as a dashboard export.
 * Missing `instanceid`s are generated, so relations and edits can rely on them.
 */
export function parseReportJaql(text: string): ReportJaqlDocument {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ReportJaqlError("This isn't valid JSON.");
  }

  let rawFilters: unknown[];
  let rawRelations: unknown;
  if (Array.isArray(parsed)) {
    rawFilters = parsed;
  } else if (isObject(parsed) && Array.isArray(parsed.filters)) {
    rawFilters = parsed.filters;
    rawRelations = parsed.filterRelations;
  } else if (isObject(parsed)) {
    rawFilters = [parsed];
  } else {
    throw new ReportJaqlError('Paste a filter, a list of filters, or an object with "filters".');
  }
  if (rawFilters.length === 0) throw new ReportJaqlError('There are no filters in this JSON.');

  const filters = rawFilters.map(readFilter);
  const filterRelations = Array.isArray(rawRelations)
    ? rawRelations.filter(
        (r): r is ReportFilterRelations => isObject(r) && isObject(r.filterRelations),
      )
    : undefined;

  return filterRelations?.length ? { filters, filterRelations } : { filters };
}

/** The JSON to show and export: a plain list, unless there are relations. */
export function serializeReportJaql(document: ReportJaqlDocument): string {
  const value = document.filterRelations?.length ? document : document.filters;
  return JSON.stringify(value, null, 2);
}

/** Title to show for a filter. */
export function getReportFilterTitle(filter: ReportFilter): string {
  const jaql = filter.isCascading ? filter.levels[0] : filter.jaql;
  return jaql?.title || jaql?.dim || `Filter ${filter.instanceid}`;
}

/** `instanceid`s of the filters saved with `isPrimary`. */
export function getPrimaryInstanceIds(document: ReportJaqlDocument): string[] {
  return document.filters
    .filter((filter) => !filter.isCascading && filter.jaql.isPrimary === true)
    .map((filter) => filter.instanceid);
}
