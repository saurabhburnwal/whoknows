const alternatives = new Intl.ListFormat('en', { type: 'disjunction' });

function initials(name) {
  const words = name.split(/\s+/);
  return (words[0][0] + (words.length > 1 ? words.at(-1)[0] : '')).toUpperCase();
}

export default function Headline({ people, person, uncovered, onPick }) {
  return (
    <section className="hero">
      <div className="question">
        <img className="calendar" src="/calendar.svg" alt="" />
        <h1 aria-live="polite" aria-atomic="true" className={person ? 'result' : ''}>
          If <span>{person || 'someone'}</span> is away{' '}
          {!person ? <><br />tomorrow, what breaks?</> : (
            <>tomorrow, <br />{uncovered.length
              ? `nobody can fix ${alternatives.format(uncovered)}.`
              : 'everything is covered.'}</>
          )}
        </h1>
        <img className="plane" src="/plane.svg" alt="" />
      </div>
      {people.length > 0 && (
        <div className="picker" role="group" aria-label="Pick a person">
          <span className="hint" aria-hidden="true">
            Pick a person
            <svg width="43" height="21" viewBox="0 0 43 21" fill="none">
              <path d="M2 4Q14 20 40 9M31 5l10 4-7 9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          {people.map(name => (
            <button key={name} type="button" aria-pressed={name === person} onClick={() => onPick(name)}>
              <span className="avatar" aria-hidden="true">{initials(name)}</span>
              {name}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
