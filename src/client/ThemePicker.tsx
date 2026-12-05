import { useEffect, useState } from 'react';
import { TEN15_THEME_OPTIONS, applyTen15Theme, isTen15Theme, loadTen15Theme, saveTen15Theme, type Ten15Theme } from './theme';

export function ThemePicker({ floating = false }: { floating?: boolean }) {
  const [theme, setTheme] = useState<Ten15Theme>(() => loadTen15Theme());

  useEffect(() => {
    applyTen15Theme(theme);
  }, [theme]);

  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === 'ten15-theme') setTheme(loadTen15Theme());
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  return (
    <select
      aria-label="Theme"
      className={floating ? 'theme-picker floating-theme-picker' : 'theme-picker'}
      value={theme}
      onChange={(event) => {
        const next = event.target.value;
        if (!isTen15Theme(next)) return;
        setTheme(next);
        saveTen15Theme(next);
      }}
    >
      {TEN15_THEME_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select>
  );
}
