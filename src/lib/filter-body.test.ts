import { describe, expect, it } from 'vitest';
import {
  getFilterBodyKind,
  getMembers,
  getMembersMode,
  setMembers,
  setMembersMode,
  setMultiSelection,
  setRangeBound,
} from './filter-body';

const include = { explicit: true, multiSelection: true, members: ['Brazil', 'Chile'] };

describe('getFilterBodyKind', () => {
  it.each([
    [include, 'members'],
    [{ explicit: false, multiSelection: true, all: true }, 'members'],
    [{ exclude: { members: ['A'] } }, 'members'],
    [{}, 'members'],
    [{ from: '2013-01-01', to: '2013-12-31' }, 'range'],
    [{ from: 10 }, 'range'],
    [{ top: 5, by: {} }, 'other'],
    [{ contains: 'x' }, 'other'],
  ])('%j is %s', (body, kind) => {
    expect(getFilterBodyKind(body)).toBe(kind);
  });
});

describe('members', () => {
  it('reads the mode and members', () => {
    expect(getMembersMode(include)).toBe('include');
    expect(getMembersMode({ all: true })).toBe('all');
    expect(getMembersMode({ exclude: { members: ['A'] } })).toBe('exclude');
    expect(getMembers({ exclude: { members: ['A'] } })).toEqual(['A']);
  });

  it('switches mode, keeping the members', () => {
    const excluded = setMembersMode(include, 'exclude');
    expect(excluded).toEqual({
      explicit: false,
      multiSelection: true,
      exclude: { members: ['Brazil', 'Chile'] },
    });
    expect(setMembersMode(excluded, 'include')).toEqual(include);
    expect(setMembersMode(include, 'all')).toEqual({
      explicit: false,
      multiSelection: true,
      all: true,
    });
  });

  it('turns "all" into "include" once members are added', () => {
    expect(setMembers({ all: true, multiSelection: true }, ['Peru'])).toEqual({
      explicit: true,
      multiSelection: true,
      members: ['Peru'],
    });
  });

  it('keeps one member when multi-selection is turned off', () => {
    expect(setMultiSelection(include, false)).toEqual({
      explicit: true,
      multiSelection: false,
      members: ['Brazil'],
    });
  });
});

describe('setRangeBound', () => {
  it('sets and removes bounds', () => {
    expect(setRangeBound({ from: 'a' }, 'to', 'b')).toEqual({ from: 'a', to: 'b' });
    expect(setRangeBound({ from: 'a', to: 'b' }, 'from', '')).toEqual({ to: 'b' });
  });
});
