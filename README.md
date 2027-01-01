# ha-standby-card

<!-- ha-marketplace:exclude-start -->
[![Marketplace](https://img.shields.io/badge/Marketplace-Custom-41BDF5.svg)](https://www.home-assistant.io/integrations/marketplace/)
[![HACS Validation](https://github.com/juju35/ha-standby-card/actions/workflows/hacs.yml/badge.svg)](https://github.com/juju35/ha-standby-card/actions/workflows/hacs.yml)
[![Validate](https://github.com/juju35/ha-standby-card/actions/workflows/validate.yml/badge.svg)](https://github.com/juju35/ha-standby-card/actions/workflows/validate.yml)
[![Lint](https://github.com/juju35/ha-standby-card/actions/workflows/lint.yml/badge.svg)](https://github.com/juju35/ha-standby-card/actions/workflows/lint.yml)
[![Release](https://img.shields.io/github/v/release/juju35/ha-standby-card)](https://github.com/juju35/ha-standby-card/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/juju35/ha-standby-card/blob/main/LICENSE)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/julienstep9)
<!-- ha-marketplace:exclude-end -->

<p align="center"><img src="https://raw.githubusercontent.com/juju35/ha-standby-card/main/images/icon.svg" alt="Standby Card" width="120"></p>

<p align="center">💛 <b>Free and open source.</b> Support my work with a coffee or a <a href="https://github.com/juju35/ha-standby-card">star on GitHub ⭐</a><br>
<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="36"></a></p>

An illustrated Lovelace card for what your home burns while nothing runs: the devices left on **standby** ranked by power, the standby now, its **cost over a year** and its share of the bill, the home's power over 24 hours with its **baseload**, and the buttons that turn it all off.

[![Open your Home Assistant instance and open a repository inside the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-standby-card&category=plugin)

| Card | Type | What it shows |
|---|---|---|
| [Standby](#screenshots) | `custom:standby-card` | The living room drawn in its header, the standby now, a year and of the bill, the devices left on standby ranked by power, the home's power over 24 hours (foldable) and the buttons. |
| [Standby mini](#standby-mini) | `custom:standby-mini-card` | The illustrated header alone with the standby now and the status, and a zoom to the full card. |

| High standby | Low standby |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-standby-card/main/screenshots/standby-high.png" alt="High standby" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-standby-card/main/screenshots/standby-low.png" alt="Low standby" width="400"> |

## Features

- **Standby now**: the sum of the devices on standby — above 0.5 W (below, a device is off) and up to `standby_max` (40 W by default; above, it is in use, counted apart as *in use*)
- **A year**: what that standby costs over a year (W × 8 760 h) at the price of a kWh — `price` (0.25 by default, in the home's currency) or `price_entity`, a sensor of your tariff
- **Of the bill**: the standby's share of the home's average power over the last 24 hours, with a `total` power sensor
- **Left on standby**: the devices ranked by power, the biggest first, each with a bar, its room and its cost a year; 25 W and more in red, the others in amber, those kept on (`keep: true`, the internet box say) in grey; a tap opens the details
- **Power · 24 h**: a foldable section — a chevron to the right folded, down unfolded, folded by default and again on a click elsewhere — with the home's power hour by hour from the recorder and its **baseload** band, the lowest hour of the day
- **Buttons**: *Turn off standby devices* lists, at the top of the card, the plugs on standby it will turn off and waits for *Turn off* — only the plugs of the devices listed in `devices`, never one kept on; *Off at night* toggles a switch, an input boolean or an automation that does it every night, or runs a script; outlined, never filled
- **Status**: *High standby* (amber) from `high_standby` (100 W by default), *Low standby* (green), *All off*, *Unavailable*
- **Illustrated header**: the living room seen from the front — the TV cabinet, the TV switched off with its reflection, the soundbar, the console, the internet box, the power strip on the floor, a plant and a smart plug in the wall socket; their standby lights stay on while something is on standby and pulse slowly; by night (the dark theme) the room dims and the lights glow
- **Auto-discovery**: every power sensor of the home (or of an `area`) but the `total`, hidden and diagnostic ones left out; shown only: a device found by itself (a fridge, the internet box) is never turned off — list it in `devices` to get its plug's switch
- **Mini card**: the illustrated header with the standby now and the status pill; its zoom button opens the full card in place
- Visual editor for both cards, light and dark themes, 22 languages, no external dependency

## Supported integrations

The card reads standard Home Assistant power sensors (`device_class: power`, in W or kW) and switches, whatever the integration behind them:

| Integration | What the card reads |
|---|---|
| [Shelly](https://www.home-assistant.io/integrations/shelly/) (built in) | Shelly Plug and relays: the power and the switch of each plug |
| [TP-Link Smart Home](https://www.home-assistant.io/integrations/tplink/) (built in) | Kasa and Tapo smart plugs and power strips with energy monitoring |
| [Matter](https://www.home-assistant.io/integrations/matter/) (built in) | Matter smart plugs with power measurement |
| [ZHA](https://www.home-assistant.io/integrations/zha/) / [Zigbee2MQTT](https://www.zigbee2mqtt.io/) | Zigbee smart plugs with power measurement |
| [ESPHome](https://www.home-assistant.io/integrations/esphome/) (built in) | Plugs and power monitors flashed with ESPHome |
| [Recorder](https://www.home-assistant.io/integrations/recorder/) (built in) | The hourly statistics of the home's power (`total`) for the 24-hour curve, the baseload and the share of the bill |

## Prerequisites

- Home Assistant 2024.8 or later
- Power sensors on the devices to watch (smart plugs with energy monitoring), and optionally a power sensor of the whole home (a Linky, a meter reader, a clamp)

<!-- ha-marketplace:exclude-start -->
## Installation

### Via the Marketplace (recommended)

Click the button below to add the repository directly:

[![Add to the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-standby-card&category=plugin)

Then click **Install** and restart Home Assistant.

Or manually:

1. Open **Settings → Marketplace → Add from link** (top right; this needs a GitHub account connected)
2. Add `https://github.com/juju35/ha-standby-card` — Type: **Dashboard**
3. Open **Standby Card** and click **Install**
4. Clear your browser cache and refresh

The Marketplace registers the dashboard resource for you: `/local/community/ha-standby-card/ha-standby-card.js`.

### Manual

1. Download `ha-standby-card.js` and the `ha-standby-card.i18n.*.js` translation files from the [latest release](https://github.com/juju35/ha-standby-card/releases/latest)
2. Copy them all to `/config/www/` (without the translation files, the cards show in English)
3. Go to **Settings → Dashboards → Resources** → Add resource:
   - URL: `/local/ha-standby-card.js`
   - Type: **JavaScript Module**
4. Clear your browser cache and refresh
<!-- ha-marketplace:exclude-end -->

## Configuration

Every option but `devices` is in the visual editor. In YAML:

```yaml
# Every power sensor of the home, the home's power for the 24-hour curve
type: custom:standby-card
total: sensor.home_power
price: 0.2516

# The devices set by hand, the internet box kept on, a night cut-off
type: custom:standby-card
title: Living room standby
total: sensor.home_power
price_entity: sensor.electricity_price
night: automation.standby_off_at_night
devices:
  - sensor.tv_plug_power
  - entity: sensor.console_plug_power
    name: Game console
    icon: mdi:gamepad-variant
  - entity: sensor.internet_box_power
    name: Internet box
    keep: true

# Two lines on a phone dashboard
type: custom:standby-mini-card
area: living_room
```

| Option | Type | Default | Description |
|---|---|---|---|
| `area` | string | | Both: without `devices`, only the power sensors of this area are watched (every power sensor of the home when empty) |
| `devices` | list | every power sensor | YAML only. Both: the devices, each a power sensor or `{ entity, name, icon, switch, keep }` — `switch` the plug to turn off (found on the same device when not set, `false` for none; only listed devices are ever turned off), `keep: true` for a device that must stay on (never turned off, in grey) |
| `total` | string | | Both: the home's power sensor — the *Power · 24 h* section, the baseload and the share of the bill |
| `price` | number | `0.25` | Both: the price of a kWh, in the home's currency |
| `price_entity` | string | | Both: a sensor or number whose state is the price of a kWh, used instead of `price` |
| `standby_max` | number | `40` | Both: the power (W) above which a device is in use, not on standby |
| `high_standby` | number | `100` | Both: the standby (W) from which the card turns amber |
| `night` | string | | The *Off at night* button: a `switch`, `input_boolean` or `automation` (toggled) or a `script` (run) |
| `title` | string | `Standby` | Card title |
| `show_title` | boolean | `true` | Both: show the title |
| `show_subtitle` | boolean | `true` | Both: the standby now under the title |
| `navigation_path` | string | | Both: a tap on the header opens this dashboard path |
| `show_actions` | boolean | `true` | The *Turn off standby devices* and *Off at night* buttons |
| `illustration` | boolean | `true` | Both: the illustrated header (`false`: the classic header) |
| `illustration_theme` | string | `auto` | Both: `auto` (follows the Home Assistant theme: night with a dark theme, day with a light theme), `day` or `night` |
| `animations` | boolean | `true` | Both: the standby lights pulse. `false` stops everything that moves in this card, its transitions too |
| `zoom` | boolean | `true` | Mini card: the zoom button |
| `language` | string | Home Assistant's | Advanced: one of the [languages](#translations) |

## Screenshots

| High standby | Low standby |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-standby-card/main/screenshots/standby-high.png" alt="High standby" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-standby-card/main/screenshots/standby-low.png" alt="Low standby" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-standby-card/main/screenshots/standby-high-dark.png" alt="High standby, dark" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-standby-card/main/screenshots/standby-low-dark.png" alt="Low standby, dark" width="400"> |

| Power · 24 h unfolded | All off | Narrow |
|---|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-standby-card/main/screenshots/standby-day.png" alt="Power · 24 h unfolded" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-standby-card/main/screenshots/standby-zero.png" alt="All off" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-standby-card/main/screenshots/standby-narrow.png" alt="Narrow" width="300"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-standby-card/main/screenshots/standby-day-dark.png" alt="Power · 24 h unfolded, dark" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-standby-card/main/screenshots/standby-zero-dark.png" alt="All off, dark" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-standby-card/main/screenshots/standby-narrow-dark.png" alt="Narrow, dark" width="300"> |

**Standby lights**: while something is on standby, the lights of the TV corner pulse slowly; by night they glow (still with `animations: false`, or when the system asks for reduced motion).

| Standby lights |
|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-standby-card/main/screenshots/standby-lights.gif" alt="Standby lights" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-standby-card/main/screenshots/standby-lights-dark.gif" alt="Standby lights, dark" width="400"> |

### Standby mini

| Mini, high standby | Mini, all off | Mini, zoomed in |
|---|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-standby-card/main/screenshots/standby-mini-high.png" alt="Mini, high standby" width="320"> | <img src="https://raw.githubusercontent.com/juju35/ha-standby-card/main/screenshots/standby-mini-zero.png" alt="Mini, all off" width="320"> | <img src="https://raw.githubusercontent.com/juju35/ha-standby-card/main/screenshots/standby-mini-zoom.png" alt="Mini, zoomed in" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-standby-card/main/screenshots/standby-mini-high-dark.png" alt="Mini, high standby, dark" width="320"> | <img src="https://raw.githubusercontent.com/juju35/ha-standby-card/main/screenshots/standby-mini-zero-dark.png" alt="Mini, all off, dark" width="320"> | <img src="https://raw.githubusercontent.com/juju35/ha-standby-card/main/screenshots/standby-mini-zoom-dark.png" alt="Mini, zoomed in, dark" width="400"> |

## How it works

- **Devices**: `devices`, else every `sensor` of class `power` (in `area` when set) but `total`, hidden and diagnostic entities left out; a kW sensor is read in W; a listed device's switch is the visible `switch` of the same device; found devices get none
- **Standby**: a device reading more than 0.5 W and up to `standby_max`; the standby now is their sum, a year is that power over 8 760 hours at the price of a kWh
- **Home's power**: the hourly means of `total` over the last 24 hours (`recorder/statistics_during_period`), fetched once an hour; the baseload is the lowest hour, the share of the bill the standby over the day's average
- **Times**: the hours of the 24-hour curve are read in Home Assistant's time zone (the server's, or the browser's when the profile asks for it)
- **Actions**: *Turn off standby devices*, once confirmed, calls `homeassistant.turn_off` on the plugs on standby, *Off at night* `homeassistant.toggle` (or `script.turn_on` for a script); a device's row opens its details

## Development

```bash
npm install
npm run build        # stamps the version of package.json into dist/ha-standby-card.js
npm run check        # builds and checks the bundle (run in CI)
npm test             # unit tests
npm run screenshots  # renders the cards with a mock home into screenshots/ (and the GIFs, needs ffmpeg)
```

The source is split into ES modules under `src/shared/` (entry `src/shared/index.js`) and the cards in `src/standby-card.js`; `npm run build` assembles them (`scripts/bundle.mjs`) into the single file the Marketplace serves. The **Screenshots** workflow renders the captures on every pull request touching the sources and commits them on its branch.

`dist/` is not committed: `npm run build` creates it locally, CI builds it on every push, and the release workflow attaches the built files to the release, which is where the Marketplace installs them from.

### Releasing

1. Bump `version` in `package.json` and run `npm install` (`package-lock.json`)
2. Add a `## <version> - <date>` section at the top of [CHANGELOG.md](https://github.com/juju35/ha-standby-card/blob/main/CHANGELOG.md)
3. Merge to `main`, then run the **Release** workflow by hand (`gh workflow run release.yml`): it builds the card, creates the tag and the GitHub release with the changelog sections as notes, and attaches `ha-standby-card.js` and its translation files

## Translations

The cards follow the language of Home Assistant. Currently supported:

| Language | Code |
|---|---|
| Français | `fr` |
| English | `en` |
| Deutsch | `de` |
| Español | `es` |
| Italiano | `it` |
| Nederlands | `nl` |
| Português (Portugal) | `pt` |
| Polski | `pl` |
| Српски | `sr` |
| Srpski (latinica) | `sr-Latn` |
| Română | `ro` |
| Dansk | `da` |
| Svenska | `sv` |
| Български | `bg` |
| Русский | `ru` |
| Українська | `uk` |
| Magyar | `hu` |
| Slovenčina | `sk` |
| Čeština | `cs` |
| Slovenščina | `sl` |
| Latviešu | `lv` |
| Ελληνικά | `el` |

Contributions for additional languages are welcome!

## License

[MIT](https://github.com/juju35/ha-standby-card/blob/main/LICENSE)

## Support

If you find this project useful, you can support its development:

<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="50"></a>
