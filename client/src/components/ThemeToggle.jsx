import { useState } from 'react';
import { savedTheme, saveTheme } from '../utils/theme.js';
import Icon from './Icon.jsx';

export default function ThemeToggle() {
  const [theme, setTheme] = useState(savedTheme);
  const dark = theme === 'dark';
  const next = dark ? 'light' : 'dark';
  const label = `Use ${next} theme`;
  return (
    <button className="secondary theme-toggle" aria-label={label} title={label} onClick={() => {
      saveTheme(next);
      setTheme(next);
    }}>
      <Icon name={dark ? 'sun' : 'moon'} size={20} />
    </button>
  );
}
