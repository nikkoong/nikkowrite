import { Component, ReactNode, useCallback, useEffect, useState } from 'react';
import { Workspace } from './components/Workspace';
import { StoredLibrary, loadLibrary, requestPersistence } from './services/storage';

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; library: StoredLibrary }
  | { status: 'failed'; message: string };

export default function App() {
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  const load = useCallback(() => {
    loadLibrary().then(
      (library) => setState({ status: 'ready', library }),
      (e: unknown) =>
        setState({
          status: 'failed',
          message: e instanceof Error ? e.message : String(e),
        })
    );
  }, []);

  useEffect(() => {
    load();
    void requestPersistence();
  }, [load]);

  if (state.status === 'loading') return <p className="boot">Opening your scripts…</p>;

  if (state.status === 'failed') {
    return (
      <main className="boot">
        <h1>Your scripts could not be opened</h1>
        <p>
          The browser would not let nikkoWrite read its storage, so nothing has been
          changed. This happens in some private windows, or when the disk is full.
        </p>
        <p className="muted">{state.message}</p>
        <button
          className="btn primary"
          onClick={() => {
            setState({ status: 'loading' });
            load();
          }}
        >
          Try again
        </button>
      </main>
    );
  }

  return (
    <CrashGuard>
      <Workspace stored={state.library} />
    </CrashGuard>
  );
}

/** If the editor breaks, say so. Everything up to the last save is on disk. */
class CrashGuard extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="boot">
        <h1>Something went wrong</h1>
        <p>
          Your scripts are saved as of a moment ago. Reloading should bring them back.
        </p>
        <p className="muted">{this.state.error.message}</p>
        <button className="btn primary" onClick={() => window.location.reload()}>
          Reload
        </button>
      </main>
    );
  }
}
