import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { useAppStore } from '@/store/app-store';
import { OfflineEditor } from './OfflineEditor';

const pasted = [
  {
    jaql: {
      table: 'Country',
      column: 'Country',
      dim: '[Country.Country]',
      datatype: 'text',
      title: 'Country',
      collapsed: true,
      filter: { explicit: true, multiSelection: true, members: ['Brazil'] },
    },
    instanceid: 'G1',
    isCascading: false,
    disabled: false,
  },
  {
    jaql: {
      dim: '[Commerce.Date (Calendar)]',
      datatype: 'datetime',
      level: 'days',
      title: 'Days',
      filter: { from: '2013-01-01', to: '2013-12-31' },
    },
    instanceid: 'G2',
    isCascading: false,
    disabled: false,
  },
];

const initialState = useAppStore.getState();

function readJaql() {
  return JSON.parse((screen.getByLabelText('Filters JAQL') as HTMLTextAreaElement).value ?? '');
}

/** Types the JSON and waits for the typing pause to load it. */
async function paste(text: string) {
  const user = userEvent.setup();
  render(<OfflineEditor />);
  fireEvent.change(screen.getByLabelText('Filters JSON'), { target: { value: text } });
  await screen.findByRole('heading', { name: 'Offline editor' });
  return user;
}

beforeEach(() => {
  useAppStore.setState(initialState, true);
  useAppStore.getState().goOffline();
});

describe('OfflineEditor', () => {
  it('shows why typed JSON is rejected, once typing pauses', async () => {
    render(<OfflineEditor />);
    fireEvent.change(screen.getByLabelText('Filters JSON'), { target: { value: '{ nope' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(await screen.findByRole('alert')).toHaveTextContent("This isn't valid JSON.");
  });

  it('loads a paste right away, with no button', () => {
    render(<OfflineEditor />);
    fireEvent.paste(screen.getByLabelText('Filters JSON'), {
      clipboardData: { getData: () => JSON.stringify(pasted) },
    });
    expect(screen.getByRole('heading', { name: 'Offline editor' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load filters' })).not.toBeInTheDocument();
  });

  it('loads pasted filters and keeps fields it has no editor for', async () => {
    await paste(JSON.stringify(pasted));
    expect(screen.getByRole('heading', { name: 'Offline editor' })).toBeInTheDocument();
    expect(readJaql()).toEqual(pasted);
  });

  it('shows the filters next to the JAQL, with no preview column', async () => {
    await paste(JSON.stringify(pasted));
    expect(screen.getByText('Filters')).toBeVisible();
    expect(screen.getByLabelText('Filters JAQL')).toBeVisible();
    expect(screen.queryByText('Preview')).not.toBeInTheDocument();
  });

  it('edits members, flags and ranges into the JAQL', async () => {
    const user = await paste(JSON.stringify(pasted));

    await user.click(screen.getByRole('button', { name: 'Add member' }));
    await user.type(screen.getByRole('textbox', { name: 'Member 2' }), 'Chile');
    await user.click(screen.getAllByRole('checkbox', { name: 'Primary' })[0]);
    await user.click(screen.getAllByRole('checkbox', { name: 'Disabled' })[1]);
    await user.clear(screen.getByLabelText('To'));
    await user.type(screen.getByLabelText('To'), '2014-06-30');

    const [country, days] = readJaql();
    expect(country.jaql.filter.members).toEqual(['Brazil', 'Chile']);
    expect(country.jaql.isPrimary).toBe(true);
    expect(country.jaql.collapsed).toBe(true);
    expect(days.disabled).toBe(true);
    expect(days.jaql.filter).toEqual({ from: '2013-01-01', to: '2014-06-30' });
  });

  it('switches a members filter to exclude', async () => {
    const user = await paste(JSON.stringify(pasted));
    await user.click(screen.getByRole('radio', { name: 'Exclude' }));
    expect(readJaql()[0].jaql.filter).toEqual({
      explicit: false,
      multiSelection: true,
      exclude: { members: ['Brazil'] },
    });
  });

  it('goes back to connecting', async () => {
    const user = await paste(JSON.stringify(pasted));
    await user.click(screen.getByRole('button', { name: 'Connect to Sisense' }));
    expect(useAppStore.getState().mode).toBe('online');
  });
});
