import { useState } from 'react';
import { FilePlus, FileUp, RotateCcw, Trash2, X } from 'lucide-react';
import { SavedScript } from '../types';
import { SceneStat } from '../services/stats';
import { Theme } from '../services/theme';
import { TRASH_DAYS } from '../services/library';

interface SidebarProps {
  scripts: SavedScript[];
  currentId: string;
  scenes: SceneStat[];
  currentScene: string | null;
  tab: 'scripts' | 'scenes';
  onTab: (tab: 'scripts' | 'scenes') => void;
  onClose: () => void;
  onOpen: (id: string) => void;
  onNew: () => void;
  onImport: () => void;
  onTrash: (id: string) => void;
  onRestore: (id: string) => void;
  onPurge: (ids: string[]) => void;
  onJump: (blockId: string) => void;
  theme: Theme;
  onTheme: (theme: Theme) => void;
}

const THEMES: [Theme, string][] = [
  ['system', 'Auto'],
  ['light', 'Light'],
  ['dark', 'Dark'],
];

function edited(at: number): string {
  const days = Math.floor(
    (new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 86_400_000
  );
  const date = new Date(at);
  if (days <= 0)
    return `Today, ${date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`;
  if (days === 1) return 'Yesterday';
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

export function Sidebar(props: SidebarProps) {
  const [confirming, setConfirming] = useState(false);
  const live = props.scripts
    .filter((s) => !s.deletedAt)
    .sort((a, b) => b.lastModified - a.lastModified);
  const deleted = props.scripts
    .filter((s) => s.deletedAt)
    .sort((a, b) => b.deletedAt! - a.deletedAt!);

  return (
    <aside className="sidebar" aria-label="Scripts and scenes">
      <div className="sidebar-head">
        <div className="segmented" role="group" aria-label="Show">
          <button
            aria-pressed={props.tab === 'scripts'}
            onClick={() => props.onTab('scripts')}
          >
            Scripts
          </button>
          <button
            aria-pressed={props.tab === 'scenes'}
            onClick={() => props.onTab('scenes')}
          >
            Scenes
          </button>
        </div>
        <button
          className="icon-btn sidebar-close"
          onClick={props.onClose}
          aria-label="Close sidebar"
        >
          <X size={20} />
        </button>
      </div>

      {props.tab === 'scripts' ? (
        <div className="sidebar-body">
          <div className="sidebar-actions">
            <button className="btn" onClick={props.onNew}>
              <FilePlus size={16} /> New
            </button>
            <button className="btn" onClick={props.onImport}>
              <FileUp size={16} /> Import
            </button>
          </div>
          <ul className="rows">
            {live.map((s) => (
              <li key={s.id} className={s.id === props.currentId ? 'row current' : 'row'}>
                <button
                  className="row-main"
                  aria-current={s.id === props.currentId ? 'true' : undefined}
                  onClick={() => props.onOpen(s.id)}
                >
                  <strong>{s.info.title}</strong>
                  <span>{edited(s.lastModified)}</span>
                </button>
                <button
                  className="icon-btn"
                  onClick={() => props.onTrash(s.id)}
                  aria-label={`Delete ${s.info.title}`}
                  title="Delete"
                >
                  <Trash2 size={17} />
                </button>
              </li>
            ))}
          </ul>
          {deleted.length > 0 && (
            <details className="deleted">
              <summary>Recently deleted ({deleted.length})</summary>
              <p className="muted">Kept for {TRASH_DAYS} days.</p>
              <ul className="rows">
                {deleted.map((s) => (
                  <li key={s.id} className="row">
                    <div className="row-main">
                      <strong>{s.info.title}</strong>
                      <span>Deleted {edited(s.deletedAt!).toLowerCase()}</span>
                    </div>
                    <button
                      className="icon-btn"
                      onClick={() => props.onRestore(s.id)}
                      aria-label={`Put back ${s.info.title}`}
                      title="Put back"
                    >
                      <RotateCcw size={17} />
                    </button>
                  </li>
                ))}
              </ul>
              {confirming ? (
                <div className="confirm">
                  <p>Delete these for good? This cannot be undone.</p>
                  <button
                    className="btn danger"
                    onClick={() => {
                      props.onPurge(deleted.map((s) => s.id));
                      setConfirming(false);
                    }}
                  >
                    Delete for good
                  </button>
                  <button className="btn" onClick={() => setConfirming(false)}>
                    Keep
                  </button>
                </div>
              ) : (
                <button className="btn" onClick={() => setConfirming(true)}>
                  Empty…
                </button>
              )}
            </details>
          )}
        </div>
      ) : (
        <div className="sidebar-body">
          {props.scenes.length === 0 ? (
            <p className="muted pad">
              Scenes are listed here as you write them. Start a line with INT. or EXT. to
              begin one.
            </p>
          ) : (
            <ol className="rows">
              {props.scenes.map((scene) => (
                <li
                  key={scene.id}
                  className={scene.id === props.currentScene ? 'row current' : 'row'}
                >
                  <button
                    className="row-main scene"
                    aria-current={scene.id === props.currentScene ? 'true' : undefined}
                    onClick={() => props.onJump(scene.id)}
                  >
                    <strong>
                      <i>{scene.number}</i> {scene.heading}
                    </strong>
                    {scene.preview && <span>{scene.preview}</span>}
                  </button>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
      <div className="sidebar-foot">
        <div className="segmented" role="group" aria-label="Appearance">
          {THEMES.map(([value, label]) => (
            <button
              key={value}
              aria-pressed={props.theme === value}
              onClick={() => props.onTheme(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
