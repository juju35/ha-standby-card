// ── Standby ──────────────────────────────────────────────────────────────────
// Below this power (W) a device is off, not on standby.
export const SB_IDLE = 0.5;
// The hours of a year: a steady watt costs 8.76 kWh a year.
export const SB_YEAR_H = 8760;

// A power reading in watts (a kW sensor converted), null when the entity is missing, unavailable or not a number.
export const sbWatts = (st) => {
  if (!st || ["unavailable", "unknown", ""].includes(st.state)) return null;
  const v = Number(st.state);
  if (!Number.isFinite(v)) return null;
  return String(st.attributes?.unit_of_measurement || "W").toLowerCase() === "kw" ? v * 1000 : v;
};

// The area of an entity: its own, else its device's.
export const sbAreaOf = (hass, id) => {
  const e = hass.entities?.[id];
  return e?.area_id || hass.devices?.[e?.device_id]?.area_id || null;
};

// Hidden entities and config / diagnostic ones are never picked up.
const sbShown = (hass, id) => {
  const e = hass.entities?.[id];
  return !(e?.hidden || e?.hidden_by || e?.entity_category);
};

// The switch of the same device as `id` (a smart plug's relay beside its power sensor), if there is one.
export const sbSwitchOf = (hass, id) => {
  const dev = hass.entities?.[id]?.device_id;
  if (!dev) return undefined;
  return Object.keys(hass.entities || {}).find((s) => s.startsWith("switch.") && hass.entities[s].device_id === dev && sbShown(hass, s) && hass.states?.[s]);
};

// The devices to watch: `devices` (power sensors, or { entity, name, icon, switch, keep }), else every power sensor
// (in `area` when set) but the home's `total`. Only the devices listed in `devices` get a switch (theirs, else the one
// of their device): a fridge or a router found by itself is never turned off.
export const sbDevices = (hass, c) => {
  const list = Array.isArray(c.devices) ? c.devices : c.devices ? [c.devices] : null;
  const picked = list
    ? list.map((d) => (typeof d === "string" ? { entity: d } : d)).filter((d) => d?.entity)
    : Object.keys(hass.states || {})
        .filter((id) => id.startsWith("sensor.") && id !== c.total && hass.states[id].attributes?.device_class === "power" && sbShown(hass, id))
        .filter((id) => !c.area || sbAreaOf(hass, id) === c.area)
        .sort()
        .map((entity) => ({ entity }));
  if (!list) return picked;
  return picked.map((d) => ({ ...d, switch: d.switch === false ? undefined : d.switch || sbSwitchOf(hass, d.entity) }));
};

// The price of a kWh: `price_entity`'s state when it reads a number, else `price`.
export const sbPrice = (hass, c) => {
  const v = Number(hass.states?.[c.price_entity]?.state);
  if (c.price_entity && Number.isFinite(v)) return v;
  const p = Number(c.price);
  return Number.isFinite(p) ? p : 0.25;
};

// The baseload of a day of hourly means (W): its lowest hour, what never stops.
export const sbBaseload = (rows) => (rows.length ? Math.min(...rows.map((r) => r.w)) : null);

// The wall behind the whole banner (full width): a light wall and its baseboard, darker by night.
export const sbWall = (night) => {
  const [board, line] = night ? ["#3a3f4b", "#2e333d"] : ["#e2d7c8", "#d2c6b6"];
  return `<rect y="74" width="380" height="6" fill="${board}"/><rect y="74" width="380" height="1" fill="${line}"/>`;
};

