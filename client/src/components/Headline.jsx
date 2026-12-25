import { useState } from 'react';
import { headline } from '../utils/headline.js';
import { matches, visiblePeople } from '../utils/people.js';
import Icon from './Icon.jsx';

const firstPeople = 8;

function initials(name) {
  const words = name.split(/\s+/);
  return (words[0][0] + (words.length > 1 ? words.at(-1)[0] : '')).toUpperCase();
}

function Picker({ people, away, onPick }) {
  const [expanded, setExpanded] = useState(false);
  const [search, setQuery] = useState('');
  const query = people.length > firstPeople ? search : '';
  const visible = visiblePeople(people, away, expanded ? people.length : firstPeople, query);

  const missing = query.trim() && !people.some(({ name }) => matches(name, query));

  function pick(name) {
    setQuery('');
    onPick(name);
  }

  return (
    <>
      {people.length > firstPeople && (
        <div className="people-tools">
          <label className="people-search">
            <Icon name="search" size={17} />
            <input type="search" aria-label="Find a person" placeholder="Find a person" value={query}
              autoComplete="off" spellCheck="false" onChange={event => setQuery(event.target.value)}
              onKeyDown={event => {
                // Escape on the page clears the picked people, so clear only the search first.
                if (event.key !== 'Escape' || !query) return;
                event.preventDefault();
                setQuery('');
              }} />
          </label>
          {!query.trim() && (
            <button type="button" className="more" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
              {expanded ? 'Show fewer' : `Show all ${people.length}`}
            </button>
          )}
        </div>
      )}
      <div className="picker" role="group" aria-label="Pick who is away">
        <span className="hint" aria-hidden="true">
          Pick who is away
          <svg width="43" height="21" viewBox="0 0 43 21" fill="none">
            <path d="M2 4Q14 20 40 9M31 5l10 4-7 9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        {visible.map(({ name }) => (
          <button key={name} type="button" aria-pressed={away.includes(name)} onClick={() => pick(name)}>
            <span className="avatar" aria-hidden="true">{initials(name)}</span>
            {name}
          </button>
        ))}
        {missing && <p className="no-match" role="status">Nobody here matches “{query.trim()}”.</p>}
      </div>
    </>
  );
}

export default function Headline({ scope, people, away, uncovered, projects, onPick }) {
  const result = away.length ? headline(away, uncovered, projects) : null;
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
      {people.length > 0 && <Picker key={scope} people={people} away={away} onPick={onPick} />}
    </section>
  );
}
