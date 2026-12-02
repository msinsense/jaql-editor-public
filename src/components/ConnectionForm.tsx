import { ConnectionForm as SharedConnectionForm } from '@/shared/bootstrap';
import { useAppStore } from '@/store/app-store';

/** The shared connection form, wired to this app's store. */
export function ConnectionForm() {
  const connect = useAppStore((s) => s.connect);
  const prefill = useAppStore((s) => s.connectionPrefill);
  return <SharedConnectionForm prefill={prefill} onConnect={connect} />;
}
