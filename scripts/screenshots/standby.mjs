// Renders the standby cards with the mock home and saves the README screenshots.
// Usage: npm install && npm run build && node scripts/screenshots/standby.mjs
import { pair, shoot } from "./harness.mjs";
import { ICONS, pageScript, setup } from "./mock.mjs";

// Stills: animations: false holds the standby lights still, so a capture only changes when the card does.
const still = (file, s) => pair(file, { ...s, config: { animations: false, ...s.config } });
const scenes = ["high", "low", "zero"].flatMap((scene) => still(scene, { scene }));
await shoot({
  prefix: "standby",
  tag: "standby-card",
  shots: [...scenes, ...still("day", { scene: "high", open: ".fold" }), ...still("narrow", { scene: "high", width: 300 })],
  setup,
  icons: ICONS,
  ws: pageScript(),
});
await shoot({
  prefix: "standby-mini",
  tag: "standby-mini-card",
  shots: [...still("high", { scene: "high" }), ...still("zero", { scene: "zero" }), ...still("zoom", { scene: "high", open: ".zoom" })],
  setup,
  icons: ICONS,
  ws: pageScript(),
});
