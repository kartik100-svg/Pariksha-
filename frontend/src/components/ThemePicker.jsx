import { useEffect, useState } from "react";

const themes = ["emerald", "sunset", "violet"];

function ThemePicker() {
  const [accent, setAccent] = useState(() => {
    try {
      return localStorage.getItem("accent") || "emerald";
    } catch {
      return "emerald";
    }
  });

  useEffect(() => {
    document.documentElement.dataset.accent = accent;
    try {
      localStorage.setItem("accent", accent);
    } catch {
      // The theme still applies for this visit.
    }
  }, [accent]);

  return (
    <div className="theme-picker">
      {themes.map((name) => (
        <button
          key={name}
          type="button"
          className={`theme-dot ${name}`}
          aria-label={`${name} theme`}
          aria-pressed={accent === name}
          onClick={() => setAccent(name)}
        />
      ))}
    </div>
  );
}

export default ThemePicker;