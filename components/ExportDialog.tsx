import { ReactNode, useState } from 'react';
import { Archive, Copy, FileCode, FileText, Printer, Type } from 'lucide-react';
import { SavedScript } from '../types';
import {
  buildBackup,
  buildFountain,
  buildPrintableHtml,
  deliverFile,
  fileNameFor,
  printHtml,
  scriptToPdf,
} from '../services/exporters';
import { buildFdx } from '../services/fdx';
import { Dialog } from './Dialog';

interface ExportDialogProps {
  script: SavedScript;
  scripts: SavedScript[];
  onDone: (message: string) => void;
  onClose: () => void;
}

export function ExportDialog({ script, scripts, onDone, onClose }: ExportDialogProps) {
  const [titlePage, setTitlePage] = useState(true);
  const [sceneNumbers, setSceneNumbers] = useState(false);
  const { info, blocks } = script;
  const options = { titlePage, sceneNumbers };

  const finish = (message: string) => {
    onClose();
    onDone(message);
  };
  const save = async (data: BlobPart, name: string, type: string) => {
    if (await deliverFile(data, name, type)) finish(`Exported ${name}`);
  };
  const print = () => printHtml(buildPrintableHtml(info, blocks, options));

  const choices: { icon: ReactNode; name: string; about: string; run: () => void }[] = [
    {
      icon: <FileText size={20} />,
      name: 'PDF',
      about: 'Industry layout, ready to send',
      run: () => {
        const pdf = scriptToPdf(info, blocks, options);
        if (pdf) void save(pdf, fileNameFor(info.title, 'pdf'), 'application/pdf');
        else {
          print();
          finish(
            'This script uses letters the PDF font lacks. Choose “Save as PDF” in the print window.'
          );
        }
      },
    },
    { icon: <Printer size={20} />, name: 'Print', about: 'US Letter', run: print },
    {
      icon: <Type size={20} />,
      name: 'Fountain',
      about: 'Plain text that other writing apps can open',
      run: () =>
        void save(
          buildFountain(info, blocks),
          fileNameFor(info.title, 'fountain'),
          'text/plain'
        ),
    },
    {
      icon: <FileCode size={20} />,
      name: 'Final Draft',
      about: 'An .fdx file',
      run: () =>
        void save(
          buildFdx(info, blocks),
          fileNameFor(info.title, 'fdx'),
          'application/xml'
        ),
    },
    {
      icon: <Copy size={20} />,
      name: 'Copy',
      about: 'The whole script as text',
      run: () =>
        void navigator.clipboard.writeText(buildFountain(info, blocks)).then(
          () => finish('Script copied'),
          () => finish('The browser did not allow copying')
        ),
    },
    {
      icon: <Archive size={20} />,
      name: 'Back up everything',
      about: 'Every script in one file, which Import can read',
      run: () => {
        const day = new Date().toLocaleDateString('sv');
        void save(
          buildBackup(scripts),
          `nikkoWrite backup ${day}.json`,
          'application/json'
        );
      },
    },
  ];

  return (
    <Dialog title="Export" onClose={onClose}>
      <fieldset className="toggles">
        <legend>PDF and print</legend>
        <label>
          <input
            type="checkbox"
            checked={titlePage}
            onChange={(e) => setTitlePage(e.target.checked)}
          />
          Title page
        </label>
        <label>
          <input
            type="checkbox"
            checked={sceneNumbers}
            onChange={(e) => setSceneNumbers(e.target.checked)}
          />
          Scene numbers
        </label>
      </fieldset>
      <ul className="choices">
        {choices.map((c) => (
          <li key={c.name}>
            <button onClick={c.run}>
              {c.icon}
              <span>
                <strong>{c.name}</strong>
                {c.about}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
