export const TEN15_THEME_OPTIONS = [
  ['light', 'Light'],
  ['dark', 'Dark'],
  ['sanctuary', 'Sanctuary'],
  ['holiday', 'Holiday']
] as const;

export type Ten15Theme = (typeof TEN15_THEME_OPTIONS)[number][0];

const THEME_STORAGE_KEY = 'ten15-theme';
const THEME_COLORS: Record<Ten15Theme, string> = {
  light: '#fbfbfd',
  dark: '#000000',
  sanctuary: '#fffaf1',
  holiday: '#07120d'
};

export function isTen15Theme(value: unknown): value is Ten15Theme {
  return typeof value === 'string' && TEN15_THEME_OPTIONS.some(([theme]) => theme === value);
}

export function loadTen15Theme(): Ten15Theme {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isTen15Theme(stored) ? stored : 'light';
  } catch {
    return 'light';
  }
}

export function applyTen15Theme(theme: Ten15Theme): void {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme === 'dark' || theme === 'holiday' ? 'dark' : 'light';
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.setAttribute('content', THEME_COLORS[theme]));
}

function writeStoredTheme(theme: Ten15Theme): boolean {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    return true;
  } catch {
    return false;
  }
}

export function saveTen15Theme(theme: Ten15Theme): void {
  writeStoredTheme(theme);
  applyTen15Theme(theme);
}
