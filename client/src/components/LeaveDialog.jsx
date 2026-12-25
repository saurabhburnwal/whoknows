import { useLayoutEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { formatDates, localDay, upcomingLeaves } from '../utils/leave.js';
import { rankPeople } from '../utils/people.js';
import Dialog from './Dialog.jsx';
import Icon from './Icon.jsx';

export default function LeaveDialog({ systems, leaves, onSaved, onDeleted, onClose }) {
  const personField = useRef(null);
  const lastDay = useRef(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState([]);
  const [error, setError] = useState('');
  const [added, setAdded] = useState(false);
  const people = rankPeople(systems).map(({ name }) => name).sort((a, b) => a.localeCompare(b));
  const today = localDay();
  const upcoming = upcomingLeaves(leaves, today);

  useLayoutEffect(() => {
    personField.current.focus();
  }, []);

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    setError('');
    setAdded(false);
    setSaving(true);
    try {
      const saved = await api('/leaves', { method: 'POST', body: JSON.stringify(fields) });
      onSaved(saved);
      form.reset();
      setAdded(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
      requestAnimationFrame(() => personField.current?.focus());
    }
  }

  async function remove(id) {
    setError('');
    setAdded(false);
    setDeleting(ids => [...ids, id]);
    try {
      await api(`/leaves/${id}`, { method: 'DELETE' });
    } catch (err) {
      if (err.status !== 404) {
        setError(err.message);
        return;
      }
    } finally {
      setDeleting(ids => ids.filter(item => item !== id));
      requestAnimationFrame(() => personField.current?.focus());
    }
    onDeleted(id);
  }

  // The page clears the picked people on Escape, so Escape must stay inside this dialog.
  return (
    <div onKeyDown={event => {
      if (event.key === 'Escape') event.stopPropagation();
    }}>
      <Dialog className="leave-dialog" title="Plan leave" saving={saving} onClose={onClose}>
        <form onSubmit={submit} noValidate>
          <fieldset disabled={saving}>
            <label>Person
              <select ref={personField} name="person" required>
                <option value="">Choose a person</option>
                {people.map(name => <option key={name}>{name}</option>)}
              </select>
            </label>
            <div className="leave-dates">
              <label>First day
                <input type="date" name="from" min={today} required onChange={event => {
                  const from = event.target.value;
                  if (lastDay.current.value < from) lastDay.current.value = from;
                }} />
              </label>
              <label>Last day
                <input ref={lastDay} type="date" name="to" min={today} required />
              </label>
            </div>
            {error && <p className="error" role="alert">{error}</p>}
            {added && <p className="leave-success" role="status">Leave added.</p>}
            <div className="dialog-actions">
              <button className="primary" type="submit">{saving ? 'Saving…' : 'Add leave'}</button>
            </div>
          </fieldset>
        </form>
        <h3>Upcoming leave</h3>
        {!upcoming.length ? <p>No leave planned.</p> : (
          <ul className="leave-list">
            {upcoming.map(({ _id, person, from, to }) => {
              const dates = formatDates(from, to);
              return (
                <li key={_id}>
                  <span>{person}</span>
                  <span>{dates}</span>
                  <button type="button" disabled={saving || deleting.includes(_id)} onClick={() => remove(_id)}
                    aria-label={`Delete leave for ${person}, ${dates}`}>
                    <Icon name="trash" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Dialog>
    </div>
  );
}
