import Icon from './Icon.jsx';

export default function RiskLabel({ system, children, tone = system.risk }) {
  const labels = { high: `Only ${system.people[0]} knows this`, medium: 'No guide', low: 'Safe' };
  return (
    <span className={`label ${tone}`}>
      <Icon name={tone} size={16} />{children ?? labels[system.risk]}
    </span>
  );
}
