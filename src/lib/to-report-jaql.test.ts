import { createAttribute, createFilterFromJaql, filterFactory } from '@sisense/sdk-data';
import { describe, expect, it } from 'vitest';
import {
  findSavedDatasource,
  getFilterGuid,
  isSavedAsPrimary,
  parseDim,
  toReportDatasource,
  toReportFilter,
  toReportFilters,
} from './to-report-jaql';

const datasource = {
  title: 'Sample ECommerce',
  fullname: 'LocalHost/Sample ECommerce',
  id: 'aLOCALHOST_aSAMPLEIAAaECOMMERCE',
  address: 'LocalHost',
  database: 'aSampleIAAaECommerce',
  live: false,
};

function savedFilter(jaql: Record<string, unknown>, guid: string) {
  return createFilterFromJaql({ datasource, ...jaql } as never, guid);
}

const country = {
  table: 'Country',
  column: 'Country',
  dim: '[Country.Country]',
  datatype: 'text',
  title: 'Country',
};

describe('parseDim', () => {
  it('splits table and column', () => {
    expect(parseDim('[Country.Country]')).toEqual({ table: 'Country', column: 'Country' });
  });

  it('drops the calendar suffix of date dims', () => {
    expect(parseDim('[Commerce.Date (Calendar)]')).toEqual({ table: 'Commerce', column: 'Date' });
  });

  it('returns nothing for unknown shapes', () => {
    expect(parseDim('Revenue')).toEqual({});
    expect(parseDim(undefined)).toEqual({});
  });
});

describe('toReportDatasource', () => {
  it('handles a title and a { title, type } object', () => {
    expect(toReportDatasource('Sample ECommerce')).toEqual({ title: 'Sample ECommerce' });
    expect(toReportDatasource({ title: 'Live', type: 'live' })).toEqual({
      title: 'Live',
      live: true,
    });
    expect(toReportDatasource(undefined)).toBeUndefined();
  });
});

describe('toReportFilter', () => {
  it('writes a saved members filter in dashboard form', () => {
    const filter = savedFilter(
      { ...country, filter: { explicit: true, multiSelection: true, members: ['Brazil'] } },
      'G1',
    );

    expect(toReportFilter(filter)).toEqual({
      jaql: {
        ...country,
        datasource,
        filter: { explicit: true, multiSelection: true, members: ['Brazil'] },
      },
      instanceid: 'G1',
      isCascading: false,
      disabled: false,
    });
  });

  it('writes "include all" as all: true', () => {
    const filter = savedFilter(
      { ...country, filter: { explicit: false, multiSelection: true, all: true } },
      'G2',
    );
    const result = toReportFilter(filter);
    expect(!result.isCascading && result.jaql.filter).toEqual({
      explicit: false,
      multiSelection: true,
      all: true,
    });
  });

  it('keeps excluded members', () => {
    const filter = savedFilter(
      { ...country, filter: { exclude: { members: ['Brazil'] }, multiSelection: true } },
      'G5',
    );
    const result = toReportFilter(filter);
    expect(!result.isCascading && result.jaql.filter).toEqual({
      explicit: false,
      multiSelection: true,
      exclude: { members: ['Brazil'] },
    });
  });

  it('keeps date levels and drops the sort CSDK adds', () => {
    const filter = savedFilter(
      {
        table: 'Commerce',
        column: 'Date',
        dim: '[Commerce.Date (Calendar)]',
        datatype: 'datetime',
        level: 'years',
        title: 'Years',
        filter: { explicit: true, multiSelection: true, members: ['2013-01-01T00:00:00'] },
      },
      'G3',
    );
    const result = toReportFilter(filter);
    expect(result.isCascading).toBe(false);
    if (result.isCascading) return;
    expect(result.jaql.level).toBe('years');
    expect(result.jaql).not.toHaveProperty('sort');
  });

  it('writes date ranges as from/to', () => {
    const filter = savedFilter(
      {
        table: 'Commerce',
        column: 'Date',
        dim: '[Commerce.Date (Calendar)]',
        datatype: 'datetime',
        level: 'days',
        title: 'Days',
        filter: { from: '2013-01-01', to: '2013-12-31' },
      },
      'G4',
    );
    const result = toReportFilter(filter);
    expect(!result.isCascading && result.jaql.filter).toEqual({
      from: '2013-01-01',
      to: '2013-12-31',
    });
  });

  it('keeps the JAQL of a disabled filter, unlike filter.jaql()', () => {
    const filter = savedFilter(
      { ...country, filter: { explicit: true, multiSelection: true, members: ['Brazil'] } },
      'G6',
    );
    filter.config = { ...filter.config, disabled: true };
    const result = toReportFilter(filter);
    expect(result.disabled).toBe(true);
    expect(!result.isCascading && result.jaql.filter).toMatchObject({ members: ['Brazil'] });
  });

  it('fills table, column and datasource for a filter added in the panel', () => {
    const attribute = createAttribute({
      name: 'Country',
      type: 'text-attribute',
      expression: '[Country.Country]',
    });
    const filter = filterFactory.members(attribute, ['Chile'], { guid: 'NEW' });

    expect(toReportFilter(filter, { fallbackDatasource: datasource })).toEqual({
      jaql: {
        ...country,
        datasource,
        filter: { explicit: true, multiSelection: true, members: ['Chile'] },
      },
      instanceid: 'NEW',
      isCascading: false,
      disabled: false,
    });
  });

  it('sets isPrimary from the given guids only', () => {
    const saved = savedFilter(
      {
        ...country,
        isPrimary: true,
        filter: { explicit: true, multiSelection: true, members: ['Brazil'] },
      },
      'P1',
    );
    expect(isSavedAsPrimary(saved)).toBe(true);

    const off = toReportFilter(saved, { primaryGuids: new Set() });
    expect(!off.isCascading && off.jaql).not.toHaveProperty('isPrimary');

    const on = toReportFilter(saved, { primaryGuids: new Set(['P1']) });
    expect(!on.isCascading && on.jaql.isPrimary).toBe(true);
  });

  it('writes a cascading filter as levels', () => {
    const attribute = createAttribute({
      name: 'Country',
      type: 'text-attribute',
      expression: '[Country.Country]',
    });
    const city = createAttribute({
      name: 'City',
      type: 'text-attribute',
      expression: '[Geo.City]',
    });
    const cascading = filterFactory.cascading(
      [filterFactory.members(attribute, ['Brazil']), filterFactory.members(city, ['Recife'])],
      { guid: 'C1' },
    );

    const result = toReportFilter(cascading, { fallbackDatasource: datasource });
    expect(result.isCascading).toBe(true);
    if (!result.isCascading) return;
    expect(result.instanceid).toBe('C1');
    expect(result.levels.map((level) => [level.table, level.column, level.filter])).toEqual([
      ['Country', 'Country', { explicit: true, multiSelection: true, members: ['Brazil'] }],
      ['Geo', 'City', { explicit: true, multiSelection: true, members: ['Recife'] }],
    ]);
  });
});

describe('helpers', () => {
  it('reads guids and the saved datasource', () => {
    const filters = [
      filterFactory.members(
        createAttribute({ name: 'A', type: 'text-attribute', expression: '[T.A]' }),
        [],
      ),
      savedFilter({ ...country, filter: { all: true } }, 'S1'),
    ];
    expect(getFilterGuid(filters[1])).toBe('S1');
    expect(findSavedDatasource(filters)).toEqual(datasource);
    expect(toReportFilters(filters)).toHaveLength(2);
  });
});
