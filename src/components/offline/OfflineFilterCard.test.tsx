import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ReportCascadingFilter, ReportSimpleFilter } from '@/lib/report-jaql';
import { OfflineFilterCard } from './OfflineFilterCard';

const simple: ReportSimpleFilter = {
  jaql: {
    dim: '[Country.Country]',
    datatype: 'text',
    title: 'Country',
    filter: { explicit: true, multiSelection: true, members: ['Brazil'] },
  },
  instanceid: 'G1',
  isCascading: false,
  disabled: false,
};

const cascading: ReportCascadingFilter = {
  levels: [
    {
      dim: '[Category.Category]',
      datatype: 'text',
      title: 'Category',
      filter: { explicit: true, multiSelection: true, members: ['Bikes'] },
      instanceid: 'L1',
    },
    {
      dim: '[Commerce.Date (Calendar)]',
      datatype: 'datetime',
      level: 'years',
      title: 'Years',
      filter: { from: '2013-01-01' },
      instanceid: 'L2',
    },
  ],
  instanceid: 'G2',
  isCascading: true,
  disabled: false,
};

describe('OfflineFilterCard', () => {
  it('shows a simple filter with its dim, datatype and body', () => {
    render(<OfflineFilterCard filter={simple} onChange={vi.fn()} />);
    expect(screen.getByText('Country')).toBeInTheDocument();
    expect(screen.getByText('[Country.Country]')).toBeInTheDocument();
    expect(screen.getByLabelText('Member 1')).toHaveValue('Brazil');
  });

  it('sets and clears isPrimary', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(<OfflineFilterCard filter={simple} onChange={onChange} />);

    await user.click(screen.getByRole('checkbox', { name: 'Primary' }));
    const marked = onChange.mock.calls[0][0];
    expect(marked.jaql.isPrimary).toBe(true);

    rerender(<OfflineFilterCard filter={marked} onChange={onChange} />);
    await user.click(screen.getByRole('checkbox', { name: 'Primary' }));
    expect(onChange.mock.calls[1][0].jaql).not.toHaveProperty('isPrimary');
  });

  it('toggles disabled', async () => {
    const onChange = vi.fn();
    render(<OfflineFilterCard filter={simple} onChange={onChange} />);
    await userEvent.setup().click(screen.getByRole('checkbox', { name: 'Disabled' }));
    expect(onChange).toHaveBeenCalledWith({ ...simple, disabled: true });
  });

  it('writes body edits into the filter JAQL', () => {
    const onChange = vi.fn();
    render(<OfflineFilterCard filter={simple} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('Member 1'), { target: { value: 'Peru' } });
    expect(onChange.mock.calls[0][0].jaql.filter.members).toEqual(['Peru']);
  });

  it('shows each cascading level with no Primary flag', () => {
    render(<OfflineFilterCard filter={cascading} onChange={vi.fn()} />);
    expect(screen.getByText('Cascading')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Primary' })).not.toBeInTheDocument();
    expect(screen.getByText('Level 1: Category')).toBeInTheDocument();
    expect(screen.getByText('Level 2: Years')).toBeInTheDocument();
    expect(screen.getByText(/years$/)).toBeInTheDocument();
  });

  it('edits only the changed cascading level', () => {
    const onChange = vi.fn();
    render(<OfflineFilterCard filter={cascading} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2014-01-01' } });
    const [updated] = onChange.mock.calls[0];
    expect(updated.levels[0]).toBe(cascading.levels[0]);
    expect(updated.levels[1].filter).toEqual({ from: '2014-01-01' });
  });
});
