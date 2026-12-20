// A mock Home Assistant with a living room and an office: power sensors beside the switch of their smart plug (same
// device), a diagnostic power sensor, the home's power and a night cut-off switch. The recorder's hourly means of the
// home's power come back from callWS. The clock is the tests' (load({ now })).
const st = (entity_id, state, attributes = {}) => ({ entity_id, state, attributes, last_changed: "2026-12-20T10:00:00Z" });
const pw = (id, w, name, unit = "W") => st(id, String(w), { device_class: "power", unit_of_measurement: unit, friendly_name: name });

export const makeHass = ({ tv = 38, console = 24, box = "0.014", lamp = 62, rows = null, ...overrides } = {}) => ({
  language: "en",
  locale: { language: "en" },
  config: { currency: "EUR", time_zone: "Europe/Paris" },
  themes: { darkMode: false },
  areas: { living_room: { area_id: "living_room", name: "Living room" }, office: { area_id: "office", name: "Office" } },
  devices: { dtv: { area_id: "living_room" }, dco: { area_id: "living_room" }, dbox: { area_id: "office" }, dlamp: { area_id: "office" } },
  entities: {
    "sensor.tv_power": { platform: "shelly", device_id: "dtv" },
    "switch.tv_plug": { platform: "shelly", device_id: "dtv" },
    "switch.tv_led": { platform: "shelly", device_id: "dtv", entity_category: "config" },
    "sensor.console_power": { platform: "shelly", device_id: "dco" },
    "switch.console_plug": { platform: "shelly", device_id: "dco" },
    "sensor.box_power": { platform: "shelly", device_id: "dbox" },
    "switch.box_plug": { platform: "shelly", device_id: "dbox" },
    "sensor.lamp_power": { platform: "shelly", device_id: "dlamp" },
    "sensor.plug_internal_power": { platform: "shelly", device_id: "dtv", entity_category: "diagnostic" },
    "sensor.home_power": { platform: "linky" },
  },
  states: {
    "sensor.tv_power": pw("sensor.tv_power", tv, "TV"),
    "switch.tv_plug": st("switch.tv_plug", "on", { icon: "mdi:television" }),
    "switch.tv_led": st("switch.tv_led", "on"),
    "sensor.console_power": pw("sensor.console_power", console, "Console"),
    "switch.console_plug": st("switch.console_plug", "on"),
    "sensor.box_power": pw("sensor.box_power", box, "Internet box", "kW"),
    "switch.box_plug": st("switch.box_plug", "on"),
    "sensor.lamp_power": pw("sensor.lamp_power", lamp, "Desk lamp"),
    "sensor.plug_internal_power": pw("sensor.plug_internal_power", 1, "Plug internal"),
    "sensor.home_power": pw("sensor.home_power", 0.64, "Home", "kW"),
    "sensor.price": st("sensor.price", "0.2016", { unit_of_measurement: "EUR/kWh" }),
    "input_boolean.night": st("input_boolean.night", "off"),
    "script.night_off": st("script.night_off", "off"),
  },
  calls: [],
  ws: [],
  callService(domain, service, data) {
    this.calls.push([domain, service, data]);
  },
  callWS(msg) {
    this.ws.push(msg);
    return Promise.resolve(rows ? { [msg.statistic_ids[0]]: rows } : {});
  },
  ...overrides,
});
