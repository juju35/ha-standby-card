# Changelog

## 1.0.4 - 2027-01-01

### Fixes
- **`animations: false`** stops everything that moves in the card: its transitions too, and what still moved outside the illustrated header. Its states and its buttons stay.

### Performance
- The JavaScript files of the release are minified: they are about a quarter smaller, so dashboards download and read them faster. Nothing else changes.

## 1.0.3 - 2026-12-27

### Fixes
- With the classic header (`illustration: false`), a page scrolled to its end no longer moves up when the card is drawn again.
- When a value changes, the card is updated in place instead of being written again: hover, focus, scroll and animations are kept.

## 1.0.2 - 2026-12-27

### Performance
- The card is no longer written again when an update changes nothing it shows, such as a sensor's last decimals.

## 1.0.1 - 2026-12-26

### Fixes
- The dashboard no longer jumps back up when the card is drawn again.

## 1.0.0 - 2026-12-20

### Features
- **Standby Card** (`custom:standby-card`): what the home burns while nothing runs. An illustrated living room — the TV cabinet, the TV switched off, the soundbar, a console, the internet box, a power strip and a smart plug — whose standby lights stay on while something is on standby, pulsing slowly, and glow by night. Under it, the **standby now**, its **cost over a year** (at the price of a kWh, a number or an entity) and its **share of the bill**, then the devices **left on standby ranked by power**, each with its room and its cost a year, those kept on (`keep`) in grey.
- **Power · 24 h**: a foldable section, folded by default, with the home's power hour by hour (from the recorder) and its **baseload**; it folds back on a click elsewhere.
- **Buttons**: *Turn off standby devices* (the plugs on standby of the devices listed in `devices`, never one kept on, after a confirmation that lists them) and *Off at night* (a switch, an automation or a script).
- **Auto-discovery**: every power sensor of the home, or of an `area`, but the home's `total`; only the devices listed in `devices` get the switch of their smart plug, so a fridge found by itself is never turned off. A device above `standby_max` (40 W by default) is in use, not on standby; the card turns amber from `high_standby` (100 W by default).
- **Standby Mini Card** (`custom:standby-mini-card`): the illustrated header alone, with the standby now and the status pill, and a zoom to the full card.
- Visual editor for both cards, light and dark themes, 22 languages.
