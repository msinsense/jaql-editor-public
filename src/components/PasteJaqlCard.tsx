import { useEffect, useId, useState } from 'react';
import { parseReportJaql, type ReportJaqlDocument } from '@/lib/report-jaql';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { Label } from '@/shared/ui/label';
import { Textarea } from '@/shared/ui/textarea';

interface PasteJaqlCardProps {
  description: string;
  /** Called with the parsed JSON as soon as it's valid. May throw; the
   * message is shown. */
  onLoad: (document: ReportJaqlDocument) => void;
  onCancel?: () => void;
  cancelLabel?: string;
}

/** How long typing has to pause before the JSON is read, so half-typed
 * JSON doesn't flash errors. A paste is read right away. */
export const TYPING_PAUSE_MS = 400;

/**
 * A box to paste dashboard-filter JSON into. There's no load button: valid
 * JSON loads by itself, and anything wrong is explained in place.
 */
export function PasteJaqlCard({
  description,
  onLoad,
  onCancel,
  cancelLabel = 'Back',
}: PasteJaqlCardProps) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const id = useId();

  const read = (value: string) => {
    if (!value.trim()) {
      setError(null);
      return;
    }
    try {
      onLoad(parseReportJaql(value));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  // Typed text is read once typing pauses.
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-run only when the text changes
  useEffect(() => {
    const timer = setTimeout(() => read(text), TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [text]);

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <CardTitle>Paste JAQL</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <Label htmlFor={id}>Filters JSON</Label>
        <Textarea
          id={id}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onPaste={(event) => {
            // Read a paste right away, as long as it replaces the whole box.
            const target = event.currentTarget;
            const replacesAll = target.selectionStart === 0 && target.selectionEnd === text.length;
            if (replacesAll) read(event.clipboardData.getData('text'));
          }}
          placeholder='[{ "jaql": { ... }, "instanceid": "...", "isCascading": false }]'
          spellCheck={false}
          autoFocus
          className="h-72 resize-y font-mono text-xs"
        />
        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">
            Paste or type the JSON. It loads as soon as it's valid.
          </p>
        )}
        {onCancel && (
          <Button type="button" variant="outline" className="self-start" onClick={onCancel}>
            {cancelLabel}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
