import { ConnectionForm } from '@/components/ConnectionForm';
import { DashboardPicker } from '@/components/DashboardPicker';
import { FiltersWorkspace } from '@/components/FiltersWorkspace';
import { OfflineNotice } from '@/components/OfflineNotice';
import { OfflineEditor } from '@/components/offline/OfflineEditor';
import { PasteJaqlCard } from '@/components/PasteJaqlCard';
import { SisenseConnection } from '@/components/SisenseConnection';
import { getPrimaryInstanceIds } from '@/lib/report-jaql';
import { fromReportJaqlDocument } from '@/lib/to-report-jaql';
import { CorsNotice } from '@/shared/bootstrap';
import { Button } from '@/shared/ui/button';
import { useAppStore } from '@/store/app-store';

function ConnectedStep() {
  const step = useAppStore((s) => s.step);
  const disconnect = useAppStore((s) => s.disconnect);
  const changeDashboard = useAppStore((s) => s.changeDashboard);
  const loadPastedFilters = useAppStore((s) => s.loadPastedFilters);

  if (step === 'filters') return <FiltersWorkspace />;
  if (step === 'paste') {
    return (
      <PasteJaqlCard
        description="Paste dashboard filter JSON to edit it with Compose SDK's filters panel."
        onLoad={(document) =>
          loadPastedFilters(fromReportJaqlDocument(document), getPrimaryInstanceIds(document))
        }
        onCancel={changeDashboard}
        cancelLabel="Pick a dashboard instead"
      />
    );
  }
  return (
    <>
      <DashboardPicker />
      <Button type="button" variant="ghost" size="sm" onClick={disconnect}>
        Disconnect
      </Button>
    </>
  );
}

function App() {
  const mode = useAppStore((s) => s.mode);
  const connection = useAppStore((s) => s.connection);

  let content: React.ReactNode;
  if (mode === 'offline') {
    content = <OfflineEditor />;
  } else if (connection) {
    content = (
      <SisenseConnection connection={connection}>
        <ConnectedStep />
      </SisenseConnection>
    );
  } else {
    content = (
      <>
        <div className="flex max-w-sm flex-col items-center gap-1 text-center">
          <h1 className="text-xl font-semibold">JAQL Render</h1>
          <p className="text-sm text-muted-foreground">
            Load a Sisense dashboard's filters, edit them with Compose SDK, and get the JAQL the
            Report Manager uses.
          </p>
        </div>
        <ConnectionForm />
        <CorsNotice />
        <OfflineNotice />
      </>
    );
  }

  return (
    <main className="relative flex min-h-svh flex-col items-center justify-center gap-4 p-4 pb-10">
      {content}
      <p className="absolute inset-x-4 bottom-2 text-left text-xs text-muted-foreground/50">
        This is an experimental application. It may have issues, and it isn't actively maintained.
      </p>
    </main>
  );
}

export default App;
