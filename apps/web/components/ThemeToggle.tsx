"use client";
import { useEffect, useState } from "react";

const gelap = () => {
  const t = document.documentElement.dataset.theme;
  return t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
};

export function ThemeToggle() {
  const [dark, setDark] = useState<boolean | null>(null);
  useEffect(() => {
    setDark(gelap());
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const f = () => setDark(gelap());
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);
  return (
    <button type="button" data-testid="tema" aria-label="Ganti tema terang atau gelap" onClick={() => {
      const t = gelap() ? "light" : "dark";
      document.documentElement.dataset.theme = t;
      try { localStorage.setItem("lsk-theme", t); } catch { /* abaikan */ }
      setDark(t === "dark");
    }}>{dark === null ? "Tema" : dark ? "☀️ Terang" : "🌙 Gelap"}</button>
  );
}
