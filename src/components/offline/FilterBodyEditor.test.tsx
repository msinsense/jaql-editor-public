import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { FilterBodyEditor } from './FilterBodyEditor';

const include = { explicit: true, multiSelection: true, members: ['Brazil', 'Chile'] };

function renderEditor(body: Record<string, unknown>, datatype = 'text') {
  const onChange = vi.fn();
  const utils = render(
    <FilterBodyEditor body={body} datatype={datatype} idPrefix="G1" onChange={onChange} />,
  );
  return { onChange, ...utils };
}

describe('FilterBodyEditor', () => {
  describe('members', () => {
    it('shows the mode, multi-selection and members', () => {
      renderEditor(include);
      expect(screen.getByRole('radio', { name: 'Include' })).toBeChecked();
      expect(screen.getByRole('checkbox', { name: 'Multi-selection' })).toBeChecked();
      expect(screen.getByLabelText('Member 1')).toHaveValue('Brazil');
      expect(screen.getByLabelText('Member 2')).toHaveValue('Chile');
    });

    it('hides the member list for "All"', () => {
      renderEditor({ explicit: false, multiSelection: true, all: true });
      expect(screen.getByRole('radio', { name: 'All' })).toBeChecked();
      expect(screen.queryByRole('button', { name: 'Add member' })).not.toBeInTheDocument();
    });

    it('switches to exclude, keeping the members', async () => {
      const { onChange } = renderEditor(include);
      await userEvent.setup().click(screen.getByRole('radio', { name: 'Exclude' }));
      expect(onChange).toHaveBeenCalledWith({
        explicit: false,
        multiSelection: true,
        exclude: { members: ['Brazil', 'Chile'] },
      });
    });

    it('edits, adds and removes members', async () => {
      const user = userEvent.setup();
      const { onChange } = renderEditor(include);

      fireEvent.change(screen.getByLabelText('Member 2'), { target: { value: 'Peru' } });
      expect(onChange).toHaveBeenLastCalledWith({ ...include, members: ['Brazil', 'Peru'] });

      await user.click(screen.getByRole('button', { name: 'Add member' }));
      expect(onChange).toHaveBeenLastCalledWith({ ...include, members: ['Brazil', 'Chile', ''] });

      await user.click(screen.getByRole('button', { name: 'Remove member 1' }));
      expect(onChange).toHaveBeenLastCalledWith({ ...include, members: ['Chile'] });
    });

    it('turning multi-selection off keeps only the first member', async () => {
      const { onChange } = renderEditor(include);
      await userEvent.setup().click(screen.getByRole('checkbox', { name: 'Multi-selection' }));
      expect(onChange).toHaveBeenCalledWith({
        explicit: true,
        multiSelection: false,
        members: ['Brazil'],
      });
    });

    it('allows only one member with single selection', () => {
      renderEditor({ explicit: true, multiSelection: false, members: ['Brazil'] });
      expect(screen.getByRole('button', { name: 'Add member' })).toBeDisabled();
    });

    it('uses a date placeholder for date fields', () => {
      renderEditor({ explicit: true, multiSelection: true, members: [''] }, 'datetime');
      expect(screen.getByLabelText('Member 1')).toHaveAttribute(
        'placeholder',
        '2026-01-01T00:00:00',
      );
    });
  });

  describe('range', () => {
    it('edits from/to, removing a bound when emptied', () => {
      const { onChange } = renderEditor({ from: '2013-01-01', to: '2013-12-31' });
      expect(screen.getByLabelText('From')).toHaveValue('2013-01-01');

      fireEvent.change(screen.getByLabelText('To'), { target: { value: '2014-06-30' } });
      expect(onChange).toHaveBeenLastCalledWith({ from: '2013-01-01', to: '2014-06-30' });

      fireEvent.change(screen.getByLabelText('From'), { target: { value: '' } });
      expect(onChange).toHaveBeenLastCalledWith({ to: '2013-12-31' });
    });
  });

  describe('other filter types', () => {
    const ranking = { top: 10, by: { agg: 'sum' } };

    it('applies valid JSON when the field loses focus', () => {
      const { onChange } = renderEditor(ranking);
      const field = screen.getByLabelText('Filter JSON');
      expect(JSON.parse((field as HTMLTextAreaElement).value)).toEqual(ranking);

      fireEvent.change(field, { target: { value: '{ "top": 5 }' } });
      expect(onChange).not.toHaveBeenCalled();
      fireEvent.blur(field);
      expect(onChange).toHaveBeenCalledWith({ top: 5 });
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('rejects invalid JSON and non-objects', () => {
      const { onChange } = renderEditor(ranking);
      const field = screen.getByLabelText('Filter JSON');

      fireEvent.change(field, { target: { value: '{ nope' } });
      fireEvent.blur(field);
      expect(screen.getByRole('alert')).toHaveTextContent("This isn't valid JSON.");

      fireEvent.change(field, { target: { value: '[1, 2]' } });
      fireEvent.blur(field);
      expect(screen.getByRole('alert')).toHaveTextContent('The filter must be a JSON object.');
      expect(onChange).not.toHaveBeenCalled();
    });

    it('shows the new body when it changes from outside', () => {
      const { rerender } = renderEditor(ranking);
      rerender(
        <FilterBodyEditor body={{ top: 3 }} datatype="text" idPrefix="G1" onChange={vi.fn()} />,
      );
      expect(
        JSON.parse((screen.getByLabelText('Filter JSON') as HTMLTextAreaElement).value),
      ).toEqual({ top: 3 });
    });
  });
});
