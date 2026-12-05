(() => {
  const themes = {
    light: '#fbfbfd',
    dark: '#000000',
    sanctuary: '#fffaf1',
    holiday: '#07120d'
  };
  const storage = {
    read() {
      try { return window.localStorage.getItem('ten15-theme'); } catch { return null; }
    },
    write(value) {
      try { window.localStorage.setItem('ten15-theme', value); return true; } catch { return false; }
    }
  };
  let theme = 'light';
  const stored = storage.read();
  if (Object.prototype.hasOwnProperty.call(themes, stored)) theme = stored;
  const requested = new URLSearchParams(window.location.search).get('theme');
  if (Object.prototype.hasOwnProperty.call(themes, requested)) {
    theme = requested;
    storage.write(theme);
    const url = new URL(window.location.href);
    url.searchParams.delete('theme');
    window.history.replaceState(null, '', url);
  }
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme === 'dark' || theme === 'holiday' ? 'dark' : 'light';
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.setAttribute('content', themes[theme]));
})();
