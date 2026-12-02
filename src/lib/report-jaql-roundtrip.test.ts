import { isFilterRelations } from '@sisense/sdk-data';
import { describe, expect, it } from 'vitest';
import { parseReportJaql, type ReportJaqlDocument } from './report-jaql';
import { fromReportJaqlDocument, getFilterList, toReportJaqlDocument } from './to-report-jaql';

const datasource = {
  title: 'Sample ECommerce',
  fullname: 'LocalHost/Sample ECommerce',
  id: 'aLOCALHOST_aSAMPLEIAAaECOMMERCE',
  address: 'LocalHost',
  database: 'aSampleIAAaECommerce',
  live: false,
};

const countryJaql = {
  table: 'Country',
  column: 'Country',
  dim: '[Country.Country]',
  datatype: 'text',
  title: 'Country',
  datasource,
  collapsed: true,
  isDashboardFilter: true,
  filter: { explicit: true, multiSelection: true, members: ['Brazil'] },
};

const genderJaql = {
  table: 'Commerce',
  column: 'Gender',
  dim: '[Commerce.Gender]',
  datatype: 'text',
  title: 'Gender',
  datasource,
  filter: { explicit: false, multiSelection: true, all: true },
};

const document: ReportJaqlDocument = {
  filters: [
    { jaql: countryJaql, instanceid: 'F1', isCascading: false, disabled: false },
    { jaql: genderJaql, instanceid: 'F2', isCascading: false, disabled: true },
    {
      levels: [
        { ...countryJaql, instanceid: 'L1', title: 'Country level' },
        { ...genderJaql, instanceid: 'L2', title: 'Gender level' },
      ],
      instanceid: 'C1',
      isCascading: true,
      disabled: false,
    },
  ],
  filterRelations: [
    {
      datasource: 'LocalHost/Sample ECommerce',
      filterRelations: {
        type: 'LogicalExpression',
        operator: 'AND',
        left: {
          type: 'ParenthesizedLogicalExpression',
          value: {
            type: 'LogicalExpression',
            operator: 'OR',
            left: { type: 'Identifier', instanceId: 'F1' },
            right: { type: 'Identifier', instanceId: 'F2' },
          },
        },
        right: {
          type: 'CascadingIdentifier',
          levels: [
            { type: 'Identifier', instanceId: 'L1' },
            { type: 'Identifier', instanceId: 'L2' },
          ],
        },
      },
    },
  ],
};

describe('pasted JAQL round trip', () => {
  it('keeps a plain list of filters as they were', () => {
    const plain = { filters: document.filters.slice(0, 2) };
    const filters = fromReportJaqlDocument(plain);
    expect(Array.isArray(filters)).toBe(true);
    expect(toReportJaqlDocument(filters)).toEqual(plain);
  });

  it('turns filter relations into CSDK relations and back', () => {
    const filters = fromReportJaqlDocument(document);
    expect(isFilterRelations(filters)).toBe(true);
    expect(getFilterList(filters)).toHaveLength(3);

    const output = toReportJaqlDocument(filters, { fallbackDatasource: datasource });
    expect(output.filterRelations).toEqual(document.filterRelations);
    expect(output.filters).toEqual(document.filters);
  });

  it('reads the same document from pasted text', () => {
    const pasted = parseReportJaql(JSON.stringify(document));
    expect(pasted).toEqual(document);
  });
});
