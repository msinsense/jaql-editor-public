import { Check, Copy, Download, Undo2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { TYPING_PAUSE_MS } from '@/components/PasteJaqlCard';
import { parseReportJaql, type ReportJaqlDocument, serializeReportJaql } from '@/lib/report-jaql';
import { Button } from '@/shared/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/ui/card';
import { Textarea } from '@/shared/ui/textarea';

interface JaqlPanelProps {
  document: ReportJaqlDocument;
  /** Used to name the downloaded file. */
  fileTitle: string;
  /** Applies hand-edited JSON. May throw; the message is shown. Without it
   * the JSON is read-only. */
  onEdit?: (document: ReportJaqlDocument) => void;
}

const COPIED_FEEDBACK_MS = 2000;

/** A file-name-safe version of the dashboard title. */
export function toFileName(dashboardTitle: string, date = new Date()): string {
  const slug = dashboardTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `jaql-filters-${slug || 'dashboard'}-${date.toISOString().slice(0, 10)}.json`;
}

/**
 * The dashboard-filter JSON for the current filters, in the shape Sisense
 * dashboards and the Report Manager store, with copy and download.
 *
 * With `onEdit`, the JSON can be edited by hand: once typing pauses and the
 * text is valid it's applied, so the rest of the app follows it. While the
 * text is being edited (or is invalid) it stays as typed; once it's applied
 * and the field loses focus, it's shown in its regular form again.
 */
export function JaqlPanel({ document, fileTitle, onEdit }: JaqlPanelProps) {
  const json = serializeReportJaql(document);
  /** The hand-edited text, or null to show the current filters. */
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const focused = useRef(false);
  const text = draft ?? json;

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const apply = (value: string): boolean => {
    try {
      onEdit?.(parseReportJaql(value));
      setError(null);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      return false;
    }
  };

  // Edits are applied once typing pauses.
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-run only when the draft changes
  useEffect(() => {
    if (draft === null) return;
    const timer = setTimeout(() => {
      // Applied and no longer being edited: show the regular form again.
      if (apply(draft) && !focused.current) setDraft(null);
    }, TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [draft]);

  const discard = () => {
    setDraft(null);
    setError(null);
  };

  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const link = window.document.createElement('a');
    link.href = url;
    link.download = toFileName(fileTitle);
    link.click();
    URL.revokeObjectURL(url);
  };

  const count = document.filters.length;
  const hasRelations = !!document.filterRelations?.length;

  return (
    <Card className="h-full min-h-0">
      <CardHeader>
        <CardTitle>JAQL</CardTitle>
        <CardDescription className="col-span-2">
          {count} filter{count === 1 ? '' : 's'}
          {hasRelations ? ' with AND/OR relations' : ''}, in dashboard (Report Manager) format.
          {onEdit ? ' Edit it here or in the filters.' : ' Updates as you edit.'}
        </CardDescription>
        <CardAction className="row-span-1 flex gap-1">
          <Button type="button" variant="outline" size="sm" onClick={copy}>
            {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            {copied ? 'Copied' : 'Copy'}
          </Button>
          <Button type="button" size="sm" onClick={download}>
            <Download aria-hidden="true" />
            Download JSON
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col gap-3">
        <Textarea
          aria-label="Filters JAQL"
          value={text}
          readOnly={!onEdit}
          spellCheck={false}
          className="min-h-64 flex-1 resize-none bg-muted p-3 font-mono text-xs leading-relaxed"
          onChange={(event) => setDraft(event.target.value)}
          onFocus={() => {
            focused.current = true;
          }}
          onBlur={() => {
            focused.current = false;
            if (draft !== null && apply(draft)) setDraft(null);
          }}
        />
        {error && (
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm text-destructive" role="alert">
              Not applied: {error}
            </p>
            <Button type="button" variant="ghost" size="sm" onClick={discard}>
              <Undo2 aria-hidden="true" />
              Discard edits
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
