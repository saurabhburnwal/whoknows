import { useRef, useState } from 'react';
import Icon from './Icon.jsx';

const names = new Intl.ListFormat('en', { type: 'conjunction' });

export default function SystemCard({ system, affected, available, person, confirming, onConfirm, onDelete, onEdit }) {
  const { _id, name, description, people, guideUrl, risk } = system;
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const deleteButton = useRef(null);
  const dark = affected && !available.length;
  const faded = person && !affected;
  const labels = { high: `Only ${people[0]} knows this`, medium: 'No guide', low: 'Safe' };
  const label = affected
    ? dark ? 'Nobody can fix this' : `${names.format(available)} can cover`
    : labels[risk];
  const tone = affected ? dark ? 'high' : 'low' : risk;

  function cancel() {
    onConfirm(null);
    deleteButton.current.focus();
  }

  async function remove() {
    setDeleting(true);
    try {
      await onDelete(_id);
    } catch (err) {
      setError(err.message);
      setDeleting(false);
    }
  }

  return (
    <article className={`card${dark ? ' dark' : ''}${faded ? ' faded' : ''}`}>
      <div className="card-heading">
        <span className="system-icon"><Icon name={name.toLowerCase()} size={22} /></span>
        <h3>{name}</h3>
        <div className="actions">
          <button aria-label={`Edit ${name}`} title="Edit" onClick={() => onEdit(system)}><Icon name="edit" /></button>
          <button aria-label={`Delete ${name}`} title="Delete" ref={deleteButton}
            onClick={() => { setError(''); onConfirm(_id); }}><Icon name="trash" /></button>
        </div>
      </div>
      {description && <p className="description">{description}</p>}
      <ul className="tags" aria-label="People who know this system">
        {people.map(p => (
          <li key={p} className={p.toLowerCase() === person?.toLowerCase() ? 'away' : ''}>
            <Icon name="user" size={15} />{p}
          </li>
        ))}
      </ul>
      {confirming ? (
        <div className="card-footer confirmation" role="group" aria-label={`Delete ${name}?`}
          onKeyDown={event => {
            if (event.key === 'Escape') {
              event.preventDefault();
              if (!deleting) cancel();
            }
          }}>
          {error && <p className="error" role="alert">{error}</p>}
          <strong>Delete {name}?</strong>
          <button autoFocus disabled={deleting} onClick={cancel}>Cancel</button>
          <button className="danger" disabled={deleting} onClick={remove}>
            {deleting ? 'Deleting…' : error ? 'Try again' : 'Delete'}
          </button>
        </div>
      ) : (
        <div className="card-footer">
          <span className={`label ${tone}`}><Icon name={tone} size={16} />{label}</span>
          {guideUrl ? (
            <a href={guideUrl} target="_blank" rel="noopener noreferrer" className="guide">
              <Icon name="book" size={16} /> Guide <Icon name="external" size={14} />
            </a>
          ) : <span className="guide"><Icon name="book" size={16} /> No guide yet</span>}
        </div>
      )}
    </article>
  );
}
