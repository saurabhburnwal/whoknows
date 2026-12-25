import { headline } from './headline.js';
import { impact } from './impact.js';
import { defaultProject, projectKey } from './projects.js';

const day = 86400000;
const dates = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export function localDay(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const dateOfMonth = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${dateOfMonth}`;
}

function byDate(a, b) {
  return a.from.localeCompare(b.from) || a.to.localeCompare(b.to);
}

export function upcomingLeaves(leaves, today = localDay()) {
  return leaves.filter(leave => leave.to >= today).sort(byDate);
}

function dateString(number) {
  return new Date(number * day).toISOString().slice(0, 10);
}

export function findGaps(systems, leaves, today = localDay()) {
  const ranges = leaves.map(({ person, from, to }) => ({
    person, start: Date.parse(from) / day, end: Date.parse(to) / day + 1,
  }));
  const changes = new Set(ranges.flatMap(({ start, end }) => [start, end]));
  const days = [...changes].sort((a, b) => a - b);
  const periods = new Map();

  // Each end is exclusive, so adjoining stretches share a boundary.
  for (let i = 0; i < days.length - 1; i++) {
    const start = days[i];
    const end = days[i + 1];
    const away = ranges.filter(r => r.start <= start && start < r.end).map(r => r.person);
    for (const { system, affected, available } of impact(systems, away).cards) {
      if (!affected || available.length) continue;
      if (!periods.has(system)) periods.set(system, []);
      const gaps = periods.get(system);
      const last = gaps.at(-1);
      if (last?.end === start) last.end = end;
      else gaps.push({ start, end });
    }
  }

  // Keep the original start of a gap even when it began before today.
  const groups = new Map();
  for (const [system, gaps] of periods) {
    const project = system.project?.trim() || defaultProject;
    const names = system.people;
    const people = names.map(name => name.toLowerCase()).sort();
    for (const { start, end } of gaps) {
      const from = dateString(start);
      const to = dateString(end - 1);
      if (to < today) continue;
      const key = JSON.stringify([projectKey(project), people, from, to]);
      if (!groups.has(key)) groups.set(key, { key, project, names, from, to, uncovered: [] });
      groups.get(key).uncovered.push(system.name);
    }
  }
  const gaps = [...groups.values()];
  for (const gap of gaps) gap.uncovered.sort((a, b) => a.localeCompare(b));
  return gaps.sort(byDate);
}

// One key per system, so a gap is announced again when it leaves another system without cover.
export function alertKeys({ key, uncovered }) {
  return uncovered.map(name => JSON.stringify([key, name]));
}

export function formatDates(from, to) {
  // Intl includes years across New Year and may add thin spaces around the dash.
  const sameMonth = from.slice(0, 7) === to.slice(0, 7);
  const text = dates.formatRange(Date.parse(from), Date.parse(to))
    .replace(/\s*–\s*/, sameMonth ? '–' : ' – ');
  // Without years, leave of a year or more would look like a few days.
  const long = Date.parse(to) - Date.parse(from) >= 365 * day;
  return long ? text : text.replace(/\s\d{4}\b/g, '');
}

export function gapText({ names, from, to, uncovered }) {
  const { subject, text } = headline(names, uncovered);
  return `${subject}, ${formatDates(from, to)}: ${text}`;
}
