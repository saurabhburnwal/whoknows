import assert from 'node:assert/strict';
import test, { afterEach } from 'node:test';
import { savedTheme, saveTheme } from '../src/utils/theme.js';

function browser(storage) {
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
  globalThis.document = { documentElement: { dataset: {} } };
  return document.documentElement.dataset;
}

afterEach(() => {
  delete globalThis.localStorage;
  delete globalThis.document;
});

test('follows the device until a theme is picked, then remembers it', () => {
  const values = new Map();
  const dataset = browser({ getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) });
  assert.equal(savedTheme(), null);
  saveTheme('dark');
  assert.equal(dataset.theme, 'dark');
  assert.equal(savedTheme(), 'dark');
  values.set('theme', 'purple');
  assert.equal(savedTheme(), null);
});

test('still switches the theme when the browser blocks storage', () => {
  const blocked = () => { throw new Error('blocked'); };
  const dataset = browser({ getItem: blocked, setItem: blocked });
  assert.equal(savedTheme(), null);
  saveTheme('light');
  assert.equal(dataset.theme, 'light');
});
