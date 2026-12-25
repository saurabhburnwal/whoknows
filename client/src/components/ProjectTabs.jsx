import { useEffect, useRef } from 'react';

export default function ProjectTabs({ projects, current, all, onSelect, onAll, disabled }) {
  const active = useRef(null);
  useEffect(() => {
    active.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [current, all, projects.length]);

  if (projects.length < 2) return null;
  return (
    <nav className="project-tabs" aria-label="Projects">
      <button disabled={disabled} ref={all ? active : null} aria-current={all ? 'page' : undefined} onClick={onAll}>
        All projects
      </button>
      {projects.map(({ name, high }) => (
        <button key={name} disabled={disabled} ref={!all && name === current ? active : null}
          aria-current={!all && name === current ? 'page' : undefined}
          onClick={() => onSelect(name)}>
          {name}
          <span className={high ? 'high' : ''}>{high} high risk</span>
        </button>
      ))}
    </nav>
  );
}
