import { useEffect, useState } from 'react';

const getStoredTheme = () => localStorage.getItem('portal-theme') || 'light';

export default function ThemeToggle({ compact = false, className = '' }) {
  const [theme, setTheme] = useState(getStoredTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('portal-theme', theme);
    window.dispatchEvent(new CustomEvent('portal-theme-change', { detail: theme }));
  }, [theme]);

  useEffect(() => {
    const syncTheme = (event) => {
      const nextTheme = event instanceof CustomEvent ? event.detail : getStoredTheme();
      setTheme(nextTheme === 'dark' ? 'dark' : 'light');
    };

    const syncStorage = (event) => {
      if (event.key === 'portal-theme') syncTheme(event);
    };

    window.addEventListener('portal-theme-change', syncTheme);
    window.addEventListener('storage', syncStorage);
    return () => {
      window.removeEventListener('portal-theme-change', syncTheme);
      window.removeEventListener('storage', syncStorage);
    };
  }, []);

  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      className={`${compact ? 'theme-toggle theme-toggle--compact' : 'theme-toggle'} ${className}`.trim()}
      data-label={isDark ? 'Modo claro' : 'Modo oscuro'}
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      aria-label={isDark ? 'Activar modo claro' : 'Activar modo oscuro'}
      aria-pressed={isDark}
      title={isDark ? 'Modo claro' : 'Modo oscuro'}
    >
      <span className="theme-toggle__icon" aria-hidden="true">
        {isDark ? (
          <svg viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.66 6.34l1.41-1.41" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24">
            <path d="M20.5 14.3A8.5 8.5 0 0 1 9.7 3.5 8.5 8.5 0 1 0 20.5 14.3Z" />
          </svg>
        )}
      </span>
      {!compact && <span className="theme-toggle__text">{isDark ? 'Modo claro' : 'Modo oscuro'}</span>}
    </button>
  );
}
