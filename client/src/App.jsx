import { useEffect, useRef, useState } from 'react';
import { api } from './api/client.js';
import { impact } from './utils/impact.js';
import { rankPeople } from './utils/people.js';
import { activeProject, defaultProject, groupProjects, projectKey } from './utils/projects.js';
import ProjectTabs from './components/ProjectTabs.jsx';
import ProjectSummary from './components/ProjectSummary.jsx';
import Headline from './components/Headline.jsx';
import SystemCard from './components/SystemCard.jsx';
import SystemDialog from './components/SystemDialog.jsx';
import ImportDialog from './components/ImportDialog.jsx';
import LeavePanel from './components/LeavePanel.jsx';
import Icon from './components/Icon.jsx';

export default function App() {
  const [systems, setSystems] = useState([]);
  const [project, setProject] = useState(defaultProject);
  const [allProjects, setAllProjects] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [selected, setSelected] = useState([]);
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
        setProject(name => activeProject(groupProjects(data), name).name);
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
      if (event.key !== 'Escape' || editing || importing || removing || event.defaultPrevented) return;
      if (confirmId) setConfirmId(null);
      else setSelected([]);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editing, importing, removing, confirmId]);

  const projects = groupProjects(systems);
  const all = allProjects && projects.length > 1;
  const current = all ? { all, name: 'All projects', systems } : activeProject(projects, project);
  const { cards, uncovered, away } = impact(current.systems, selected);
  const gaps = cards.filter(card => card.affected && !card.available.length);
  const gapProjects = new Set(gaps.map(card => projectKey(card.system.project))).size;
  // Across all projects, a manager only needs what depends on one person.
  const shown = !all ? cards : away.length ? gaps : cards.filter(card => card.system.risk === 'high');

  function showProject(name) {
    setProject(name);
    setAllProjects(false);
    if (!all && projectKey(name) === projectKey(current.name)) return;
    setSelected([]);
    setConfirmId(null);
  }

  function showAllProjects(names = []) {
    setAllProjects(true);
    setSelected(names);
    setConfirmId(null);
  }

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
    if (!all || !id) showProject(saved.project);
    setEditing(null);
  }

  async function remove(id) {
    setRemoving(true);
    try {
      await api(`/systems/${id}`, { method: 'DELETE' });
    } finally {
      setRemoving(false);
    }
    setSystems(all => all.filter(s => s._id !== id));
    if (!all && current.systems.length === 1) {
      const remaining = projects.filter(p => p !== current);
      showProject(activeProject(remaining, defaultProject).name);
      setSelected([]);
    }
    setConfirmId(null);
    requestAnimationFrame(() => addButton.current?.focus());
  }

  async function removeProject() {
    setRemoving(true);
    try {
      // Browsers resolve dot segments before sending the URL. The API trims the name.
      const name = /^\.{1,2}$/.test(current.name) ? ' ' + current.name : current.name;
      await api(`/projects/${encodeURIComponent(name)}`, { method: 'DELETE' });
      setSystems(all => all.filter(s => projectKey(s.project) !== projectKey(current.name)));
      showProject(activeProject(projects.filter(p => p !== current), defaultProject).name);
    } finally {
      setRemoving(false);
    }
  }

  return (
    <>
      <header className="site-header">
        <div className="wrap toolbar">
          <div className="brand"><img src="/favicon.svg" alt="" width="37" height="37" />WhoKnows</div>
          <div className="toolbar-actions">
            <button className="secondary" disabled={status !== 'ready' || removing} onClick={() => {
              setConfirmId(null);
              setImporting(true);
            }}>
              <Icon name="import" /> Import from GitHub
            </button>
            <button className="primary" ref={addButton} disabled={status !== 'ready' || removing} onClick={() => openEditor({})}>
              <Icon name="plus" /> Add system
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <ProjectTabs projects={projects} current={current.name} all={all} disabled={removing}
          onSelect={showProject} onAll={() => showAllProjects()} />
        <Headline people={rankPeople(current.systems)} away={away} uncovered={uncovered} projects={gapProjects}
          onPick={name => setSelected(away.includes(name) ? away.filter(p => p !== name) : [...away, name])} />
        <LeavePanel systems={systems} onShow={(names, project) => {
          showProject(project);
          setSelected(names);
        }} />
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
            <ProjectSummary key={current.name} current={current} onlyProject={projects.length === 1} shown={shown.length}
              away={away} gaps={gaps.map(card => card.system)} removing={removing}
              confirming={confirmId === 'project'} onConfirm={setConfirmId} onRemove={removeProject} />
            {!shown.length && (
              <p className="notice">
                {away.length ? 'Nothing to hand over. Someone else knows every system.' : 'No system depends on only one person.'}
              </p>
            )}
            <div className="grid" inert={removing}>
              {shown.map(card => (
                <SystemCard key={card.system._id} {...card} project={all ? card.system.project : null} hasAbsences={away.length > 0}
                  confirming={confirmId === card.system._id} onConfirm={setConfirmId}
                  onDelete={remove} onEdit={openEditor} />
              ))}
            </div>
          </section>
        ))}
      </main>
      {editing && <SystemDialog system={editing} projects={projects}
        project={editing.project ?? (all ? defaultProject : current.name)}
        onSave={save} onClose={() => setEditing(null)} />}
      {importing && (
        <ImportDialog systems={systems} onClose={() => setImporting(false)}
          onComplete={(name, refresh) => {
            showProject(name);
            if (refresh) setStatus('loading');
          }}
          onAdded={system => setSystems(current => [...current, system])} />
      )}
    </>
  );
}
