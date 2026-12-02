/**
 * Edits the `filter` part of a dashboard filter's JAQL, as the offline
 * editor needs it. Pure functions on plain JSON — no Compose SDK.
 */

export type FilterBody = Record<string, unknown>;

/** What the offline editor can show fields for. Anything else (rankings,
 * conditions, AND/OR bodies…) is edited as JSON. */
export type FilterBodyKind = 'members' | 'range' | 'other';

export type MembersMode = 'all' | 'include' | 'exclude';

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isExclude(body: FilterBody): body is FilterBody & { exclude: { members: unknown[] } } {
  return isObject(body.exclude) && Array.isArray(body.exclude.members);
}

export function getFilterBodyKind(body: FilterBody): FilterBodyKind {
  if (Array.isArray(body.members) || body.all === true || isExclude(body)) return 'members';
  const keys = Object.keys(body);
  if (keys.length > 0 && keys.every((key) => key === 'from' || key === 'to')) return 'range';
  if (keys.length === 0) return 'members';
  return 'other';
}

export function getMembersMode(body: FilterBody): MembersMode {
  if (isExclude(body)) return 'exclude';
  if (body.all !== true && Array.isArray(body.members)) return 'include';
  return 'all';
}

export function getMembers(body: FilterBody): string[] {
  const members = isExclude(body) ? body.exclude.members : body.members;
  return Array.isArray(members) ? members.map(String) : [];
}

export function getMultiSelection(body: FilterBody): boolean {
  return body.multiSelection !== false;
}

function build(mode: MembersMode, members: string[], multiSelection: boolean): FilterBody {
  if (mode === 'all') return { explicit: false, multiSelection, all: true };
  if (mode === 'exclude') return { explicit: false, multiSelection, exclude: { members } };
  return { explicit: true, multiSelection, members };
}

export function setMembersMode(body: FilterBody, mode: MembersMode): FilterBody {
  return build(mode, getMembers(body), getMultiSelection(body));
}

/** Replaces the member list, keeping include/exclude. "All" becomes
 * "include" once there are members to include. */
export function setMembers(body: FilterBody, members: string[]): FilterBody {
  const current = getMembersMode(body);
  const mode = current === 'all' && members.length > 0 ? 'include' : current;
  return build(mode, members, getMultiSelection(body));
}

export function setMultiSelection(body: FilterBody, multiSelection: boolean): FilterBody {
  const members = getMembers(body);
  // A single-selection filter keeps only the first member, as Sisense does.
  return build(
    getMembersMode(body),
    multiSelection ? members : members.slice(0, 1),
    multiSelection,
  );
}

/** Sets `from` or `to`; an empty value removes it. */
export function setRangeBound(body: FilterBody, bound: 'from' | 'to', value: string): FilterBody {
  const { [bound]: _old, ...rest } = body;
  return value === '' ? rest : { ...rest, [bound]: value };
}
