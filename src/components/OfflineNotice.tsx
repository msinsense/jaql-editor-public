import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { useAppStore } from '@/store/app-store';

/** The way into offline mode, below the connection form: online is the default. */
export function OfflineNotice() {
  const goOffline = useAppStore((s) => s.goOffline);

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle className="text-sm">No Sisense access?</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">
          Paste filter JSON and edit it without signing in. Member lists and the dashboard preview
          need a connection.
        </p>
        <Button type="button" variant="outline" onClick={goOffline}>
          Work offline
        </Button>
      </CardContent>
    </Card>
  );
}
