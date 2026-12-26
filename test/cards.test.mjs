import assert from "node:assert/strict";
import { test } from "node:test";
import { makeHass } from "./hass.mjs";
import { fakeNode, load } from "./load.mjs";

// Sunday 20 December 2026, 15:30 in Paris (14:30 UTC).
const NOW = new Date("2026-12-20T14:30:00Z").getTime();
const HOUR = 3.6e6;
const sb = load({ now: NOW });
const { cards } = sb;
const json = (v) => JSON.parse(JSON.stringify(v));
const flush = () => new Promise((r) => setTimeout(r, 0));

const make = (tag, config, hass = makeHass()) => {
  const card = new cards[tag]();
  card.attachShadow();
  const nodes = {};
  // No <ha-card> yet at each draw: the whole card is written, for the tests to read.
  card.shadowRoot.querySelector = (s) => (s === "ha-card" ? null : (nodes[s] ||= fakeNode()));
  card.setConfig({ type: `custom:${tag}`, ...config });
  card.hass = hass;
  return card;
};
const html = (card) => card.shadowRoot.innerHTML;
const TOTAL = { total: "sensor.home_power" };
// The last 24 hours of the home's power, in kW (the sensor's unit): 0.141 kW at the lowest.
const ROWS = Array.from({ length: 24 }, (_, i) => ({ start: NOW - (24 - i) * HOUR, mean: i === 6 ? 0.141 : 0.4 + (i % 5) * 0.1 }));

test("both cards are registered, with their editors and a picker entry", () => {
  for (const tag of ["standby-card", "standby-mini-card"]) {
    assert.ok(sb.customElements.get(tag), tag);
    assert.ok(sb.customElements.get(`${tag}-editor`), `${tag}-editor`);
  }
  assert.deepEqual(json(sb.window.customCards.map((c) => c.type)), ["standby-card", "standby-mini-card"]);
  assert.ok(sb.window.customCards.every((c) => c.preview === true));
});

test("power readings: watts, kW converted, unavailable as null", () => {
  const h = makeHass();
  assert.equal(sb.sbWatts(h.states["sensor.tv_power"]), 38);
  assert.equal(sb.sbWatts(h.states["sensor.box_power"]), 14);
  assert.equal(sb.sbWatts({ state: "unavailable" }), null);
  assert.equal(sb.sbWatts({ state: "abc" }), null);
  assert.equal(sb.sbBaseload([{ w: 300 }, { w: 141 }, { w: 800 }]), 141);
  assert.equal(sb.sbBaseload([]), null);
});

test("discovery: the power sensors but the total and diagnostic ones, none with a switch; listed ones get their plug's", () => {
  const h = makeHass();
  const ids = (c) => json(sb.sbDevices(h, c));
  assert.deepEqual(ids(TOTAL), [
    { entity: "sensor.box_power" },
    { entity: "sensor.console_power" },
    { entity: "sensor.lamp_power" },
    { entity: "sensor.tv_power" },
  ]);
  assert.deepEqual(ids({ area: "living_room" }).map((d) => d.entity), ["sensor.console_power", "sensor.tv_power"], "an area");
  // `devices` wins; a switch given, or none with `switch: false`.
  assert.deepEqual(ids({ devices: ["sensor.tv_power", { entity: "sensor.box_power", keep: true, switch: false }, {}] }), [
    { entity: "sensor.tv_power", switch: "switch.tv_plug" },
    { entity: "sensor.box_power", keep: true },
  ]);
});

test("the price: its entity's state, else `price`, else 0.25", () => {
  const h = makeHass();
  assert.equal(sb.sbPrice(h, { price_entity: "sensor.price", price: 0.3 }), 0.2016);
  assert.equal(sb.sbPrice(h, { price_entity: "sensor.missing", price: 0.3 }), 0.3);
  assert.equal(sb.sbPrice(h, {}), 0.25);
});

