export type Theme = 'system' | 'light' | 'dark';

const KEY = 'nikkowrite_theme'; // also read by the inline script in index.html

export function loadTheme(): Theme {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // storage blocked
  }
  return 'system';
}

export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  if (theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = theme;
  document
    .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
    .forEach((meta) => {
      const own = meta.media.includes('dark') ? '#161618' : '#f4f4f6';
      meta.content = theme === 'system' ? own : theme === 'dark' ? '#161618' : '#f4f4f6';
    });
  try {
    if (theme === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, theme);
  } catch {
    // storage blocked: the choice lasts for this visit
  }
}
