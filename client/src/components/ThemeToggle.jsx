import { useEffect, useState } from 'react';
import { savedTheme, saveTheme } from '../utils/theme.js';
import Icon from './Icon.jsx';

const system = window.matchMedia('(prefers-color-scheme: dark)');

export default function ThemeToggle() {
  const [choice, setChoice] = useState(savedTheme);
  const [systemDark, setSystemDark] = useState(system.matches);
  const dark = choice ? choice === 'dark' : systemDark;

  useEffect(() => {
    const update = () => setSystemDark(system.matches);
    system.addEventListener('change', update);
    return () => system.removeEventListener('change', update);
  }, []);

  const label = dark ? 'Use light theme' : 'Use dark theme';
  return (
    <button className="secondary theme-toggle" aria-label={label} title={label} onClick={() => {
      const next = dark ? 'light' : 'dark';
      saveTheme(next);
      setChoice(next);
    }}>
      <Icon name={dark ? 'sun' : 'moon'} size={20} />
    </button>
  );
}
