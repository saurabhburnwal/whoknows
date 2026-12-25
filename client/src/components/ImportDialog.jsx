import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { systemKey } from '../utils/projects.js';
import Dialog from './Dialog.jsx';
import RiskLabel from './RiskLabel.jsx';

export default function ImportDialog({ systems, onAdded, onComplete, onClose }) {
  const [repo, setRepo] = useState('');
  const [folders, setFolders] = useState([]);
  const [step, setStep] = useState('input');
  const [error, setError] = useState('');
  const [counts, setCounts] = useState({ added: 0, skipped: 0 });
  const controller = useRef(null);
  const needsRefresh = useRef(false);
  const checking = step === 'checking';
  const saving = step === 'saving';
  const high = folders.filter(folder => folder.risk === 'high').length;

  useEffect(() => () => controller.current?.abort(), []);

  async function check(event) {
    event.preventDefault();
    setError('');
    setStep('checking');
    controller.current = new AbortController();
    try {
      const result = await api('/import/preview', {
        method: 'POST', body: JSON.stringify({ repo }), signal: controller.current.signal,
      });
      setFolders(result);
      setStep('preview');
    } catch (err) {
      setError(err.message);
      setStep('input');
    }
  }

  async function save() {
    setStep('saving');
    setError('');
    const existing = new Set(systems.map(systemKey));
    let { added, skipped } = counts;
    for (const folder of folders.slice(added + skipped)) {
      const { project, name, description, people, shares, guideUrl } = folder;
      const key = systemKey(folder);
      if (existing.has(key)) {
        skipped++;
      } else {
        try {
          const saved = await api('/systems', {
            method: 'POST', body: JSON.stringify({ project, name, description, people, shares, guideUrl }),
          });
          existing.add(key);
          onAdded(saved);
          added++;
        } catch (err) {
          if (err.status !== 409) {
            setError(`Could not save ${name}. ${err.message}`);
            setStep('preview');
            return;
          }
          // Another client may already have saved a folder missing from our local list.
          needsRefresh.current = true;
          skipped++;
        }
      }
      setCounts({ added, skipped });
    }
    setStep('done');
    onComplete(folders[0].project, needsRefresh.current);
  }

  return (
    <Dialog title="Import from GitHub" className="import-dialog" saving={saving} onClose={onClose}>
      {step === 'done' ? (
        <div className="import-result">
          <p role="status"><strong>{counts.added} added</strong>, {counts.skipped} skipped.</p>
          <button className="primary" onClick={onClose}>Done</button>
        </div>
      ) : folders.length === 0 ? (
        <form onSubmit={check}>
          <label>Public repository
            <input required placeholder="owner/name" value={repo} onChange={event => setRepo(event.target.value)}
              readOnly={checking} autoCapitalize="none" spellCheck="false" />
          </label>
          <p className="import-note" role="status">
            {checking ? 'Checking folders and commit history…' : 'Check up to 8 top-level folders. Nothing is saved until you confirm.'}
          </p>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="dialog-actions">
            <button type="button" className="secondary" onClick={onClose}>Cancel</button>
            <button className="primary" disabled={checking || !repo.trim()}>
              {checking ? 'Checking…' : error ? 'Try again' : 'Check'}
            </button>
          </div>
        </form>
      ) : (
        <>
          <p role="status" className="import-summary">
            Project {folders[0].project} ·{' '}
            {high} of {folders.length} {folders.length === 1 ? 'folder' : 'folders'} {high === 1 ? 'depends' : 'depend'} on one person.
          </p>
          <ul className="import-list" aria-label="Folder preview" tabIndex={0}>
            {folders.map((folder, index) => (
              <li key={index}>
                <div><strong>{folder.name}</strong><p>{folder.people.map((name, i) => folder.shares ? `${name} ${folder.shares[i]}%` : name).join(', ')}</p></div>
                <RiskLabel system={folder}>{folder.risk === 'high' ? 'High risk' : null}</RiskLabel>
              </li>
            ))}
          </ul>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="dialog-actions">
            <button className="secondary" disabled={saving} onClick={onClose}>Cancel</button>
            <button className="primary" disabled={saving} onClick={save}>
              {saving ? `Saving ${counts.added + counts.skipped + 1} of ${folders.length}…`
                : error ? 'Try again' : 'Save these'}
            </button>
          </div>
        </>
      )}
    </Dialog>
  );
}
