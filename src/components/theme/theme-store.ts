import { parseTheme, themeStorageKey, type ThemePreference } from "./preferences.ts";

const changeEvent = "suruchi:theme-change";
let sessionPreference: ThemePreference | undefined;

export function getServerTheme(): ThemePreference {
  return "system";
}

export function getTheme(): ThemePreference {
  try {
    return sessionPreference ?? parseTheme(window.localStorage.getItem(themeStorageKey));
  } catch {
    return sessionPreference ?? "system";
  }
}

function applyTheme(theme: ThemePreference) {
  if (theme === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}

export function setTheme(theme: ThemePreference) {
  applyTheme(theme);

  try {
    if (theme === "system") window.localStorage.removeItem(themeStorageKey);
    else window.localStorage.setItem(themeStorageKey, theme);
    sessionPreference = undefined;
  } catch {
    // Continue to work during this session when browser storage is blocked.
    sessionPreference = theme;
  }

  window.dispatchEvent(new Event(changeEvent));
}

export function subscribeToTheme(onChange: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key !== themeStorageKey && event.key !== null) return;
    sessionPreference = undefined;
    applyTheme(getTheme());
    onChange();
  }

  window.addEventListener(changeEvent, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(changeEvent, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

const darkQuery = "(prefers-color-scheme: dark)";

export function nextColorScheme() {
  const theme = getTheme();
  const dark = theme === "dark" || (theme === "system" && window.matchMedia(darkQuery).matches);
  return dark ? "light" : "dark";
}

export function subscribeToColorScheme(onChange: () => void) {
  const unsubscribe = subscribeToTheme(onChange);
  const system = window.matchMedia(darkQuery);
  system.addEventListener("change", onChange);
  return () => {
    unsubscribe();
    system.removeEventListener("change", onChange);
  };
}
