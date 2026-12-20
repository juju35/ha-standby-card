// The mock home of the screenshots and animations: six power sensors, each beside the switch of its smart plug on the
// same device (TV and soundbar, game console, desktop PC, internet box, coffee machine, a desk lamp in use), the home's
// power with the recorder's hourly statistics of the last 24 hours, and a night cut-off switch. The clock is fixed
// (Sunday 20 December 2026, 15:30), so that a capture only changes when the card does. Neutral names only.
const NOW = new Date(2026, 11, 20, 15, 30).getTime();
const HOUR = 3.6e6;
const st = (entity_id, state, attributes = {}) => ({ entity_id, state, attributes, last_changed: "2026-12-20T10:00:00Z" });

// The devices: [key, name, area, icon, keep] and their power (W) in each scene.
const DEVICES = [
  ["tv", "TV and soundbar", "living_room", "mdi:television", false],
  ["console", "Game console", "living_room", "mdi:gamepad-variant", false],
  ["pc", "Desktop PC and screens", "office", "mdi:monitor", false],
  ["box", "Internet box and Wi-Fi", "office", "mdi:router-wireless", true],
  ["coffee", "Coffee machine", "kitchen", "mdi:coffee-maker", false],
  ["lamp", "Desk lamp", "office", "mdi:desk-lamp", false],
];
// The devices' icons, which the card itself does not name.
export const ICONS = DEVICES.map((d) => d[3]);
// `scene`: high (103 W on standby, the lamp in use), low (the box and two small lights), zero (everything off).
const SCENES = {
  high: { tv: 38, console: 24, pc: 18, box: 14, coffee: 9, lamp: 62 },
  low: { tv: 2.4, console: 0, pc: 0, box: 14, coffee: 1.6, lamp: 0 },
  zero: { tv: 0, console: 0, pc: 0, box: 0, coffee: 0, lamp: 0 },
};
// The home's power, each hour of the last day: low at night, peaks at breakfast and in the evening.
const POWER = [520, 380, 300, 220, 160, 148, 142, 141, 143, 146, 210, 640, 780, 410, 360, 420, 380, 520, 860, 1240, 980, 760, 610, 430];

export const pageScript = () => `(() => {
  const N = ${NOW};
  const R = Date;
  window.Date = class extends R {
    constructor(...a) { super(...(a.length ? a : [N])); }
    static now() { return N; }
  };
  window.__ws = async function (msg) {
    return msg.type === "recorder/statistics_during_period" ? (this.__ws?.stats ?? null) : null;
  };
})();`;

export const setup = (s) => {
  const v = SCENES[s.scene];
  const states = {};
  const entities = {};
  for (const [key, name, area, icon] of DEVICES) {
    states[`sensor.${key}_power`] = st(`sensor.${key}_power`, String(v[key]), { device_class: "power", unit_of_measurement: "W", friendly_name: `${name} power` });
    states[`switch.${key}_plug`] = st(`switch.${key}_plug`, v[key] > 0 ? "on" : "off", { friendly_name: `${name} plug`, icon });
    entities[`sensor.${key}_power`] = { entity_id: `sensor.${key}_power`, platform: "mock", device_id: `dev_${key}` };
    entities[`switch.${key}_plug`] = { entity_id: `switch.${key}_plug`, platform: "mock", device_id: `dev_${key}` };
  }
  states["sensor.home_power"] = st("sensor.home_power", "640", { device_class: "power", unit_of_measurement: "W", friendly_name: "Home power" });
  states["input_boolean.standby_night"] = st("input_boolean.standby_night", "on", { friendly_name: "Standby off at night" });
  const devices = Object.fromEntries(DEVICES.map(([key, , area]) => [`dev_${key}`, { area_id: area }]));
  const start = Math.floor(NOW / HOUR) * HOUR - 24 * HOUR;
  const rows = POWER.map((mean, i) => ({ start: start + i * HOUR, mean }));
  return {
    hass: {
      language: "en",
      locale: { language: "en" },
      config: { currency: "EUR", time_zone: "Europe/Paris" },
      areas: { living_room: { area_id: "living_room", name: "Living room" }, office: { area_id: "office", name: "Office" }, kitchen: { area_id: "kitchen", name: "Kitchen" } },
      devices,
      entities,
      states,
      __ws: { stats: { "sensor.home_power": rows } },
    },
    config: {
      total: "sensor.home_power",
      night: "input_boolean.standby_night",
      devices: DEVICES.map(([key, name, , icon, keep]) => ({ entity: `sensor.${key}_power`, name, icon, ...(keep ? { keep } : {}) })),
      ...s.config,
    },
    open: s.open,
  };
};
