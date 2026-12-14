import { type Theme } from '../../context/ThemeContext';
import { useTheme } from '../../context/useTheme';

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();

  return (
    <label className="inline-flex h-9 items-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-border-strong)]">
      <span className="sr-only">Theme</span>
      <select
        aria-label="Choose theme"
        value={theme}
        onChange={(event) => setTheme(event.target.value as Theme)}
        className="cursor-pointer appearance-none border-0 bg-transparent pr-1 text-xs font-semibold text-[var(--color-text-primary)] outline-none"
      >
        <option value="dark">🌙 Dark</option>
        <option value="normal">☀️ Normal</option>
      </select>
    </label>
  );
}
