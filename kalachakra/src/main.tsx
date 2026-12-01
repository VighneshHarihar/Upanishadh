import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "@fontsource-variable/source-serif-4";
import "@fontsource-variable/source-serif-4/wght-italic.css";
import "@fontsource/tiro-devanagari-sanskrit/devanagari-400.css";
import "@fontsource/tiro-devanagari-sanskrit/latin-400.css";
import "./styles.css";
import { App } from "./App";
import { initPwa } from "./lib/pwa";
import { initStore } from "./lib/store";
import { initSync } from "./lib/sync";
import { initAlerts } from "./lib/alerts";

initPwa();
// Open the on-device SQLite database first, then draw the app.
initStore().finally(() => {
  void initSync();
  initAlerts();
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
