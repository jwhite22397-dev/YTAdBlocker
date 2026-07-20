/**
 * YT AdBlocker popup
 *
 * Replace DONATION_URL with your own Buy Me a Coffee / Ko-fi / PayPal link.
 * The extension remains fully free either way.
 */

const DONATION_URL = "https://www.buymeacoffee.com/";

const enabledToggle = document.getElementById("enabledToggle");
const statusText = document.getElementById("statusText");
const blockCountEl = document.getElementById("blockCount");
const donateSection = document.getElementById("donateSection");
const donateBtn = document.getElementById("donateBtn");
const dismissDonate = document.getElementById("dismissDonate");

function formatCount(n) {
  return new Intl.NumberFormat().format(Number(n) || 0);
}

function renderStatus(enabled) {
  enabledToggle.checked = Boolean(enabled);
  statusText.textContent = enabled ? "On" : "Off";
  statusText.classList.toggle("status-on", enabled);
  statusText.classList.toggle("status-off", !enabled);
}

async function load() {
  donateBtn.href = DONATION_URL;

  const data = await chrome.storage.local.get([
    "enabled",
    "blockCount",
    "donationDismissed"
  ]);

  renderStatus(data.enabled !== false);
  blockCountEl.textContent = formatCount(data.blockCount || 0);

  if (data.donationDismissed) {
    donateSection.classList.add("hidden");
  }
}

enabledToggle.addEventListener("change", async () => {
  const enabled = enabledToggle.checked;
  renderStatus(enabled);
  await chrome.storage.local.set({ enabled });
  chrome.runtime.sendMessage({ type: "SET_ENABLED", enabled });
});

dismissDonate.addEventListener("click", async () => {
  donateSection.classList.add("hidden");
  await chrome.storage.local.set({ donationDismissed: true });
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.blockCount) {
    blockCountEl.textContent = formatCount(changes.blockCount.newValue || 0);
  }
  if (changes.enabled) {
    renderStatus(changes.enabled.newValue !== false);
  }
});

load();
