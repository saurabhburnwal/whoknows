import { useEffect, useRef, useState } from 'react';
import { api } from './api/client.js';
import { impact } from './utils/impact.js';
import Headline from './components/Headline.jsx';
import SystemCard from './components/SystemCard.jsx';
import SystemDialog from './components/SystemDialog.jsx';
import ImportDialog from './components/ImportDialog.jsx';
import Icon from './components/Icon.jsx';

const riskOrder = ['high', 'medium', 'low'];

export default function App() {
  const [systems, setSystems] = useState([]);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [editing, setEditing] = useState(null);
  const [importing, setImporting] = useState(false);
  const [confirmId, setConfirmId] = useState(null);
  const addButton = useRef(null);

  useEffect(() => {
    if (status !== 'loading') return;
    const controller = new AbortController();
    api('/systems', { signal: controller.signal })
      .then(data => {
        if (controller.signal.aborted) return;
        if (!Array.isArray(data)) throw new Error('Could not load systems.');
        setSystems(data);
        setStatus('ready');
      })
      .catch(err => {
        if (controller.signal.aborted) return;
        setError(err.message);
        setStatus('error');
      });
    return () => controller.abort();
  }, [status]);

  useEffect(() => {
    function onKey(event) {
      if (event.key !== 'Escape' || editing || importing || event.defaultPrevented) return;
      if (confirmId) setConfirmId(null);
      else setSelected(null);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editing, importing, confirmId]);

  const { cards, uncovered, people, person } = impact(systems, selected);
  if (selected && !person) setSelected(null);
  const groups = riskOrder.map(risk => cards.filter(card => card.system.risk === risk));

  function openEditor(system) {
    setConfirmId(null);
    setEditing(system);
  }

  async function save(fields) {
    const id = editing._id;
    const saved = await api(id ? `/systems/${id}` : '/systems', {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(fields),
    });
    setSystems(current => id ? current.map(s => s._id === id ? saved : s) : [...current, saved]);
    setEditing(null);
  }

  async function remove(id) {
    await api(`/systems/${id}`, { method: 'DELETE' });
    setSystems(current => current.filter(s => s._id !== id));
    setConfirmId(null);
    addButton.current.focus();
  }

  return (
    <>
      <header className="site-header">
        <div className="wrap toolbar">
          <div className="brand"><img src="/favicon.svg" alt="" width="37" height="37" />WhoKnows</div>
          <div className="toolbar-actions">
            <button className="secondary" disabled={status !== 'ready'} onClick={() => {
              setConfirmId(null);
              setImporting(true);
            }}>
              <Icon name="import" /> Import from GitHub
            </button>
            <button className="primary" ref={addButton} disabled={status !== 'ready'} onClick={() => openEditor({})}>
              <Icon name="plus" /> Add system
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <Headline people={people} person={person} uncovered={uncovered}
          onPick={name => setSelected(name === person ? null : name)} />
        {status === 'loading' && <p className="notice" role="status">Loading systems…</p>}
        {status === 'error' && (
          <div className="notice" role="alert">
            <p>{error}</p>
            <button className="secondary" onClick={() => setStatus('loading')}>Try again</button>
          </div>
        )}
        {status === 'ready' && (!cards.length ? (
          <div className="notice">
            <h2>No systems yet</h2>
            <p>Add a system to see who can cover it.</p>
            <button className="primary" onClick={() => openEditor({})}><Icon name="plus" /> Add system</button>
          </div>
        ) : (
          <section aria-labelledby="systems-heading">
            <div className="summary">
              <h2 id="systems-heading">Systems <span>{cards.length}</span></h2>
              <p className="counts">
                <span className="high">{groups[0].length} high risk</span>
                <span className="medium">{groups[1].length} medium</span>
                <span className="low">{groups[2].length} safe</span>
              </p>
            </div>
            <div className="grid">
              {groups.flat().map(card => (
                <SystemCard key={card.system._id} {...card} person={person}
                  confirming={confirmId === card.system._id} onConfirm={setConfirmId}
                  onDelete={remove} onEdit={openEditor} />
              ))}
            </div>
          </section>
        ))}
      </main>
      {editing && <SystemDialog system={editing} onSave={save} onClose={() => setEditing(null)} />}
      {importing && (
        <ImportDialog systems={systems} onClose={() => setImporting(false)}
          onAdded={system => setSystems(current => [...current, system])} />
      )}
    </>
  );
}
