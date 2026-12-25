import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { alertKeys, findGaps, formatDates, gapText, localDay, upcomingLeaves } from '../utils/leave.js';
import Icon from './Icon.jsx';
import LeaveDialog from './LeaveDialog.jsx';
import '../leave.css';

function validDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function validLeave(leave) {
  return typeof leave?.person === 'string' && validDate(leave.from) && validDate(leave.to)
    && Date.parse(leave.from) <= Date.parse(leave.to);
}

export default function LeavePanel({ systems, onShow }) {
  const [leaves, setLeaves] = useState(null);
  const [failed, setFailed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [permission, setPermission] = useState(() =>
    typeof Notification === 'undefined' ? null : Notification.permission);
  const request = useRef(null);
  const seen = useRef(null);

  const load = useCallback(() => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    api('/leaves', { signal })
      .then(data => {
        if (signal.aborted) return;
        if (!Array.isArray(data) || !data.every(validLeave)) throw new Error('Invalid leave list');
        setLeaves(data);
        setFailed(false);
      })
      .catch(() => {
        if (!signal.aborted) setFailed(true);
      });
  }, []);

  useEffect(() => {
    // With notifications on, keep checking while the manager looks at another tab.
    function refresh() {
      if (document.visibilityState === 'visible' || permission === 'granted') load();
    }
    load();
    const timer = setInterval(refresh, 15000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      request.current?.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [load, permission]);

  function saved(leave) {
    if (!validLeave(leave)) throw new Error('Could not read the saved leave.');
    request.current?.abort();
    // A poll may already have picked up the new leave while the POST was in flight.
    setLeaves(all => [...all.filter(item => item._id !== leave._id), leave]);
  }

  function deleted(id) {
    request.current?.abort();
    setLeaves(all => all.filter(item => item._id !== id));
  }

  async function notify() {
    try {
      setPermission(await Notification.requestPermission());
    } catch {
      setPermission('denied');
    }
  }

  const today = localDay();
  const gaps = useMemo(() => systems.length && leaves ? findGaps(systems, leaves, today) : [],
    [systems, leaves, today]);
  useEffect(() => {
    if (!systems.length || !leaves) return;
    const known = seen.current;
    // Forget gaps that are gone, so a gap that comes back is announced again.
    seen.current = new Set(gaps.flatMap(alertKeys));
    // Gaps that were there when the page opened are already on the screen.
    if (!known || permission !== 'granted') return;
    for (const gap of gaps) {
      const keys = alertKeys(gap);
      if (keys.every(key => known.has(key))) continue;
      try {
        new Notification('Planned leave causes a gap', { body: gapText(gap), tag: keys.join() });
      } catch {
        // Some mobile browsers only support notifications from a service worker.
      }
    }
  }, [gaps, leaves, permission, systems.length]);

  if (!systems.length) return null;
  const visible = expanded ? gaps : gaps.slice(0, 2);
  return (
    <>
      <section className={`leave-panel${gaps.length ? ' has-gap' : ''}`} aria-label="Planned leave">
        <Icon name="bell" size={20} />
        <div>
          <div aria-live="polite">
            {!leaves && !failed && <p>Checking planned leave…</p>}
            {leaves && !gaps.length && (
              <p>{upcomingLeaves(leaves, today).length ? 'Planned leave is covered.' : 'No leave planned.'}</p>
            )}
            {visible.map(gap => (
              <p className="leave-line" key={gap.key}>
                <span>{gapText(gap)}</span>
                <button className="leave-link" onClick={() => onShow(gap.names, gap.project)}
                  aria-label={`See gap for ${gap.names.join(', ')}, ${formatDates(gap.from, gap.to)}, ${gap.project}`}>
                  See
                </button>
              </p>
            ))}
          </div>
          {gaps.length > 2 && (
            <button className="leave-link" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
              {expanded ? 'Show less' : 'Show all'}
            </button>
          )}
          {failed && (
            <p className="leave-line" role="alert">
              <span>Could not load planned leave.</span>
              <button className="leave-link" onClick={load}>Try again</button>
            </p>
          )}
        </div>
        <div className="leave-actions">
          {permission === 'default' && <button className="leave-link" onClick={notify}>Notify me</button>}
          {permission === 'granted' && <span>Notifications on</span>}
          {permission === 'denied' && <span>Notifications blocked</span>}
          <button className="secondary" disabled={!leaves} onClick={() => setPlanning(true)}>Plan leave</button>
        </div>
      </section>
      {planning && <LeaveDialog systems={systems} leaves={leaves}
        onSaved={saved} onDeleted={deleted} onClose={() => setPlanning(false)} />}
    </>
  );
}
