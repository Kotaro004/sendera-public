// Modo oscuro (v0.7.0): 'sendera.theme' en localStorage ('light' |
// 'dark'). Sin preferencia guardada se sigue la del sistema
// (prefers-color-scheme). El tema se aplica con data-theme en <html>;
// public/index.html lleva el mismo cálculo en línea para aplicarlo
// antes del primer pintado y no ver un destello en claro.

export type Theme = 'light' | 'dark';

const KEY = 'sendera.theme';

/** Decisión pura (testeable): lo guardado manda; si no, el sistema. */
export function pickTheme(saved: string | null, prefersDark: boolean): Theme {
  if (saved === 'dark' || saved === 'light') return saved;
  return prefersDark ? 'dark' : 'light';
}

export function getInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem(KEY);
    const prefersDark =
      typeof window !== 'undefined' &&
      !!window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;
    return pickTheme(saved, prefersDark);
  } catch {
    return 'light';
  }
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#141a21' : '#ffffff');
}

export function saveTheme(theme: Theme) {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* almacenamiento no disponible */
  }
}
