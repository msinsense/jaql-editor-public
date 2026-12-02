import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ReportFilter } from '@/lib/report-jaql';
import { JaqlPanel, toFileName } from './JaqlPanel';

const reportFilters: ReportFilter[] = [
  {
    jaql: {
      dim: '[Country.Country]',
      datatype: 'text',
      title: 'Country',
      filter: { explicit: true, multiSelection: true, members: ['Brazil'] },
    },
    instanceid: 'G1',
    isCascading: false,
    disabled: false,
  },
];

describe('JaqlPanel', () => {
  it('shows the filters as formatted JSON', () => {
    render(<JaqlPanel document={{ filters: reportFilters }} fileTitle="Sales" />);
    expect((screen.getByLabelText('Filters JAQL') as HTMLTextAreaElement).value).toBe(
      JSON.stringify(reportFilters, null, 2),
    );
    expect(screen.getByText(/1 filter,/)).toBeInTheDocument();
  });

  it('copies the JSON to the clipboard', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText');
    render(<JaqlPanel document={{ filters: reportFilters }} fileTitle="Sales" />);

    await user.click(screen.getByRole('button', { name: 'Copy' }));

    expect(writeText).toHaveBeenCalledWith(JSON.stringify(reportFilters, null, 2));
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument();
  });
});

describe('toFileName', () => {
  it('slugs the dashboard title and adds the date', () => {
    expect(toFileName('Sales — Q1 / 2026', new Date('2026-11-24T10:00:00Z'))).toBe(
      'jaql-filters-sales-q1-2026-2026-11-24.json',
    );
    expect(toFileName('', new Date('2026-11-24T10:00:00Z'))).toBe(
      'jaql-filters-dashboard-2026-11-24.json',
    );
  });
});

describe('JaqlPanel with relations', () => {
  it('writes the filters and their relations as one object', () => {
    const document = {
      filters: reportFilters,
      filterRelations: [
        { datasource: 'ds', filterRelations: { type: 'Identifier' as const, instanceId: 'G1' } },
      ],
    };
    render(<JaqlPanel document={document} fileTitle="Sales" />);
    expect(
      JSON.parse((screen.getByLabelText('Filters JAQL') as HTMLTextAreaElement).value ?? ''),
    ).toEqual(document);
    expect(screen.getByText(/with AND\/OR relations/)).toBeInTheDocument();
  });
});

describe('JaqlPanel editing', () => {
  const box = () => screen.getByLabelText('Filters JAQL') as HTMLTextAreaElement;
  const edited = [{ ...reportFilters[0], disabled: true }];

  it('is read-only without onEdit', () => {
    render(<JaqlPanel document={{ filters: reportFilters }} fileTitle="Sales" />);
    expect(box()).toHaveAttribute('readonly');
  });

  it('applies valid edits once typing pauses', async () => {
    const onEdit = vi.fn();
    render(<JaqlPanel document={{ filters: reportFilters }} fileTitle="Sales" onEdit={onEdit} />);

    fireEvent.change(box(), { target: { value: JSON.stringify(edited) } });
    expect(onEdit).not.toHaveBeenCalled();

    await waitFor(() => expect(onEdit).toHaveBeenCalledWith({ filters: edited }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps invalid text, explains it, and can discard it', async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    render(<JaqlPanel document={{ filters: reportFilters }} fileTitle="Sales" onEdit={onEdit} />);

    fireEvent.change(box(), { target: { value: '[{ broken' } });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Not applied: This isn't valid JSON.",
    );
    expect(box().value).toBe('[{ broken');
    expect(onEdit).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Discard edits' }));
    expect(box().value).toBe(JSON.stringify(reportFilters, null, 2));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows errors thrown while applying', async () => {
    const onEdit = vi.fn(() => {
      throw new Error('Filter 1 can not be read');
    });
    render(<JaqlPanel document={{ filters: reportFilters }} fileTitle="Sales" onEdit={onEdit} />);

    fireEvent.change(box(), { target: { value: JSON.stringify(edited) } });
    expect(await screen.findByRole('alert')).toHaveTextContent('Filter 1 can not be read');
  });
});
