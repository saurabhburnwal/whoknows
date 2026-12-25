const key = 'theme';

// Storage can be blocked by the browser. The page then starts light.
export function savedTheme() {
  try {
    return localStorage.getItem(key) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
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
