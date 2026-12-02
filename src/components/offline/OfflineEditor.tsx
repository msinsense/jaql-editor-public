import { JaqlPanel } from '@/components/JaqlPanel';
import { OfflineFilterCard } from '@/components/offline/OfflineFilterCard';
import { PasteJaqlCard } from '@/components/PasteJaqlCard';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { useAppStore } from '@/store/app-store';

/**
 * Edits pasted filter JSON without signing in to Sisense. No Compose SDK
 * here: CSDK's filter tiles need a connection (for member lists), so this
 * edits the JSON's own fields and leaves everything else as pasted.
 */
export function OfflineEditor() {
  const document = useAppStore((s) => s.offlineDocument);
  const setDocument = useAppStore((s) => s.setOfflineDocument);
  const goOnline = useAppStore((s) => s.goOnline);

  if (!document) {
    return (
      <PasteJaqlCard
        description="Paste dashboard filter JSON to edit it without signing in. Connect to Sisense for member lists and the dashboard preview."
        onLoad={setDocument}
        onCancel={goOnline}
        cancelLabel="Connect to Sisense instead"
      />
    );
  }

  return (
    // On desktop, fills the window height (minus main's padding) so both panels can grow.
    <div className="flex w-full flex-col gap-4 md:h-[calc(100svh-3.5rem)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold">Offline editor</h1>
          <p className="text-sm text-muted-foreground">Pasted filters, edited without Sisense</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setDocument(null)}>
            Paste other JAQL
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={goOnline}>
            Connect to Sisense
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-4 md:min-h-0 md:flex-1 md:flex-row">
        <Card className="md:min-h-0 md:w-[28rem] md:shrink-0">
          <CardHeader>
            <CardTitle>Filters</CardTitle>
            <CardDescription>
              {document.filterRelations?.length
                ? 'AND/OR relations are kept as pasted.'
                : 'Edit values and flags.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto">
            {document.filters.map((filter, index) => (
              <OfflineFilterCard
                key={filter.instanceid}
                filter={filter}
                onChange={(updated) =>
                  setDocument({
                    ...document,
                    filters: document.filters.map((f, i) => (i === index ? updated : f)),
                  })
                }
              />
            ))}
          </CardContent>
        </Card>

        <Card className="md:min-h-0 md:min-w-0 md:flex-1">
          <CardHeader>
            <CardTitle>JAQL</CardTitle>
          </CardHeader>
          <CardContent className="flex min-h-0 flex-1 flex-col">
            <JaqlPanel document={document} fileTitle="offline" onEdit={setDocument} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
