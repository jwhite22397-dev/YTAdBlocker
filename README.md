# YT AdBlocker

A **free** Chrome extension that blocks YouTube ads — video ads, banners, overlays, and many anti-adblock prompts. Optional donations only; nothing is locked behind a paywall.

## Features

- Blocks common YouTube ad network requests (Manifest V3 `declarativeNetRequest`)
- Hides in-page banners, feed ads, and player overlays
- Auto-clicks Skip when available and fast-forwards unskippable video ads
- Strips ad payloads from player API responses when possible
- Dismisses / hides common “ad blockers aren’t allowed” dialogs
- On/off toggle and a running blocked-ad counter in the popup
- Optional “Buy me a coffee” donation section (easy to point at your own link)

## Install in Chrome (unpacked)

1. Clone or download this repository.
2. Open Chrome and go to `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked**.
5. Select this project folder (the one that contains `manifest.json`).
6. Open YouTube and play a video — ads should be blocked or skipped.

Pin the extension from the puzzle-piece menu if you want quick access to the popup.

## Optional donations

The extension is free forever. The popup includes an optional donation button.

To use your own link, edit `popup/popup.js`:

```js
const DONATION_URL = "https://www.buymeacoffee.com/yourname";
```

Supported examples: Buy Me a Coffee, Ko-fi, PayPal, GitHub Sponsors — any HTTPS URL works.

## Project layout

```
manifest.json              Chrome Manifest V3
background/service-worker.js
content/blocker.js         Skip / hide ads in the page
content/blocker.css        Early CSS hiding of ad surfaces
content/inject.js          Page-context player response cleanup
popup/                     Toggle, stats, donation UI
rules/rules.json           Network block rules
icons/                     Extension icons
```

## Notes

- YouTube changes often. If a new ad format slips through, refresh the tab or reload the extension on `chrome://extensions`.
- This is intended for personal / educational use. Publishing to the Chrome Web Store requires your own developer account and store listing compliance.
- Network blocking cannot catch every ad served from the same domains as normal video; the content script handles those cases.

## License

MIT — free to use, modify, and share.
