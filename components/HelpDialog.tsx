import { Dialog } from './Dialog';

const mac = /Mac|iPhone|iPad/.test(navigator.userAgent);
const CMD = mac ? '⌘' : 'Ctrl+';

const FORMAT: [string, string, string][] = [
  [
    'Scene heading',
    'INT. KITCHEN - MORNING',
    'Inside or outside, where, and what time of day.',
  ],
  ['Action', 'Maya drops the letter.', 'What we see and hear, in the present tense.'],
  ['Character', 'MAYA', 'Whoever speaks next, in capitals.'],
  ['Parenthetical', '(whispering)', 'A short note on how the line is said. Use few.'],
  ['Dialogue', 'You read it.', 'What they say out loud.'],
  ['Transition', 'CUT TO:', 'Only when the way we move to the next scene matters.'],
  ['Shot', 'INSERT - THE LETTER', 'Only when the camera has to point at something.'],
];

const KEYS: [string, string][] = [
  ['Return', 'Next line, as whatever usually follows'],
  ['Return twice', 'Back to action'],
  ['Tab', 'On an empty line, change what it is; otherwise accept the grey suggestion'],
  [`${CMD}Z`, 'Undo'],
  [mac ? '⇧⌘Z' : 'Ctrl+Y', 'Redo'],
  [`${CMD}F`, 'Find and replace'],
  [`${CMD}S`, 'Save now (it also saves as you type)'],
  [`${CMD}A twice`, 'Select the whole script'],
  ['Shift + click', 'Select from this line to that one'],
];

interface HelpDialogProps {
  onExample: () => void;
  onClose: () => void;
}

export function HelpDialog({ onExample, onClose }: HelpDialogProps) {
  return (
    <Dialog title="Guide" onClose={onClose} wide>
      <p>
        Type, and press Return at the end of each line. A line that starts with{' '}
        <kbd>INT.</kbd> or <kbd>EXT.</kbd> becomes a scene heading, a name in capitals
        becomes a character, and what comes after a character is dialogue. The bar at the
        bottom shows what the current line is and changes it.
      </p>
      <button className="btn" onClick={onExample}>
        Open an example script
      </button>

      <h3>The parts of a script</h3>
      <dl className="format">
        {FORMAT.map(([name, sample, about]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>
              <code>{sample}</code>
              {about}
            </dd>
          </div>
        ))}
      </dl>

      <h3>Keyboard</h3>
      <dl className="keys">
        {KEYS.map(([key, does]) => (
          <div key={key}>
            <dt>
              <kbd>{key}</kbd>
            </dt>
            <dd>{does}</dd>
          </div>
        ))}
      </dl>

      <h3>Where your scripts are</h3>
      <p>
        In this browser, on this device. There is no account and nothing is uploaded, so
        clearing the browser&rsquo;s data for this site removes them. Export has a backup
        of everything in one file; save one somewhere else now and then.
      </p>
      <p>
        On a phone, add nikkoWrite to your home screen from the browser&rsquo;s share or
        menu button. It then opens like any other app and works offline.
      </p>
    </Dialog>
  );
}
