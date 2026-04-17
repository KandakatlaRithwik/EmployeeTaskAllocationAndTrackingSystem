import { useTheme } from "../App";

export default function ThemeToggle({ style, className }) {
  const { theme, toggleTheme } = useTheme();
  return (
    <button
      onClick={toggleTheme}
      title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
      className={className || "btnIcon"}
      style={{ fontSize: 16, minWidth: 36, ...style }}
    >
      {theme === "dark" ? "☀️" : "🌙"}
    </button>
  );
}
