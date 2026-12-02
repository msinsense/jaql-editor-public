import { describe, expect, it } from 'vitest';
import {
  getReportFilterTitle,
  newInstanceId,
  parseReportJaql,
  ReportJaqlError,
  serializeReportJaql,
} from './report-jaql';

const jaql = {
  table: 'Country',
  column: 'Country',
  dim: '[Country.Country]',
  datatype: 'text',
  title: 'Country',
  filter: { explicit: true, multiSelection: true, members: ['Brazil'] },
};

describe('parseReportJaql', () => {
  it('reads a list of filters', () => {
    const text = JSON.stringify([{ jaql, instanceid: 'A', isCascading: false, disabled: false }]);
    expect(parseReportJaql(text)).toEqual({
      filters: [{ jaql, instanceid: 'A', isCascading: false, disabled: false }],
    });
  });

  it('reads a single filter and fills in what is missing', () => {
    const { filters } = parseReportJaql(JSON.stringify({ jaql: { ...jaql, dim: undefined } }));
    expect(filters).toHaveLength(1);
    const [filter] = filters;
    expect(filter.isCascading).toBe(false);
    expect(filter.disabled).toBe(false);
    expect(filter.instanceid).toMatch(/^[0-9A-F]{5}-[0-9A-F]{4}-[0-9A-F]{2}$/);
    expect(!filter.isCascading && filter.jaql.dim).toBe('[Country.Country]');
  });

  it('reads a dashboard-style object with relations', () => {
    const relations = [
      { datasource: 'ds', filterRelations: { type: 'Identifier', instanceId: 'A' } },
    ];
    const doc = parseReportJaql(
      JSON.stringify({ filters: [{ jaql, instanceid: 'A' }], filterRelations: relations }),
    );
    expect(doc.filterRelations).toEqual(relations);
  });

  it('gives cascading levels their own ids', () => {
    const { filters } = parseReportJaql(JSON.stringify([{ isCascading: true, levels: [jaql] }]));
    const [filter] = filters;
    expect(filter.isCascading && filter.levels[0].instanceid).toBeTruthy();
  });

  it.each([
    ['not json', "This isn't valid JSON."],
    ['[]', 'There are no filters in this JSON.'],
    ['42', 'Paste a filter, a list of filters'],
    ['[{"instanceid":"A"}]', 'Filter 1: "jaql" must be an object.'],
    ['[{"jaql":{"title":"x"}}]', 'Filter 1: the JAQL needs a "dim"'],
    ['[{"isCascading":true,"levels":[]}]', 'Filter 1 is cascading but has no "levels".'],
  ])('rejects %s', (text, message) => {
    expect(() => parseReportJaql(text)).toThrow(ReportJaqlError);
    expect(() => parseReportJaql(text)).toThrow(message);
  });
});

describe('serializeReportJaql', () => {
  const filters = [{ jaql, instanceid: 'A', isCascading: false as const, disabled: false }];

  it('writes a plain list without relations', () => {
    expect(JSON.parse(serializeReportJaql({ filters }))).toEqual(filters);
  });

  it('writes the whole object with relations', () => {
    const doc = {
      filters,
      filterRelations: [
        { datasource: 'ds', filterRelations: { type: 'Identifier' as const, instanceId: 'A' } },
      ],
    };
    expect(JSON.parse(serializeReportJaql(doc))).toEqual(doc);
  });
});

describe('helpers', () => {
  it('builds Sisense-shaped ids', () => {
    expect(newInstanceId(() => 0.5)).toBe('88888-8888-88');
  });

  it('titles filters', () => {
    expect(
      getReportFilterTitle({ jaql, instanceid: 'A', isCascading: false, disabled: false }),
    ).toBe('Country');
  });
});
