import { ScriptStats } from '../services/stats';
import { Dialog } from './Dialog';

interface StatsDialogProps {
  stats: ScriptStats;
  pages: number;
  notes: Record<string, string>;
  onNote: (name: string, text: string) => void;
  onClose: () => void;
}

const count = (n: number, one: string) =>
  `${n.toLocaleString()} ${n === 1 ? one : `${one}s`}`;

export function StatsDialog({ stats, pages, notes, onNote, onClose }: StatsDialogProps) {
  const spoken = stats.characters.reduce((n, c) => n + c.words, 0);
  const figures: [string, number][] = [
    [pages === 1 ? 'page' : 'pages', pages],
    [stats.scenes.length === 1 ? 'scene' : 'scenes', stats.scenes.length],
    [
      stats.characters.length === 1 ? 'speaking part' : 'speaking parts',
      stats.characters.length,
    ],
    [stats.words === 1 ? 'word' : 'words', stats.words],
  ];

  return (
    <Dialog title="Breakdown" onClose={onClose} wide>
      <dl className="figures">
        {figures.map(([label, n]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{n.toLocaleString()}</dd>
          </div>
        ))}
      </dl>
      <p className="muted">
        At the usual rule of a page a minute, that is about {count(pages, 'minute')} on
        screen.
      </p>

      <h3>Characters</h3>
      {stats.characters.length === 0 ? (
        <p className="muted">Nobody has spoken yet.</p>
      ) : (
        <ul className="people">
          {stats.characters.map((c) => (
            <li key={c.name}>
              <div className="person">
                <strong>{c.name}</strong>
                <span>
                  {count(c.speeches, 'speech').replace('speechs', 'speeches')},{' '}
                  {count(c.words, 'word')}
                </span>
              </div>
              <div className="share" aria-hidden="true">
                <i style={{ width: `${spoken ? (100 * c.words) / spoken : 0}%` }} />
              </div>
              <textarea
                rows={1}
                aria-label={`Notes on ${c.name}`}
                placeholder="Notes: age, voice, what they want…"
                value={notes[c.name] ?? ''}
                onChange={(e) => onNote(c.name, e.target.value)}
              />
            </li>
          ))}
        </ul>
      )}

      {stats.locations.length > 0 && (
        <>
          <h3>Locations</h3>
          <ul className="chips">
            {stats.locations.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </>
      )}
    </Dialog>
  );
}
