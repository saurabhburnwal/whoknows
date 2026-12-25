import { groupProjects } from './projects.js';

const names = new Intl.ListFormat('en-GB', { type: 'conjunction' });

// Plain text, so it can be pasted into an email or a chat.
export function handoverText(away, gaps) {
  const lines = [`Handover before leave: ${names.format(away)}`, 'Nobody else can fix these yet.'];
  for (const { name, systems } of groupProjects(gaps)) {
    lines.push('', name);
    for (const system of systems) lines.push(`- ${system.name}: ${system.guideUrl || 'no guide yet, please write one'}`);
  }
  return lines.join('\n');
}
