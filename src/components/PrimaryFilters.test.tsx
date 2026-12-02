import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ReportFilter } from '@/lib/report-jaql';
import { useAppStore } from '@/store/app-store';
import { PrimaryFilters } from './PrimaryFilters';

const country: ReportFilter = {
  jaql: { dim: '[Country.Country]', datatype: 'text', title: 'Country', filter: {} },
  instanceid: 'G1',
  isCascading: false,
  disabled: false,
};

const untitled: ReportFilter = {
  jaql: { dim: '[Commerce.Gender]', datatype: 'text', title: '', filter: {} },
  instanceid: 'G2',
  isCascading: false,
  disabled: false,
};

const cascading: ReportFilter = {
  levels: [{ dim: '[Category.Category]', datatype: 'text', title: 'Category', filter: {} }],
  instanceid: 'G3',
  isCascading: true,
  disabled: false,
};

const initialState = useAppStore.getState();

beforeEach(() => {
  useAppStore.setState(initialState, true);
});

describe('PrimaryFilters', () => {
  it('renders nothing when there are only cascading filters', () => {
    const { container } = render(<PrimaryFilters reportFilters={[cascading]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('lists simple filters by title, falling back to the dim', () => {
    render(<PrimaryFilters reportFilters={[country, untitled, cascading]} />);
    expect(screen.getByRole('checkbox', { name: 'Country' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: '[Commerce.Gender]' })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Category' })).not.toBeInTheDocument();
  });

  it('reflects and toggles primaryGuids in the store', async () => {
    useAppStore.setState({ primaryGuids: ['G1'] });
    const user = userEvent.setup();
    render(<PrimaryFilters reportFilters={[country, untitled]} />);

    const countryBox = screen.getByRole('checkbox', { name: 'Country' });
    expect(countryBox).toBeChecked();
    expect(screen.getByRole('checkbox', { name: '[Commerce.Gender]' })).not.toBeChecked();

    await user.click(countryBox);
    expect(useAppStore.getState().primaryGuids).toEqual([]);
    await user.click(screen.getByRole('checkbox', { name: '[Commerce.Gender]' }));
    expect(useAppStore.getState().primaryGuids).toEqual(['G2']);
  });
});