const sbLed = (x, y, c, r) => `<circle class="led" cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const sbGlow = (x, y, r, c, o, uid) => `<circle class="glow" cx="${x}" cy="${y}" r="${r}" fill="url(#sb${uid}g${c.slice(1)})" opacity="${o}"/>`;

// The living room seen from the front: a TV cabinet, the TV switched off, the soundbar, a console, the internet box, a
// power strip on the floor, a plant and a smart plug. `lit`: their standby lights are on (red, orange, blue, green), a
// soft halo around them by night; `animate`: they pulse slowly. Its floor at y 80, 230 wide.
export const sbScene = ({ night, lit, animate, uid }) => {
  const grad = (id, a, b) => `<linearGradient id="sb${uid}${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  const halo = (c) => `<radialGradient id="sb${uid}g${c.slice(1)}"><stop offset="0" stop-color="${c}" stop-opacity="1"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
  const defs = `<defs>${grad("w", "#a5784e", "#86603c")}${grad("s", "#1a1e26", "#0d1016")}<linearGradient id="sb${uid}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>${["#ff3b30", "#3aa0ff", "#ff5a4a"].map(halo).join("")}</defs>`;
  let b = "";
  // a framed print on the wall
  b += '<rect x="8" y="22" width="26" height="20" rx="1" fill="#f4efe6" stroke="#b9a58a" stroke-width="1.4"/><path d="M11 38 L18 30 L23 34 L27 28 L31 38 Z" fill="#9fb8a6"/><circle cx="27" cy="27" r="2" fill="#e8c46a"/>';
  // the wall socket and its smart plug
  b += '<rect x="214" y="60" width="9" height="9" rx="1.4" fill="#fbfaf7" stroke="#c9bca8" stroke-width=".7"/><rect x="214.6" y="61.6" width="7.8" height="7.8" rx="1.6" fill="#fff" stroke="#b9bfc8" stroke-width=".6"/>';
  // the TV cabinet: two doors, a drawer, its feet on the floor
  b += `<rect x="38" y="59" width="150" height="18" rx="1.2" fill="url(#sb${uid}w)"/><rect x="38" y="59" width="150" height="1.6" fill="#b88a5c"/>`;
  b += '<path d="M88 60.6 V77 M138 60.6 V77" stroke="#6e4f31" stroke-width=".7"/><rect x="104" y="66" width="18" height="1.2" rx=".6" fill="#d8c3a5"/><rect x="58" y="68" width="10" height="1.2" rx=".6" fill="#d8c3a5"/><rect x="158" y="68" width="10" height="1.2" rx=".6" fill="#d8c3a5"/>';
  b += '<rect x="42" y="77" width="3" height="3" fill="#5a412a"/><rect x="181" y="77" width="3" height="3" fill="#5a412a"/>';
  // the TV on its foot, switched off: a dark glass and its reflection
  b += `<rect x="66" y="21" width="96" height="34" rx="1.6" fill="#22262e"/><rect x="68" y="23" width="92" height="30" fill="url(#sb${uid}s)"/><path d="M68 23 H112 L92 53 H68 Z" fill="url(#sb${uid}r)"/>`;
  b += '<path d="M106 55 L102 59 H126 L122 55 Z" fill="#2b2f37"/>';
  // the soundbar, the console and the internet box on the cabinet
  b += '<rect x="80" y="55.6" width="68" height="3.2" rx="1.6" fill="#30343c"/>';
  b += '<rect x="44" y="41" width="9" height="18" rx="1.2" fill="#eef0f3" stroke="#c7ccd4" stroke-width=".6"/><rect x="45" y="43" width="7" height=".6" fill="#c7ccd4"/>';
  b += '<rect x="168" y="50" width="16" height="9" rx="1.4" fill="#f1f2f4" stroke="#c7ccd4" stroke-width=".6"/><path d="M171 50 V45 M181 50 V46" stroke="#9aa1ab" stroke-width=".8"/>';
  // the power strip on the floor, its cables up to the cabinet
  b += '<path d="M60 77 C60 79 64 78.6 70 78.6 M114 77 C114 78.6 108 78.8 104 78.8 M176 59 C192 61 194 76 110 78.4" stroke="#2c2f35" stroke-width=".9" fill="none"/>';
  b += '<rect x="70" y="77" width="34" height="3" rx="1.4" fill="#f6f6f4" stroke="#c9ccd1" stroke-width=".6"/><rect x="76" y="78" width="4" height="1.2" rx=".5" fill="#3a3d43"/><rect x="84" y="78" width="4" height="1.2" rx=".5" fill="#3a3d43"/><rect x="92" y="78" width="4" height="1.2" rx=".5" fill="#3a3d43"/>';
  // a plant in its pot
  b += '<path d="M196 80 H208 L206.4 68 H197.6 Z" fill="#c4703e"/><path d="M202 68 q-6 -6 -9 -14 q7 4 9 12 M202 68 q5 -8 6 -16 q2 9 -4 16 M202 68 q0 -9 -2 -18 q5 7 3 18" fill="#5f9a3a"/>';
  // the room (dimmed by night by the stylesheet), then the lights left on
  b = `${defs}<g class="base">${b}</g>`;
  if (!lit) return `${b}<g fill="#5b616c"><circle cx="158.6" cy="51.6" r="1"/><circle cx="72.9" cy="78.5" r=".8"/></g>`;
  let g = sbLed(158.6, 51.6, "#ff3b30", 1.4) + sbLed(146, 57.2, "#ff8a1c", 0.55) + sbLed(48.5, 56.5, "#3aa0ff", 1);
  g += sbLed(172, 55, "#35c759", 0.55) + sbLed(175, 55, "#35c759", 0.55) + sbLed(178, 55, "#f2c230", 0.55) + sbLed(72.9, 78.5, "#d64545", 1) + sbLed(218.5, 64.6, "#35c759", 0.7);
  if (night) g = sbGlow(158.6, 51.6, 7, "#ff3b30", 0.6, uid) + sbGlow(48.5, 56.5, 5.5, "#3aa0ff", 0.55, uid) + sbGlow(72.9, 78.5, 5.5, "#ff5a4a", 0.55, uid) + g;
  return `${b}<g class="lit${animate ? " pulse" : ""}">${g}</g>`;
};
