import { useEffect, useRef } from 'react';

export default function ProjectTabs({ projects, current, onSelect, disabled }) {
  const active = useRef(null);
  useEffect(() => {
    active.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [current, projects.length]);

  if (projects.length < 2) return null;
  return (
    <nav className="project-tabs" aria-label="Projects">
      {projects.map(({ name, high }) => (
        <button key={name} disabled={disabled} ref={name === current ? active : null}
          aria-current={name === current ? 'page' : undefined}
          onClick={() => onSelect(name)}>
          {name}
          <span className={high ? 'high' : ''}>{high} high risk</span>
        </button>
      ))}
    </nav>
  );
}
