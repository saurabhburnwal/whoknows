import { useState } from 'react';
import { handoverText } from '../utils/handover.js';
import { defaultProject } from '../utils/projects.js';
import Icon from './Icon.jsx';

export default function ProjectSummary({ current, onlyProject, shown, away, gaps, removing, confirming, onConfirm, onRemove }) {
  const [copied, setCopied] = useState('');
  const [error, setError] = useState('');
  const { all, name, systems } = current;
  const counts = { high: 0, medium: 0, low: 0 };
  for (const system of systems) counts[system.risk]++;
  const hidden = systems.length - shown;
  const text = handoverText(away, gaps);

  let title = onlyProject && name !== defaultProject ? name : 'Systems';
  if (all) title = away.length ? 'Hand over first' : 'Only one person knows';

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setError('');
    } catch {
      setError('Your browser did not allow copying.');
    }
  }

  async function remove() {
    setError('');
    try {
      await onRemove();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <div className="summary">
        <h2 id="systems-heading">{title}<span>{shown}</span></h2>
        {all ? <p className="counts">{hidden} more {hidden === 1 ? 'is' : 'are'} covered</p> : (
          <p className="counts">
            <span className="high">{counts.high} high risk</span>
            <span className="medium">{counts.medium} medium</span>
            <span className="low">{counts.low} safe</span>
          </p>
        )}
        <div className="summary-actions">
          {away.length > 0 && gaps.length > 0 && (
            <button className="secondary" onClick={copy}>
              <Icon name="copy" size={16} /> {copied === text ? 'Copied' : 'Copy handover list'}
            </button>
          )}
          {!all && name !== defaultProject && !confirming && (
            <button className="remove-project" disabled={removing} onClick={() => {
              setError('');
              onConfirm('project');
            }}><Icon name="trash" size={16} /> Remove project</button>
          )}
        </div>
      </div>
      {confirming && (
        <div className="confirmation project-confirmation" role="group" aria-label="Remove project">
          <strong>Remove “{name}” and {systems.length} {systems.length === 1 ? 'system' : 'systems'}?</strong>
          <button autoFocus disabled={removing} onClick={() => onConfirm(null)}>Cancel</button>
          <button className="danger" disabled={removing} onClick={remove}>
            {removing ? 'Removing…' : error ? 'Try again' : 'Remove project'}
          </button>
        </div>
      )}
      {error && <p className="error summary-error" role="alert">{error}</p>}
    </>
  );
}