test("full card: high standby, the figures, the devices ranked by power, the lamp in use left out", () => {
  const card = make("standby-card", { ...TOTAL, devices: ["sensor.tv_power", "sensor.console_power", { entity: "sensor.box_power", name: "Box", keep: true }, "sensor.lamp_power"] });
  const out = html(card);
  // 38 + 24 + 14 = 76 W: under 100 W.
  assert.match(out, /<ha-card class="lvl-low">/);
  assert.match(out, /76 W at rest/);
  assert.match(out, /class="bpt">Low standby</);
  assert.match(out, /class="sv">€166</, "76 W × 8.76 h × 0.25 €");
  assert.match(out, /666 kWh/);
  assert.match(out, /1 in use/);
  const order = [...out.matchAll(/class="dn">([^<]+)</g)].map((m) => m[1]);
  assert.deepEqual(order, ["TV", "Console", "Box"]);
  assert.match(out, /dv k-alert" data-id="sensor.tv_power"/, "38 W: among the big ones");
  assert.match(out, /dv k-active" data-id="sensor.console_power"/);
  assert.match(out, /dv k-idle" data-id="sensor.box_power"/, "kept on");
  assert.match(out, /Office · Always on/);
  assert.match(out, /€83\/yr/);
  assert.match(out, /data-act="off"/);
  assert.doesNotMatch(out, /data-act="night"/, "no night switch set");
  // The turn-off button: the plugs on standby, never one kept on.
  const high = make("standby-card", { ...TOTAL, high_standby: 50, devices: ["sensor.tv_power", "sensor.console_power", { entity: "sensor.box_power", keep: true }] });
  assert.match(html(high), /lvl-high/);
  assert.deepEqual(json(high._items.off.map((d) => d.id)), ["switch.tv_plug", "switch.console_plug"]);
  // Found by itself, a device is never turned off: no button.
  assert.doesNotMatch(html(make("standby-card", TOTAL)), /data-act="off"/);
});

test("states: nothing on standby, unavailable, no device", () => {
  const zero = make("standby-card", { devices: ["sensor.tv_power"] }, makeHass({ tv: 0 }));
  assert.match(html(zero), /lvl-zero/);
  assert.match(html(zero), /Nothing on standby/);
  assert.match(html(zero), /Nothing is on standby right now/);
  assert.match(html(zero), /class="sv">0 W</);
  const off = make("standby-card", { devices: ["sensor.tv_power"] }, makeHass({ tv: "unavailable" }));
  assert.match(html(off), /lvl-offline/);
  const none = make("standby-card", { area: "kitchen" });
  assert.match(html(none), /lvl-none/);
  assert.match(html(none), /Set `devices`, or an `area`/);
  // `standby_max`: the lamp's 62 W counted as standby.
  const max = make("standby-card", { devices: ["sensor.lamp_power"], standby_max: 80 });
  assert.match(html(max), /62 W at rest/);
});

test("the home's power: fetched once an hour, the share of the bill, the 24-hour section folded and unfolded", async () => {
  const h = makeHass({ rows: ROWS });
  const card = make("standby-card", { ...TOTAL, devices: ["sensor.tv_power", "sensor.console_power"] }, h);
  await flush();
  assert.equal(h.ws.length, 1);
  assert.equal(h.ws[0].statistic_ids[0], "sensor.home_power");
  card.hass = h;
  assert.equal(h.ws.length, 1, "not again within the hour");
  const out = html(card);
  assert.match(out, /Baseload 141 W/, "kW read in W");
  assert.match(out, /class="sl">Of the bill</);
  assert.match(out, /aria-expanded="false"/);
  assert.doesNotMatch(out, /class="chart"/, "folded by default");
  card._setOpen(true);
  assert.match(html(card), /aria-expanded="true"/);
  assert.match(html(card), /mdi:chevron-down/);
  assert.match(html(card), /class="chart"/);
  // Times in Home Assistant's zone: the first hour is 15:30 the day before in Paris, so 15:30 − 24 h → 15:30.
  assert.match(html(card), /<span>15:30<\/span>/);
  // A click elsewhere folds it; so does leaving the page.
  card._onFold({ composedPath: () => [] });
  assert.match(html(card), /aria-expanded="false"/);
  card._setOpen(true);
  card.disconnectedCallback();
  card.hass = h;
  assert.match(html(card), /aria-expanded="false"/);
  // No total: no section, nothing fetched.
  const h2 = makeHass({ rows: ROWS });
  const bare = make("standby-card", { devices: ["sensor.tv_power"] }, h2);
  assert.doesNotMatch(html(bare), /class="fold"/);
  assert.equal(h2.ws.length, 0);
});

test("the buttons: the plugs turned off once confirmed, the night switch toggled or the night script run", () => {
  const h = makeHass();
  const card = make("standby-card", { devices: ["sensor.tv_power"], night: "input_boolean.night" }, h);
  assert.match(html(card), /data-act="night" aria-pressed="false"/);
  const buttons = {};
  card.shadowRoot.querySelectorAll = (s) => (s === ".act" ? ["off", "night"].map((act) => (buttons[act] = { ...fakeNode(), dataset: { act } })) : []);
  card._bindAfter(card.shadowRoot);
  buttons.off.listeners.click();
  assert.equal(h.calls.length, 0, "asked first");
  assert.match(html(card), /class="pop" role="dialog"[\s\S]*<li>TV<\/li>[\s\S]*data-act="confirm"/);
  card._bindAfter(card.shadowRoot);
  card.shadowRoot.querySelectorAll = (s) => (s === ".act" ? ["confirm", "cancel"].map((act) => (buttons[act] = { ...fakeNode(), dataset: { act } })) : []);
  card._bindAfter(card.shadowRoot);
  buttons.confirm.listeners.click();
  assert.doesNotMatch(html(card), /class="pop"/, "closed once done");
  buttons.night.listeners.click();
  assert.deepEqual(json(h.calls), [
    ["homeassistant", "turn_off", { entity_id: ["switch.tv_plug"] }],
    ["homeassistant", "toggle", { entity_id: "input_boolean.night" }],
  ]);
  const h2 = makeHass();
  const script = make("standby-card", { devices: ["sensor.tv_power"], night: "script.night_off" }, h2);
  assert.doesNotMatch(html(script), /aria-pressed/);
  script.shadowRoot.querySelectorAll = (s) => (s === ".act" ? [(buttons.s = { ...fakeNode(), dataset: { act: "night" } })] : []);
  script._bindAfter(script.shadowRoot);
  buttons.s.listeners.click();
  assert.deepEqual(json(h2.calls), [["script", "turn_on", { entity_id: "script.night_off" }]]);
  assert.doesNotMatch(html(make("standby-card", { devices: ["sensor.tv_power"], night: "input_boolean.night", show_actions: false })), /class="acts"/);
});

test("names, icons and titles are escaped", () => {
  const card = make("standby-card", { title: "<b>x</b>", devices: [{ entity: "sensor.tv_power", name: '<img src=x onerror="1">', icon: '"><b>' }] });
  const out = html(card);
  assert.doesNotMatch(out, /<b>x<\/b>|<img|"><b>/);
  assert.match(out, /&lt;img src=x onerror=&quot;1&quot;&gt;/);
});

test("the banner: lit while something is on standby, pulsing unless animations are off, by night by the theme", () => {
  const lit = make("standby-card", { devices: ["sensor.tv_power"] });
  assert.match(html(lit), /class="lit pulse"/);
  assert.doesNotMatch(html(lit), /banner night/);
  assert.match(html(make("standby-card", { devices: ["sensor.tv_power"], animations: false })), /class="lit"/);
  assert.doesNotMatch(html(make("standby-card", { devices: ["sensor.tv_power"] }, makeHass({ tv: 0 }))), /class="lit/);
  const dark = make("standby-card", { devices: ["sensor.tv_power"] }, makeHass({ themes: { darkMode: true } }));
  assert.match(html(dark), /banner night/);
  assert.match(html(dark), /class="glow"/);
  assert.doesNotMatch(html(make("standby-card", { devices: ["sensor.tv_power"], illustration_theme: "day" }, makeHass({ themes: { darkMode: true } }))), /banner night/);
  const plain = make("standby-card", { devices: ["sensor.tv_power"], illustration: false });
  assert.doesNotMatch(html(plain), /class="banner/);
  assert.match(html(plain), /class="pill"/);
});

test("mini card: the banner alone, then the full card zoomed in", () => {
  const card = make("standby-mini-card", { devices: ["sensor.tv_power", "sensor.console_power"] });
  const out = html(card);
  assert.match(out, /ha-card class="lvl-low bn"/);
  assert.match(out, /62 W at rest/);
  assert.doesNotMatch(out, /class="dvs"/);
  assert.equal(card.getCardSize(), 1);
  card._zoomed = true;
  card._sig = null;
  card._render();
  assert.match(html(card), /class="dvs"/);
  const none = make("standby-mini-card", { area: "kitchen" });
  assert.match(html(none), /Set `devices`/);
  const plain = make("standby-mini-card", { devices: ["sensor.tv_power"], illustration: false });
  assert.match(html(plain), /class="mini"/);
});

test("the stub config is empty: the power sensors are found by themselves", () => {
  assert.deepEqual(json(cards["standby-card"].getStubConfig()), {});
});
