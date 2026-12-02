import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  type FilterBody,
  getFilterBodyKind,
  getMembers,
  getMembersMode,
  getMultiSelection,
  type MembersMode,
  setMembers,
  setMembersMode,
  setMultiSelection,
  setRangeBound,
} from '@/lib/filter-body';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Textarea } from '@/shared/ui/textarea';

interface FilterBodyEditorProps {
  body: FilterBody;
  datatype: string;
  /** Unique per filter (or level), for input ids. */
  idPrefix: string;
  onChange: (body: FilterBody) => void;
}

const MODES: { value: MembersMode; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'include', label: 'Include' },
  { value: 'exclude', label: 'Exclude' },
];

/** Fields for a filter's `filter` JAQL: members, a from/to range, or raw JSON. */
export function FilterBodyEditor({ body, datatype, idPrefix, onChange }: FilterBodyEditorProps) {
  const kind = getFilterBodyKind(body);
  if (kind === 'range') {
    return <RangeEditor body={body} idPrefix={idPrefix} onChange={onChange} />;
  }
  if (kind === 'other') {
    return <JsonBodyEditor body={body} idPrefix={idPrefix} onChange={onChange} />;
  }
  return <MembersEditor body={body} datatype={datatype} idPrefix={idPrefix} onChange={onChange} />;
}

function MembersEditor({ body, datatype, idPrefix, onChange }: FilterBodyEditorProps) {
  const mode = getMembersMode(body);
  const members = getMembers(body);
  const multiSelection = getMultiSelection(body);
  const isDate = datatype === 'datetime' || datatype === 'date';
  const canAdd = multiSelection || members.length === 0;

  const updateMember = (index: number, value: string) =>
    onChange(
      setMembers(
        body,
        members.map((m, i) => (i === index ? value : m)),
      ),
    );

  return (
    <div className="flex flex-col gap-3">
      <fieldset className="flex flex-wrap gap-4">
        <legend className="sr-only">Selection</legend>
        {MODES.map((m) => (
          <label key={m.value} className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name={`${idPrefix}-mode`}
              className="size-4 accent-primary"
              checked={mode === m.value}
              onChange={() => onChange(setMembersMode(body, m.value))}
            />
            {m.label}
          </label>
        ))}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={multiSelection}
            onChange={(event) => onChange(setMultiSelection(body, event.target.checked))}
          />
          Multi-selection
        </label>
      </fieldset>

      {mode !== 'all' && (
        <div className="flex flex-col gap-2">
          {members.map((member, index) => (
            // Members can repeat while being typed, so the index is the stable key here.
            // biome-ignore lint/suspicious/noArrayIndexKey: see above
            <div key={index} className="flex gap-2">
              <Input
                aria-label={`Member ${index + 1}`}
                value={member}
                placeholder={isDate ? '2026-01-01T00:00:00' : 'Member value'}
                onChange={(event) => updateMember(index, event.target.value)}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove member ${index + 1}`}
                onClick={() =>
                  onChange(
                    setMembers(
                      body,
                      members.filter((_, i) => i !== index),
                    ),
                  )
                }
              >
                <X aria-hidden="true" />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!canAdd}
            onClick={() => onChange(setMembers(body, [...members, '']))}
          >
            Add member
          </Button>
        </div>
      )}
    </div>
  );
}

function RangeEditor({ body, idPrefix, onChange }: Omit<FilterBodyEditorProps, 'datatype'>) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {(['from', 'to'] as const).map((bound) => (
        <div key={bound} className="flex flex-col gap-1">
          <Label htmlFor={`${idPrefix}-${bound}`}>{bound === 'from' ? 'From' : 'To'}</Label>
          <Input
            id={`${idPrefix}-${bound}`}
            value={body[bound] === undefined ? '' : String(body[bound])}
            onChange={(event) => onChange(setRangeBound(body, bound, event.target.value))}
          />
        </div>
      ))}
    </div>
  );
}

/** For filter types without fields here (rankings, conditions, …). Applied
 * when the JSON is valid and the field loses focus. */
function JsonBodyEditor({ body, idPrefix, onChange }: Omit<FilterBodyEditorProps, 'datatype'>) {
  const serialized = JSON.stringify(body, null, 2);
  const [text, setText] = useState(serialized);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setText(serialized), [serialized]);

  const apply = () => {
    try {
      const parsed: unknown = JSON.parse(text);
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        throw new Error('The filter must be a JSON object.');
      }
      setError(null);
      onChange(parsed as FilterBody);
    } catch (err) {
      setError(err instanceof SyntaxError ? "This isn't valid JSON." : String(err));
    }
  };

  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={`${idPrefix}-json`}>Filter JSON</Label>
      <p className="text-xs text-muted-foreground">
        This filter type has no fields here. Edit its JSON directly.
      </p>
      <Textarea
        id={`${idPrefix}-json`}
        value={text}
        spellCheck={false}
        className="min-h-28 font-mono text-xs"
        onChange={(event) => setText(event.target.value)}
        onBlur={apply}
      />
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
