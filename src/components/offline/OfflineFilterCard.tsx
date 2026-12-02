import { FilterBodyEditor } from '@/components/offline/FilterBodyEditor';
import { getReportFilterTitle, type ReportFilter, type ReportFilterJaql } from '@/lib/report-jaql';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';

interface OfflineFilterCardProps {
  filter: ReportFilter;
  onChange: (filter: ReportFilter) => void;
}

function Flag({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label htmlFor={id} className="flex items-center gap-2 text-sm">
      <input
        id={id}
        type="checkbox"
        className="size-4 accent-primary"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  );
}

function JaqlMeta({ jaql }: { jaql: ReportFilterJaql }) {
  return (
    <p className="text-xs text-muted-foreground">
      <code>{jaql.dim}</code> · {jaql.datatype}
      {typeof jaql.level === 'string' ? ` · ${jaql.level}` : ''}
    </p>
  );
}

/** One filter in the offline editor: its flags and its filter body. */
export function OfflineFilterCard({ filter, onChange }: OfflineFilterCardProps) {
  const id = filter.instanceid;

  return (
    <Card size="sm" className="shrink-0">
      <CardHeader>
        <CardTitle>
          {getReportFilterTitle(filter)}
          {filter.isCascading && (
            <span className="ml-2 text-xs font-normal text-muted-foreground">Cascading</span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-4">
          {!filter.isCascading && (
            <Flag
              id={`${id}-primary`}
              label="Primary"
              checked={filter.jaql.isPrimary === true}
              onChange={(checked) => {
                const { isPrimary: _old, ...jaql } = filter.jaql;
                onChange({ ...filter, jaql: checked ? { ...jaql, isPrimary: true } : jaql });
              }}
            />
          )}
          <Flag
            id={`${id}-disabled`}
            label="Disabled"
            checked={filter.disabled}
            onChange={(disabled) => onChange({ ...filter, disabled })}
          />
        </div>

        {filter.isCascading ? (
          filter.levels.map((level, index) => (
            <div key={level.instanceid ?? index} className="flex flex-col gap-2 border-t pt-3">
              <p className="text-sm font-medium">
                Level {index + 1}: {level.title}
              </p>
              <JaqlMeta jaql={level} />
              <FilterBodyEditor
                body={level.filter}
                datatype={level.datatype}
                idPrefix={`${id}-level-${index}`}
                onChange={(body) =>
                  onChange({
                    ...filter,
                    levels: filter.levels.map((l, i) => (i === index ? { ...l, filter: body } : l)),
                  })
                }
              />
            </div>
          ))
        ) : (
          <>
            <JaqlMeta jaql={filter.jaql} />
            <FilterBodyEditor
              body={filter.jaql.filter}
              datatype={filter.jaql.datatype}
              idPrefix={id}
              onChange={(body) => onChange({ ...filter, jaql: { ...filter.jaql, filter: body } })}
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}
