import { Component, type ReactNode } from 'react';
import { getErrorMessage } from '@/shared/bootstrap';

interface CrashGuardProps {
  /** What crashed, for the message, e.g. "filters panel". */
  name: string;
  /** When this changes, the guard tries rendering its children again. */
  resetKey: unknown;
  children: ReactNode;
}

interface CrashGuardState {
  error: unknown;
  failedKey: unknown;
}

/**
 * Keeps a Compose SDK component that crashed (e.g. on hand-edited JAQL it
 * can't handle) from taking the whole page down. Shows the error in its
 * place, and tries again when `resetKey` changes — such as after the JAQL
 * is fixed.
 */
export class CrashGuard extends Component<CrashGuardProps, CrashGuardState> {
  state: CrashGuardState = { error: null, failedKey: undefined };

  static getDerivedStateFromError(error: unknown): Partial<CrashGuardState> {
    return { error };
  }

  static getDerivedStateFromProps(
    props: CrashGuardProps,
    state: CrashGuardState,
  ): Partial<CrashGuardState> | null {
    // Remember which input failed; a new input gets a fresh try.
    if (state.error === null) return { failedKey: props.resetKey };
    if (props.resetKey !== state.failedKey) return { error: null, failedKey: props.resetKey };
    return null;
  }

  render() {
    if (this.state.error !== null) {
      return (
        <div className="flex flex-col gap-1 bg-destructive/10 p-3 text-sm" role="alert">
          <p className="font-medium text-destructive">
            The {this.props.name} can't show these filters.
          </p>
          <p className="text-muted-foreground">
            {getErrorMessage(this.state.error, 'Unknown error')}. Fix the JAQL to try again.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}
