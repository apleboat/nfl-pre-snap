import { useSyncExternalStore } from "react";
import { languages, type Language } from "./request-code";

const key = "docs-language";
const listeners = new Set<() => void>();
/** Keeps the choice for this visit when the browser blocks storage. */
let picked: Language | undefined;

function read(): Language {
  if (picked) return picked;
  try {
    const saved = localStorage.getItem(key) as Language;
    if (languages.includes(saved)) return saved;
  } catch { /* Storage is blocked. */ }
  return "curl";
}

function pick(language: Language) {
  picked = language;
  try { localStorage.setItem(key, language); } catch { /* Storage is blocked. */ }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** The code language, shared by every example and remembered between pages and visits. */
export function useLanguage() {
  return [useSyncExternalStore(subscribe, read, () => "curl" as const), pick] as const;
}
