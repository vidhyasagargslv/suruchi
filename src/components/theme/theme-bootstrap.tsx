import { themeStorageKey } from "./preferences";

const bootstrap = `(()=>{try{const theme=localStorage.getItem(${JSON.stringify(themeStorageKey)});if(theme==="light"||theme==="dark")document.documentElement.dataset.theme=theme}catch{}})();`;

export function ThemeBootstrap({ nonce }: { nonce?: string }) {
  // Keep this synchronous and before the body so a persisted override paints
  // correctly on the first frame. The system default works without JavaScript.
  return <script nonce={nonce} dangerouslySetInnerHTML={{ __html: bootstrap }} />;
}
