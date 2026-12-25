import { useState } from 'react';
import { headline } from '../utils/headline.js';
import { visiblePeople } from '../utils/people.js';

const firstPeople = 8;

function initials(name) {
  const words = name.split(/\s+/);
  return (words[0][0] + (words.length > 1 ? words.at(-1)[0] : '')).toUpperCase();
}

export default function Headline({ people, away, uncovered, projects, onPick }) {
  const [expanded, setExpanded] = useState(false);
  const result = away.length ? headline(away, uncovered, projects) : null;
  const visible = visiblePeople(people, away, expanded ? people.length : firstPeople);
  return (
    <section className="hero">
      <div className="question">
        <img className="calendar" src="/calendar.svg" alt="" />
        <h1 aria-live="polite" aria-atomic="true" className={result ? 'result' : ''}
          aria-label={result?.full}>
          If <span>{result?.subject ?? 'someone'}</span> {result?.verb ?? 'is'} away{' '}
          {!result ? <><br />tomorrow, what breaks?</> : (
            <>tomorrow, <br />{result.text.replace(/ (\d+) more\.$/, '\u00a0$1\u00a0more.')}</>
          )}
        </h1>
        <img className="plane" src="/plane.svg" alt="" />
      </div>
      {people.length > 0 && (
        <div className="picker" role="group" aria-label="Pick who is away">
          <span className="hint" aria-hidden="true">
            Pick who is away
            <svg width="43" height="21" viewBox="0 0 43 21" fill="none">
              <path d="M2 4Q14 20 40 9M31 5l10 4-7 9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          {visible.map(({ name }) => (
            <button key={name} type="button" aria-pressed={away.includes(name)} onClick={() => onPick(name)}>
              <span className="avatar" aria-hidden="true">{initials(name)}</span>
              {name}
            </button>
          ))}
          {people.length > firstPeople && (
            <button type="button" className="more" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
              {expanded ? 'Show fewer' : `Show all ${people.length}`}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
