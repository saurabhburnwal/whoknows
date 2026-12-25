const key = 'theme';

// Storage can be blocked by the browser. The theme then follows the system.
export function savedTheme() {
  try {
    const value = localStorage.getItem(key);
    return value === 'dark' || value === 'light' ? value : null;
  } catch {
    return null;
  }
}

export function saveTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(key, theme);
  } catch {
    // The choice still lasts until the page is closed.
  }
}
