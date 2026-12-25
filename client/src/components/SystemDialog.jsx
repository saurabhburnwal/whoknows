import { useLayoutEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';

export default function SystemDialog({ system, onSave, onClose }) {
  const dialog = useRef(null);
  const personInput = useRef(null);
  const [people, setPeople] = useState(system.people || []);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const title = system._id ? 'Edit system' : 'Add system';

  useLayoutEffect(() => {
    const element = dialog.current;
    element.showModal();
    element.querySelector('[name="name"]').focus();
    return () => element.close();
  }, []);

  function addPerson() {
    const field = personInput.current;
    const name = field.value.trim();
    if (!name) return people;
    if (people.some(p => p.toLowerCase() === name.toLowerCase())) {
      setError('That person is already on the list.');
      field.focus();
      return null;
    }
    const next = [...people, name];
    setPeople(next);
    field.value = '';
    setError('');
    return next;
  }

  async function submit(event) {
    event.preventDefault();
    const names = addPerson();
    if (!names) return;
    const fields = new FormData(event.currentTarget);
    setError('');
    setSaving(true);
    try {
      await onSave({
        name: fields.get('name'),
        description: fields.get('description'),
        people: names,
        guideUrl: fields.get('guideUrl'),
      });
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="dialog-title" onCancel={event => {
      event.preventDefault();
      if (!saving) onClose();
    }}>
      <form onSubmit={submit} noValidate>
        <fieldset disabled={saving}>
          <div className="dialog-heading">
            <h2 id="dialog-title">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close"><Icon name="close" size={22} /></button>
          </div>
          <label>Name
            <input name="name" required maxLength={60} defaultValue={system.name} />
          </label>
          <label>Description <span>(optional)</span>
            <textarea name="description" rows="3" maxLength={200} defaultValue={system.description} />
          </label>
          <div>
            <label htmlFor="person">People</label>
            <div className="tag-input">
              {people.map(p => (
                <button key={p} type="button" aria-label={`Remove ${p}`} onClick={() => {
                  setPeople(people.filter(other => other !== p));
                  personInput.current.focus();
                }}>{p}<Icon name="close" size={15} /></button>
              ))}
              <input ref={personInput} id="person" aria-describedby="tag-help" placeholder="Type a name"
                onKeyDown={event => {
                  if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    addPerson();
                  }
                }} />
            </div>
            <small id="tag-help">Press Enter to add each person.</small>
          </div>
          <label>Guide link <span>(optional)</span>
            <input name="guideUrl" type="url" placeholder="https://" defaultValue={system.guideUrl} />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="dialog-actions">
            <button type="button" className="secondary" onClick={onClose}>Cancel</button>
            <button className="primary" type="submit">
              {saving ? 'Saving…' : error ? 'Try again' : system._id ? 'Save changes' : 'Add system'}
            </button>
          </div>
        </fieldset>
      </form>
    </dialog>
  );
}
