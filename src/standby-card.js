/**
 * standby-card / standby-mini-card: what the home burns while nothing runs. The devices left on standby ranked by
 * power, the standby now, its cost over a year and its share of the bill, the home's power over the last 24 hours with
 * its baseload, and the buttons that turn them off.
 * https://github.com/juju35/ha-standby-card
 */

const SB_ICON = "mdi:power-standby";
const SB_HOUR = 3.6e6;
// The power at which a device on standby is ranked among the big ones (red rather than amber).
const SB_BIG = 25;
// The chart's size (its viewBox).
const SB_W = 332;
const SB_H = 70;

// The status pill's place (the same rule on every card): on the title row, right after the title, only when the whole
// title and the pill's whole label fit there; otherwise on its own line under the subtitle. When the label is still
// cut there, or the text block leaves the banner or runs over its ground strip, the pill keeps its dot alone, on the
// title row (its label stays in title and aria-label). A card of 200 px or less shows the dot alone anyway (CSS).
// A text's whole width (px, fractional), cut or not: measured by a range, which neither the ellipsis nor the box clips.
const sbTextWidth = (el) => {
  let w = 0;
  try {
    const range = el.ownerDocument.createRange();
    range.selectNodeContents(el);
    w = range.getBoundingClientRect().width;
  } catch {
    // No range (an old engine): the box's measures below.
  }
  return Math.max(w, el.scrollWidth > el.clientWidth ? el.scrollWidth : el.getBoundingClientRect().width);
};
const sbPlacePill = (head, row, ground) => {
  if (!head) return;
  head.removeAttribute("data-wrap");
  head.removeAttribute("data-dot");
  const pill = row.querySelector(":scope > .bpill, :scope > .pill");
  const text = pill?.querySelector(".bpt, .pt");
  if (!text?.getBoundingClientRect || text.getBoundingClientRect().width <= 1) return;
  const name = row.querySelector(".title");
  const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
  const title = name ? sbTextWidth(name) + gap : 0;
  if (title + pill.getBoundingClientRect().width <= row.getBoundingClientRect().width + 0.05) return;
  head.setAttribute("data-wrap", "");
  const box = row.parentElement.getBoundingClientRect();
  const frame = head.getBoundingClientRect();
  const out = ground && (box.bottom > ground.getBoundingClientRect().top + 0.5 || box.top < frame.top - 0.5);
  if (sbTextWidth(text) > text.getBoundingClientRect().width + 0.05 || out) {
    head.removeAttribute("data-wrap");
    head.setAttribute("data-dot", "");
  }
};

// The Intl formats, made once per language and options (a render formats many numbers).
const sbIntlCache = new Map();
const sbIntl = (Kind, lang, opts) => {
  const key = `${Kind.name}|${lang}|${JSON.stringify(opts)}`;
  if (!sbIntlCache.has(key)) sbIntlCache.set(key, new Kind(lang, opts));
  return sbIntlCache.get(key);
};

// ── Card ─────────────────────────────────────────────────────────────────────
class StandbyCard extends RcCard {
  static tag = "standby-card";
  static i18n = SB_I18N;
  static defaults = { illustration: true, illustration_theme: "auto", show_subtitle: true, show_actions: true, animations: true, price: 0.25, standby_max: 40, high_standby: 100 };

  // The home's power sensors are found by themselves: nothing to set.
  static getStubConfig() {
    return {};
  }

  constructor() {
    super();
    // A click anywhere else folds the 24-hour section back.
    this._onFold = (ev) => {
      if (this._open && rcOutside(this, ev)) this._setOpen(false);
      if (this._asking && rcOutside(this, ev)) this._ask(false);
    };
  }

  getCardSize() {
    return 5;
  }

