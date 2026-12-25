import assert from 'node:assert/strict';
import test from 'node:test';
import { activeProject, groupProjects, systemKey } from '../src/utils/projects.js';

const systems = [
  { project: 'Web', name: 'api', risk: 'high' },
  { project: 'api', name: 'api', risk: 'high' },
  { project: 'WEB', name: 'docs', risk: 'low' },
  { name: 'Login', risk: 'high' },
  { project: 'my TEAM', name: 'Search', risk: 'medium' },
];

test('groups projects ignoring case, with My team first and a high-risk count per project', () => {
  const projects = groupProjects(systems);
  assert.deepEqual(projects.map(p => [p.name, p.high]), [['My team', 1], ['api', 1], ['Web', 1]]);
  assert.deepEqual(activeProject(projects, 'web').systems, [systems[0], systems[2]]);
  assert.equal(activeProject(projects, 'missing').name, 'My team');
});

test('falls back to the first remaining project or an empty My team after removal', () => {
  const projects = groupProjects(systems.slice(0, 3));
  assert.equal(activeProject(projects, 'deleted').name, 'api');
  assert.equal(projects.length, 2);
  assert.deepEqual(activeProject([], 'deleted'), { name: 'My team', high: 0, systems: [] });
});

test('detects duplicate folders only within a project, ignoring case and surrounding spaces', () => {
  assert.equal(systemKey(systems[0]), systemKey({ project: ' WEB ', name: 'Api' }));
  assert.notEqual(systemKey(systems[0]), systemKey(systems[1]));
  assert.equal(systemKey(systems[3]), systemKey({ project: 'my TEAM', name: 'login' }));
});

test('groups equivalent Unicode spellings without losing accents', () => {
  const composed = { project: 'Café', name: 'résumé', risk: 'high' };
  const decomposed = { project: 'CAFE\u0301', name: 're\u0301sume\u0301', risk: 'high' };
  const projects = groupProjects([composed, { ...decomposed, name: 'api' }]);
  assert.equal(projects.length, 1);
  assert.equal(projects[0].high, 2);
  assert.equal(systemKey(composed), systemKey(decomposed));
  assert.notEqual(systemKey(composed), systemKey({ ...composed, project: 'Cafe' }));
});
