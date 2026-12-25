export const defaultProject = 'My team';

export function projectKey(name) {
  return (name?.trim() || defaultProject).toLowerCase().normalize();
}

export function systemKey({ project, name }) {
  return JSON.stringify([projectKey(project), name.trim().toLowerCase().normalize()]);
}

export function groupProjects(systems) {
  const groups = new Map();
  for (const system of systems) {
    const key = projectKey(system.project);
    if (!groups.has(key)) {
      const name = key === projectKey(defaultProject) ? defaultProject : system.project.trim();
      groups.set(key, { name, systems: [], high: 0 });
    }
    const group = groups.get(key);
    group.systems.push(system);
    if (system.risk === 'high') group.high++;
  }
  return [...groups.values()].sort((a, b) => {
    if (a.name === defaultProject) return -1;
    if (b.name === defaultProject) return 1;
    return a.name.localeCompare(b.name, 'en', { sensitivity: 'accent' });
  });
}

export function activeProject(projects, name) {
  return projects.find(p => projectKey(p.name) === projectKey(name))
    ?? projects[0] ?? { name: defaultProject, systems: [], high: 0 };
}