  connectedCallback() {
    super.connectedCallback?.();
    this._foldWatch ??= watchOutside(this, this._onFold);
    this._foldWatch.on();
    // A new width: the status pill is fitted again (in the next frame, and only for a new width).
    if (typeof ResizeObserver !== "function") return;
    this._resize ??= new ResizeObserver((entries) => {
      const w = entries.at(-1).contentRect.width;
      if (w === this._fitWidth) return;
      this._fitWidth = w;
      cancelAnimationFrame(this._fitFrame);
      this._fitFrame = requestAnimationFrame(() => this._fitPill());
    });
    this._resize.observe(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback?.();
    this._foldWatch?.off();
    // Left (another dashboard view, a conditional card hidden): folded again.
    this._open = false;
    this._asking = false;
    this._sig = null;
    this._resize?.disconnect();
    this._fitWidth = undefined;
    if (this._fitFrame) cancelAnimationFrame(this._fitFrame);
  }

  // The confirmation before turning the standby devices off, at the top of the card.
  _ask(on) {
    this._asking = on;
    this._sig = null;
    this._render();
  }

  _confirm(m) {
    if (!this._asking || !m.off?.length) return "";
    const names = m.off.map((d) => `<li>${rcEsc(d.name)}</li>`).join("");
    return `<div class="pop" role="dialog" aria-label="${rcEsc(this._t("confirm_title"))}"><div class="pt2">${rcEsc(this._t("confirm_title"))}</div><ul>${names}</ul>
      <div class="acts"><button class="act" data-act="confirm"><ha-icon icon="mdi:power-plug-off-outline"></ha-icon><span>${rcEsc(this._t("confirm"))}</span></button><button class="act" data-act="cancel"><span>${rcEsc(this._t("cancel"))}</span></button></div></div>`;
  }

  _setOpen(open) {
    this._open = open;
    this._sig = null;
    this._render();
  }

  // The home's power, hourly means of the last 24 hours, from the recorder (a kW sensor read in W).
  async _fetch(id, hour) {
    this._busy = true;
    try {
      const r = await this._hass
        .callWS({ type: "recorder/statistics_during_period", start_time: new Date(hour - 24 * SB_HOUR).toISOString(), end_time: new Date(Date.now()).toISOString(), statistic_ids: [id], period: "hour", types: ["mean"] })
        .catch(() => null);
      const kw = String(this._hass.states[id]?.attributes?.unit_of_measurement || "").toLowerCase() === "kw";
      const rows = (r?.[id] || [])
        .map((x) => ({ start: typeof x.start === "number" ? x.start : new Date(x.start).getTime(), w: Number(x.mean) * (kw ? 1000 : 1) }))
        .filter((x) => Number.isFinite(x.w));
      this._ws = { id, hour, rows };
    } finally {
      this._busy = false;
    }
    this._sig = null;
    this._render();
  }

  _fmt(v, digits) {
    try {
      return sbIntl(Intl.NumberFormat, this._lang(), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
    } catch {
      return v.toFixed(digits);
    }
  }

  // "142 W", "1.2 kW".
  _watts(w) {
    return w >= 1000 ? `${this._fmt(w / 1000, 1)} kW` : `${this._fmt(w, w > 0 && w < 10 ? 1 : 0)} W`;
  }

  // An amount in the home's currency, without cents.
  _money(v) {
    const currency = this._hass.config?.currency || "EUR";
    try {
      return sbIntl(Intl.NumberFormat, this._lang(), { style: "currency", currency, maximumFractionDigits: 0, minimumFractionDigits: 0 }).format(v);
    } catch {
      return `${Math.round(v)} ${currency}`;
    }
  }

  _time(t) {
    try {
      const tf = this._hass.locale?.time_format;
      const cycle = tf === "12" ? { hour12: true } : tf === "language" ? {} : { hourCycle: "h23" };
      return sbIntl(Intl.DateTimeFormat, this._lang(), { hour: "2-digit", minute: "2-digit", ...cycle, timeZone: rcZone(this._hass) }).format(new Date(t));
    } catch {
      return new Date(t).toTimeString().slice(0, 5);
    }
  }

  // The devices, those on standby, their total, its cost and the state they make.
  _collect() {
    const h = this._hass;
    const c = this._config;
    // Looked for again only when the registry, the entity list or the config changes, not at every state update.
    const devices = rcMemo((this._memo ||= {}), "ids", [h.entities, h.devices, Object.keys(h.states).length, c], () => sbDevices(h, c));
    const max = Number(c.standby_max) || 40;
    const price = sbPrice(h, c);
    const list = devices.map((d) => {
      const st = h.states[d.entity];
      const w = sbWatts(st);
      const area = sbAreaOf(h, d.entity);
      const sw = d.switch ? h.states[d.switch] : undefined;
      return {
        id: d.entity,
        name: d.name || st?.attributes?.friendly_name || d.entity,
        icon: d.icon || st?.attributes?.icon || sw?.attributes?.icon || "mdi:power-plug-outline",
        area: area ? h.areas?.[area]?.name || area : "",
        keep: d.keep === true,
        switch: sw ? d.switch : undefined,
        switchOn: sw?.state === "on",
        w,
      };
    });
    const standby = list.filter((d) => d.w != null && d.w > SB_IDLE && d.w <= max).sort((a, b) => b.w - a.w || a.name.localeCompare(b.name));
    const inUse = list.filter((d) => d.w != null && d.w > max).length;
    const total = standby.reduce((s, d) => s + d.w, 0);
    let state;
    if (!list.length) state = "none";
    else if (list.every((d) => d.w == null)) state = "offline";
    else if (!standby.length) state = "zero";
    else state = total >= (Number(c.high_standby) || 100) ? "high" : "low";
    // The home's power: fetched at first, then once an hour.
    const hour = Math.floor(Date.now() / SB_HOUR) * SB_HOUR;
    const ws = this._ws;
    if (c.total && h.callWS && !this._busy && (!ws || ws.id !== c.total || ws.hour !== hour)) this._fetch(c.total, hour);
    const rows = c.total && ws?.id === c.total ? ws.rows : [];
    const mean = rows.length ? rows.reduce((s, r) => s + r.w, 0) / rows.length : null;
    const night = this._config.night ? h.states[this._config.night] : undefined;
    return {
      none: state === "none",
      state,
      name: c.title || this._t("title"),
      standby,
      inUse,
      total,
      kwh: (total * SB_YEAR_H) / 1000,
      price,
      share: mean ? Math.min(1, total / mean) : null,
      rows,
      base: sbBaseload(rows),
      off: standby.filter((d) => d.switch && d.switchOn && !d.keep).map((d) => ({ id: d.switch, name: d.name })),
      night: night ? { id: c.night, on: night.state === "on" } : null,
    };
  }

  _dark() {
    return !!this._hass.themes?.darkMode;
  }

  // The banner's night: forced by `illustration_theme`, else Home Assistant's dark theme alone.
  _night() {
    const theme = this._config.illustration_theme;
    if (theme === "night" || theme === "day") return theme === "night";
    return this._dark();
  }

  _animate() {
    if (this._config.animations === false) return false;
    try {
      return !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    } catch {
      return true;
    }
  }

  // Unique per card: the SVG ids of several cards on one page never clash.
  _id() {
    this._uid ||= Math.random().toString(36).slice(2, 8);
    return this._uid;
  }

  _status(m) {
    return this._t(`st_${m.state}`);
  }

  // "142 W at rest", "Nothing on standby".
  _sub(m) {
    if (m.none || m.state === "offline") return "";
    return m.state === "zero" ? this._t("sub_zero") : this._t("sub_rest", { w: this._watts(m.total) });
  }

  // The illustrated header: the badge (in the state's colour), the title and `sub` at the left, the TV corner at the
  // right, its standby lights on while something is on standby, the wall behind and a 10 px parquet strip.
  _banner(m, sub, pill = "") {
    const nav = this._config.navigation_path;
    const night = this._night();
    const scene = sbScene({ night, lit: m.state === "high" || m.state === "low", animate: this._animate(), uid: this._id() });
    const chip = pill ? `<span class="bpill" title="${rcEsc(pill)}" aria-label="${rcEsc(pill)}"><span class="bdot"></span><span class="bpt">${rcEsc(pill)}</span></span>` : "";
    return `
      <div class="banner${night ? " night" : ""}">
        <svg class="wall" viewBox="0 0 380 80" preserveAspectRatio="none" aria-hidden="true">${sbWall(night)}</svg>
        <div class="head${nav ? " nav" : ""}"${nav ? ' role="link" tabindex="0"' : ""}>
          <div class="badge"><ha-icon icon="${SB_ICON}"></ha-icon></div>
          <div class="tt"><div class="trow"><div class="title">${rcEsc(m.name)}</div>${chip}</div>${sub}</div>
        </div>
        <svg class="room" viewBox="0 0 230 80" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">${scene}</svg>
        <div class="ground"></div>
      </div>`;
  }

  // A pill on a line of its own leaves it for a moment to be measured: the card keeps the height it had before the
  // drawing meanwhile, or a page scrolled to its end would move up.
  _fitPill() {
    const { style } = this;
    if (style) style.minHeight = `${this._fitHeight || 0}px`;
    // The mini card's zoom button takes its room on the title's row: there before the pill is measured.
    this._addZoom?.();
    this._measurePill();
    if (!style) return;
    style.minHeight = "";
    this._fitHeight = this.offsetHeight;
  }

  // The status pill's place, on the banner and on the classic header (see sbPlacePill).
  _measurePill() {
    for (const row of this.shadowRoot?.querySelectorAll?.(".trow") || []) {
      const banner = row.closest(".banner");
      sbPlacePill(banner || row.closest(".head"), row, banner?.querySelector(".ground"));
    }
  }

  // Standby now, its cost over a year, its share of the home's use (with a `total` and its history).
  _stats(m) {
    const box = (label, value, k, sub = "") =>
      `<div class="sx${k ? ` k-${k}` : ""}"><span class="sl">${rcEsc(label)}</span><span class="sv">${rcEsc(value)}</span>${sub ? `<span class="sl">${rcEsc(sub)}</span>` : ""}</div>`;
    const k = m.state === "high" ? "active" : "";
    const out = [box(this._t("s_now"), this._watts(m.total), k), box(this._t("s_year"), this._money(m.kwh * m.price), k, `${this._fmt(m.kwh, 0)} kWh`)];
    if (m.share != null) out.push(box(this._t("s_bill"), `${this._fmt(m.share * 100, 0)} %`));
    return `<div class="stats">${out.join("")}</div>`;
  }

  // The devices on standby, the biggest first: power, a bar against the biggest, room, cost over a year.
  _rank(m) {
    const head = `<div class="sec"><span>${rcEsc(this._t("left"))}</span><span class="sr">${rcEsc(m.inUse ? this._t("in_use", { n: this._fmt(m.inUse, 0) }) : this._t("by_power"))}</span></div>`;
    if (!m.standby.length) return `${head}<div class="hint">${rcEsc(this._t("nothing"))}</div>`;
    const top = m.standby[0].w;
    const rows = m.standby
      .map((d) => {
        const k = d.keep ? "idle" : d.w >= SB_BIG ? "alert" : "active";
        const where = [d.area, d.keep ? this._t("always_on") : ""].filter(Boolean).join(" · ");
        const year = this._t("per_year", { v: this._money(((d.w * SB_YEAR_H) / 1000) * m.price) });
        return `<button class="dv k-${k}" data-id="${rcEsc(d.id)}"><span class="gi"><ha-icon icon="${rcEsc(d.icon)}"></ha-icon></span><span class="dx">
          <span class="dl"><span class="dn">${rcEsc(d.name)}</span><span class="dw">${rcEsc(this._watts(d.w))}</span></span>
          <span class="bar"><span style="width:${Math.max(4, Math.round((d.w / top) * 100))}%"></span></span>
          <span class="dl ds"><span>${rcEsc(where)}</span><span>${rcEsc(year)}</span></span></span></button>`;
      })
      .join("");
    return `${head}<div class="dvs">${rows}</div>`;
  }

  // The home's power over 24 hours, folded by default: the hourly means and the baseload band under them.
  _day(m) {
    if (!this._config.total) return "";
    const open = !!this._open;
    const right = m.base != null ? this._t("baseload", { w: this._watts(m.base) }) : "";
    const head = `<button class="fold" aria-expanded="${open}"><ha-icon icon="${open ? "mdi:chevron-down" : "mdi:chevron-right"}"></ha-icon><span>${rcEsc(this._t("power_24h"))}</span><span class="sr">${rcEsc(right)}</span></button>`;
    if (!open) return head;
    if (m.rows.length < 2) return `${head}<div class="hint">${rcEsc(this._t("no_history"))}</div>`;
    const hi = Math.max(...m.rows.map((r) => r.w), 1) * 1.08;
    const x = (i) => (i / (m.rows.length - 1)) * SB_W;
    const y = (w) => SB_H - (w / hi) * (SB_H - 2);
    const line = m.rows.map((r, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(r.w).toFixed(1)}`).join(" ");
    const by = y(m.base).toFixed(1);
    const mid = m.rows[Math.floor((m.rows.length - 1) / 2)].start;
    const svg = `<svg class="chart" viewBox="0 0 ${SB_W} ${SB_H}" preserveAspectRatio="none" aria-hidden="true">
      <rect x="0" y="${by}" width="${SB_W}" height="${(SB_H - by).toFixed(1)}" class="base"/><path d="M0 ${by} H${SB_W}" class="bl"/>
      <path d="${line} L${SB_W} ${SB_H} L0 ${SB_H} Z" class="area"/><path d="${line}" class="ln"/></svg>`;
    return `${head}<div class="day">${svg}<div class="ax"><span>${rcEsc(this._time(m.rows[0].start))}</span><span>${rcEsc(this._time(mid))}</span><span>${rcEsc(this._time(m.rows.at(-1).start))}</span></div></div>`;
  }

  // Turn off what is on standby (the switches of the devices, but those kept on), and the night switch.
  _actions(m) {
    if (this._config.show_actions === false) return "";
    const out = [];
    if (m.off.length) out.push(`<button class="act" data-act="off"><ha-icon icon="mdi:power-plug-off-outline"></ha-icon><span>${rcEsc(this._t("turn_off"))}</span></button>`);
    if (m.night) {
      const toggle = !m.night.id.startsWith("script.");
      out.push(
        `<button class="act night${toggle && m.night.on ? " on" : ""}" data-act="night"${toggle ? ` aria-pressed="${m.night.on}"` : ""}><ha-icon icon="mdi:weather-night"></ha-icon><span>${rcEsc(this._t("off_night"))}</span></button>`,
      );
    }
    return out.length ? `<div class="acts">${out.join("")}</div>` : "";
  }

  _draw(m) {
    const c = this._config;
    const status = this._status(m);
    const parts = [m.state, m.standby, m.inUse, m.price, m.rows, m.night, m.off, this._open, this._asking, this._night(), this._dark()];
    if (!this._changed(parts)) return;
    const sub = this._sub(m);
    const subHtml = c.show_subtitle !== false && sub ? `<div class="subt">${rcEsc(sub)}</div>` : "";
    const head =
      c.illustration !== false
        ? this._banner(m, subHtml, m.none ? "" : status)
        : `<div class="head${c.navigation_path ? " nav" : ""}"${c.navigation_path ? ' role="link" tabindex="0"' : ""}>
            <div class="badge"><ha-icon icon="${SB_ICON}"></ha-icon></div>
            <div class="tt"><div class="trow"><div class="title">${rcEsc(m.name)}</div>${m.none ? "" : `<span class="pill" title="${rcEsc(status)}" aria-label="${rcEsc(status)}"><span class="pt">${rcEsc(status)}</span></span>`}</div>${subHtml}</div>
          </div>`;
    const dk = this._dark() ? " dk" : "";
    const body = m.none || m.state === "offline" ? `<div class="hint">${rcEsc(this._t(m.none ? "no_devices" : "st_offline"))}</div>` : this._stats(m) + this._rank(m) + this._day(m) + this._actions(m);
    if (this._paint(m.state, head + this._confirm(m) + body, "", dk)) this._fitPill();
  }

  _bindAfter(root) {
    for (const b of root.querySelectorAll(".dv[data-id]") || []) b.addEventListener("click", () => rcMoreInfo(this, b.dataset.id));
    root.querySelector(".fold")?.addEventListener("click", () => this._setOpen(!this._open));
    for (const b of root.querySelectorAll(".act") || []) {
      b.addEventListener("click", () => {
        const act = b.dataset.act;
        const m = this._items;
        if (act === "off") this._ask(true);
        else if (act === "cancel") this._ask(false);
        else if (act === "confirm") {
          rcCall(this._hass, "homeassistant", "turn_off", { entity_id: m.off.map((d) => d.id) });
          this._ask(false);
        } else if (m.night.id.startsWith("script.")) rcCall(this._hass, "script", "turn_on", { entity_id: m.night.id });
        else rcCall(this._hass, "homeassistant", "toggle", { entity_id: m.night.id });
      });
    }
  }

  static styles = `
    ha-card.lvl-high { --c: #c27400; }
    ha-card.lvl-low, ha-card.lvl-zero { --c: #2f9e44; }
    ha-card.lvl-offline, ha-card.lvl-none { --c: var(--rc-idle); }
    .tt { flex: 1 1 0; min-width: 5ch; display: flex; flex-direction: column; }
    .tt .title { flex: none; }
    .subt { font-size: 12px; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    :host([hide-title]) .head .tt { visibility: hidden; }
    .hint { margin-top: 10px; border-radius: 10px; padding: 10px 12px; font-size: 13px; color: var(--secondary-text-color); background: var(--secondary-background-color, rgba(127,127,127,.08)); }
    /* Buttons: never filled — a transparent face and a 1 px outline, an accent tint of 8 % at most on hover. */
    .acts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
    .act { all: unset; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; min-height: 34px; padding: 0 12px; box-sizing: border-box; border-radius: 999px;
           font-size: 12px; font-weight: 500; color: var(--primary-text-color); background: transparent;
           box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--primary-text-color) 18%, transparent); }
    .act ha-icon { --mdc-icon-size: 16px; }
    ha-card { position: relative; }
    .pop { position: absolute; top: 8px; left: 8px; right: 8px; z-index: 3; padding: 12px 12px 4px; border-radius: 12px; background: var(--card-background-color, #fff); box-shadow: 0 6px 24px rgba(0,0,0,.22), inset 0 0 0 1px var(--divider-color, rgba(0,0,0,.12)); }
    .pop .pt2 { font-weight: 600; margin-bottom: 4px; }
    .pop ul { margin: 0 0 4px; padding-left: 18px; color: var(--secondary-text-color); font-size: 13px; line-height: 1.5; }
    .pop .acts { padding: 4px 0 8px; }
    .act:hover { background: color-mix(in srgb, var(--primary-color) 8%, transparent); }
    .act.on { color: color-mix(in srgb, #e8890c 70%, var(--primary-text-color)); background: color-mix(in srgb, #e8890c 8%, transparent); }
    /* Illustrated header (banner): 90 px, edge to edge, the title on the wall at the left, the TV corner at the right,
       the baseboard behind, a 10 px parquet strip at the bottom. The badge's icon is in the state's colour, by day and night. */
    .banner { position: relative; display: flex; height: 90px; margin: -12px -12px 0; overflow: hidden; background: linear-gradient(#efe8de, #e4dace);
              --bt: #2b2218; --bs: #5d5143; --ic: color-mix(in srgb, var(--c) 85%, #10283f); --sw: min(230px, 60%); }
    .banner.night { background: linear-gradient(#2a2f3a, #232833); --bt: #fff; --bs: rgba(255,255,255,.78); --ic: color-mix(in srgb, var(--c) 72%, #fff); }
    .lvl-offline .banner, .lvl-none .banner { --ic: #6b7680; }
    .lvl-offline .banner.night, .lvl-none .banner.night { --ic: #a7b0b8; }
    .banner .wall { position: absolute; left: 0; right: 0; bottom: 10px; width: 100%; height: 80px; }
    .banner .head { position: relative; z-index: 1; flex: 1; min-width: 0; height: 80px; box-sizing: border-box;
                    padding: 0 calc(var(--sw) + 4px) 0 14px; flex-wrap: nowrap; }
    .banner .head::after { content: none; }
    .banner .badge { position: relative; color: var(--ic); background: rgba(255,255,255,.62); box-shadow: inset 0 0 0 1px rgba(43,34,24,.12); }
    .banner.night .badge { background: rgba(255,255,255,.12); box-shadow: inset 0 0 0 1px rgba(255,255,255,.14); }
    .banner .title { color: var(--bt); }
    .banner .subt { color: var(--bs); font-size: 13px; }
    .banner .room { position: absolute; right: 0; bottom: 10px; width: var(--sw); height: calc(80px * var(--sk, 1)); }
    .banner .ground { position: absolute; left: 0; right: 0; bottom: 0; height: 10px; background: repeating-linear-gradient(90deg, #b98f63 0 37px, #a07a52 37px 38px); box-shadow: inset 0 2px 0 #c9a37a; }
    .banner.night .ground { background: repeating-linear-gradient(90deg, #4a3a2c 0 37px, #3b2e23 37px 38px); box-shadow: inset 0 2px 0 #5a4836; }
    /* The mini card's expand / collapse button: 24 px, frosted, 5 px from the banner's top right corner. */
    .banner .zoom { position: absolute; z-index: 2; top: 5px; right: 5px; width: 24px; height: 24px; margin: 0; color: #4a3d2e;
                    background: rgba(255,255,255,.55); box-shadow: inset 0 0 0 1px rgba(255,255,255,.7); backdrop-filter: blur(4px); }
    .banner.night .zoom { color: #fff; background: rgba(255,255,255,.12); box-shadow: inset 0 0 0 1px rgba(255,255,255,.2); }
    .banner .zoom:hover { background: rgba(255,255,255,.75); color: #4a3d2e; }
    .banner.night .zoom:hover { background: rgba(255,255,255,.22); color: #fff; }
    .banner .tt { min-width: 0; flex: 1 1 auto; }
    /* Status pill right after the title (see sbPlacePill). */
    .trow { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .trow > .title { flex: 0 1 auto; min-width: 0; }
    .trow > .bpill, .trow > .pill { flex: none; max-width: none; }
    :host([hide-title]) .trow .title { visibility: hidden; }
    .head:has(.trow) { flex-wrap: nowrap; }
    .head:has(.trow)::after { content: none; }
    .bpill { display: inline-flex; align-items: center; gap: 4px; min-width: 0; box-sizing: border-box; overflow: hidden;
             white-space: nowrap; padding: 1px 8px; border-radius: 12px; font-size: 11px; font-weight: 500; line-height: 16px;
             background: color-mix(in srgb, var(--c) 18%, rgba(255,255,255,.78)); color: color-mix(in srgb, var(--c) 45%, #2b2218); }
    .banner.night .bpill { background: color-mix(in srgb, var(--c) 30%, rgba(8,18,38,.55)); color: color-mix(in srgb, var(--c) 35%, #ffffff); }
    .bdot { width: 7px; height: 7px; border-radius: 50%; background: var(--c); flex: none; }
    .bpt { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
    [data-wrap] .trow { display: contents; }
    [data-wrap] .trow > .bpill, [data-wrap] .trow > .pill { order: 9; align-self: flex-start; max-width: 100%; margin-top: 3px; }
    .banner[data-wrap] .trow > .bpill { max-width: calc(100cqw - 80px); }
    [data-wrap] .subt { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    [data-dot] .bpill { padding: 0; background: none; }
    [data-dot] .bpt, [data-dot] .trow > .pill .pt { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    [data-dot] .trow > .pill { padding: 0; width: 18px; height: 18px; justify-content: center; background: none; }
    [data-dot] .trow > .pill::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--c); }
    @container (max-width: 200px) {
      .bpill { padding: 0; background: none; }
      .bpt, .trow > .pill .pt { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
      .trow > .pill { padding: 0; width: 18px; height: 18px; justify-content: center; background: none; }
      .trow > .pill::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--c); }
    }
    /* The mini card: the banner alone. */
    ha-card.bn { padding: 0; }
    ha-card.bn > .banner { margin: 0; --sw: min(230px, 50%); }
    /* Narrower cards: the TV corner is drawn smaller (75 %, 62 %, then 50 % of its height, its left part cropped). */
    @container (max-width: 420px) { .banner, ha-card.bn > .banner { --sw: 172px; --sk: .75; } }
    @container (max-width: 340px) { .banner, ha-card.bn > .banner { --sw: 130px; --sk: .62; } }
    @container (max-width: 260px) { .banner, ha-card.bn > .banner { --sw: 80px; --sk: .5; } }
    /* The three figures: standby now, a year, of the bill. */
    .stats { display: flex; gap: 8px; margin-top: 12px; }
    .sx { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; padding: 8px 10px; border-radius: 10px; background: var(--secondary-background-color, rgba(127,127,127,.08)); }
    .sl { font-size: 11px; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .sv { font-size: 15px; font-weight: 700; color: var(--primary-text-color); white-space: nowrap; }
    .sx[class*="k-"] .sv { color: color-mix(in srgb, var(--k) 80%, var(--primary-text-color)); }
    .sec { display: flex; justify-content: space-between; gap: 8px; margin: 14px 2px 6px; font-size: 11px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--secondary-text-color); }
    .sr { font-weight: 500; letter-spacing: 0; text-transform: none; white-space: nowrap; }
    /* The devices on standby: a round tinted pastille, the name and its power, a bar, the room and the cost. */
    .dvs { display: flex; flex-direction: column; }
    .dv { all: unset; cursor: pointer; display: flex; align-items: center; gap: 10px; padding: 6px 2px; border-radius: 8px; --k: var(--rc-idle);
          border-bottom: 1px solid color-mix(in srgb, var(--primary-text-color) 7%, transparent); }
    .dv:last-child { border-bottom: none; }
    .dv:hover { background: color-mix(in srgb, var(--primary-color) 5%, transparent); }
    .gi { flex: none; width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; color: var(--k); background: color-mix(in srgb, var(--k) 16%, transparent); }
    .gi ha-icon { --mdc-icon-size: 17px; }
    .dx { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .dl { display: flex; justify-content: space-between; gap: 8px; min-width: 0; }
    .dl > span:first-child { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .dn { font-size: 13px; font-weight: 600; color: var(--primary-text-color); }
    .dw { font-size: 13px; font-weight: 700; color: color-mix(in srgb, var(--k) 80%, var(--primary-text-color)); white-space: nowrap; }
    .ds { font-size: 11px; color: var(--secondary-text-color); }
    .ds > span:last-child { white-space: nowrap; }
    .bar { position: relative; height: 5px; margin: 4px 0 3px; border-radius: 3px; background: color-mix(in srgb, var(--primary-text-color) 10%, transparent); overflow: hidden; }
    .bar > span { position: absolute; inset: 0 auto 0 0; border-radius: 3px; background: var(--k); }
    .k-active { --k: #c27400; } .dv.k-active { --k: #c27400; } .dv.k-alert { --k: var(--rc-alert); } .dv.k-idle { --k: var(--rc-idle); }
    /* The 24-hour section: a chevron to the right folded, down unfolded. */
    .fold { all: unset; cursor: pointer; box-sizing: border-box; width: 100%; display: flex; align-items: center; gap: 4px; margin-top: 10px; padding: 4px 2px; border-radius: 8px;
            font-size: 11px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--secondary-text-color); }
    .fold ha-icon { --mdc-icon-size: 18px; }
    .fold .sr { margin-left: auto; color: color-mix(in srgb, #c27400 75%, var(--primary-text-color)); font-weight: 600; }
    .day { margin-top: 4px; padding: 8px 10px 6px; border-radius: 10px; background: var(--secondary-background-color, rgba(127,127,127,.08)); }
    .chart { display: block; width: 100%; height: 70px; }
    .chart .area { fill: color-mix(in srgb, #7c4fc9 16%, transparent); }
    .chart .ln { fill: none; stroke: #7c4fc9; stroke-width: 1.8; vector-effect: non-scaling-stroke; stroke-linejoin: round; }
    .chart .base { fill: color-mix(in srgb, #c27400 18%, transparent); }
    .chart .bl { stroke: #c27400; stroke-width: 1; stroke-dasharray: 3 3; vector-effect: non-scaling-stroke; }
    .ax { display: flex; justify-content: space-between; margin-top: 3px; font-size: 11px; color: var(--secondary-text-color); }
    .act.night.on { color: color-mix(in srgb, #7c4fc9 75%, var(--primary-text-color)); background: color-mix(in srgb, #7c4fc9 8%, transparent); }
    /* By night the room is dimmer, but the standby lights left on. */
    .banner.night .room .base { filter: brightness(.6) saturate(.85); }
    /* The standby lights pulse slowly. */
    .lit.pulse { animation: sbPulse 3s ease-in-out infinite; }
    @keyframes sbPulse { 0%, 100% { opacity: 1; } 50% { opacity: .3; } }
    @container (max-width: 300px) { .stats { flex-wrap: wrap; } .sx { flex-basis: 40%; } }
    @media (prefers-reduced-motion: reduce) { .lit.pulse { animation: none; } }
  `;
}

// ── Editor ───────────────────────────────────────────────────────────────────
const sbSchema = (booleans) => (lang) => [
  { name: "title", selector: { text: {} } },
  { name: "area", selector: { area: {} } },
  { name: "total", selector: { entity: { domain: "sensor", device_class: "power" } } },
  { name: "price", selector: { number: { min: 0, max: 5, step: 0.0001, mode: "box" } } },
  { name: "price_entity", selector: { entity: { domain: ["sensor", "input_number", "number"] } } },
  { name: "night", selector: { entity: { domain: ["switch", "input_boolean", "automation", "script"] } } },
  { name: "standby_max", selector: { number: { min: 1, max: 500, step: 1, mode: "box", unit_of_measurement: "W" } } },
  { name: "high_standby", selector: { number: { min: 1, max: 5000, step: 5, mode: "box", unit_of_measurement: "W" } } },
  { name: "navigation_path", selector: { navigation: {} } },
  ...rcBooleans(...booleans),
  {
    name: "illustration_theme",
    selector: { select: { mode: "dropdown", options: ["auto", "day", "night"].map((value) => ({ value, label: rcT(SB_I18N, lang, `ed_theme_${value}`) })) } },
  },
  ...rcAdvanced(SB_I18N, lang, "language"),
];

const SB_HELPERS = ["area", "total", "price", "price_entity", "night", "standby_max", "high_standby", "zoom", "language"];

const StandbyCardEditor = rcEditor({
  card: StandbyCard,
  helpers: SB_HELPERS,
  schema: sbSchema(["show_title", "show_subtitle", "show_actions", "illustration", "animations"]),
});

rcRegister(StandbyCard, StandbyCardEditor, "Standby Card", "The devices left on standby ranked by power, their cost over a year, the home's baseload and the buttons to turn them off");

// ── Mini card ────────────────────────────────────────────────────────────────
// The banner alone: the standby now and the status pill; the zoom button opens the full card in place.
class StandbyMiniCard extends rcMini(StandbyCard, "standby-mini-card", "") {
  getCardSize() {
    return this._zoomed ? super.getCardSize() : 1;
  }

  _drawMini(m) {
    if (!this._changed(["mini", m.state, m.total, this._night(), this._dark()])) return;
    const status = this._status(m);
    const c = this._config;
    const sub = this._sub(m) || (m.none ? this._t("no_devices") : "");
    const subHtml = c.show_subtitle !== false && sub ? `<div class="subt">${rcEsc(sub)}</div>` : "";
    // `illustration: false`: the plain mini card, like the full card's plain header.
    const drawn = c.illustration !== false
      ? this._fill(`lvl-${m.state} bn${this._dark() ? " dk" : ""}`, this._banner(m, subHtml, m.none ? "" : status))
      : this._paintMini({ level: m.state, icon: SB_ICON, status: m.none ? "" : status, chips: sub ? `<span class="r">${rcEsc(sub)}</span>` : "", cls: this._dark() ? " dk" : "", title: m.name });
    if (!drawn) return;
    if (c.illustration !== false && c.navigation_path) rcBindNav(this.shadowRoot.querySelector(".head"), c.navigation_path);
    this._fitPill();
  }
}

const StandbyMiniCardEditor = rcEditor({
  card: StandbyMiniCard,
  helpers: SB_HELPERS,
  schema: sbSchema(["show_title", "show_subtitle", "show_actions", "illustration", "animations", "zoom"]),
});

rcRegister(StandbyMiniCard, StandbyMiniCardEditor, "Standby Mini Card", "The standby now on two lines, with a zoom to the full card");
