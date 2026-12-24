import { useState } from 'react';
import { ScriptInfo } from '../types';
import { Dialog } from './Dialog';

interface InfoDialogProps {
  info: ScriptInfo;
  onSave: (info: ScriptInfo) => void;
  onClose: () => void;
}

export function InfoDialog({ info, onSave, onClose }: InfoDialogProps) {
  const [draft, setDraft] = useState({ ...info, contact: info.contact ?? '' });
  const field = (key: keyof typeof draft) => ({
    value: draft[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setDraft({ ...draft, [key]: e.target.value }),
  });

  return (
    <Dialog title="Title page" onClose={onClose}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(draft);
          onClose();
        }}
      >
        <label>
          Title
          <input
            type="text"
            autoFocus
            onFocus={(e) => e.target.select()}
            {...field('title')}
          />
        </label>
        <label>
          Written by
          <input type="text" autoComplete="name" {...field('author')} />
        </label>
        <label>
          Draft
          <input
            type="text"
            placeholder="Second draft, March 2027"
            {...field('draftDate')}
          />
        </label>
        <label>
          Contact
          <textarea rows={3} placeholder="Email, phone or agent" {...field('contact')} />
        </label>
        <p className="muted">Anything left empty is left off the title page.</p>
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn primary">
            Save
          </button>
        </div>
      </form>
    </Dialog>
  );
}
