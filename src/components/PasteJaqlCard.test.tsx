import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PasteJaqlCard } from './PasteJaqlCard';

const filterJson = JSON.stringify([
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
]);

function box() {
  return screen.getByLabelText('Filters JSON');
}

describe('PasteJaqlCard', () => {
  it('loads typed JSON once typing pauses', async () => {
    const onLoad = vi.fn();
    render(<PasteJaqlCard description="Paste it" onLoad={onLoad} />);
    fireEvent.change(box(), { target: { value: filterJson } });
    expect(onLoad).not.toHaveBeenCalled();
    await waitFor(() => expect(onLoad).toHaveBeenCalledTimes(1));
    expect(onLoad.mock.calls[0][0].filters[0]).toMatchObject({
      instanceid: 'G1',
      jaql: { title: 'Country' },
    });
  });

  it('loads a paste that replaces the whole box right away', () => {
    const onLoad = vi.fn();
    render(<PasteJaqlCard description="Paste it" onLoad={onLoad} />);
    fireEvent.paste(box(), { clipboardData: { getData: () => filterJson } });
    expect(onLoad).toHaveBeenCalledTimes(1);
  });

  it('explains invalid JSON in place', async () => {
    const onLoad = vi.fn();
    render(<PasteJaqlCard description="Paste it" onLoad={onLoad} />);
    fireEvent.change(box(), { target: { value: '{ nope' } });
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(onLoad).not.toHaveBeenCalled();
  });

  it('shows the message when onLoad throws', async () => {
    const onLoad = vi.fn(() => {
      throw new Error('CSDK could not read it');
    });
    render(<PasteJaqlCard description="Paste it" onLoad={onLoad} />);
    fireEvent.change(box(), { target: { value: filterJson } });
    expect(await screen.findByRole('alert')).toHaveTextContent('CSDK could not read it');
  });

  it('clears the error when the box is emptied', async () => {
    render(<PasteJaqlCard description="Paste it" onLoad={vi.fn()} />);
    fireEvent.change(box(), { target: { value: '{ nope' } });
    await screen.findByRole('alert');
    fireEvent.change(box(), { target: { value: '   ' } });
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  it('shows a cancel button only when onCancel is given', async () => {
    const onCancel = vi.fn();
    const { rerender } = render(<PasteJaqlCard description="d" onLoad={vi.fn()} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();

    rerender(
      <PasteJaqlCard description="d" onLoad={vi.fn()} onCancel={onCancel} cancelLabel="Go back" />,
    );
    await userEvent.setup().click(screen.getByRole('button', { name: 'Go back' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
