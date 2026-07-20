/**
 * YT AdBlocker — background service worker
 * Tracks block counts and keeps settings in sync.
 */

const DEFAULTS = {
  enabled: true,
  blockCount: 0,
  donationDismissed: false
};

chrome.runtime.onInstalled.addListener(async () => {
  const current = await chrome.storage.local.get(null);
  await chrome.storage.local.set({ ...DEFAULTS, ...current });
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "AD_BLOCKED") {
    chrome.storage.local.get(["blockCount"]).then(({ blockCount = 0 }) => {
      const next = blockCount + (message.count || 1);
      chrome.storage.local.set({ blockCount: next });
      sendResponse({ ok: true, blockCount: next });
    });
    return true;
  }

  if (message?.type === "GET_STATS") {
    chrome.storage.local.get(["enabled", "blockCount"]).then((data) => {
      sendResponse({
        enabled: data.enabled !== false,
        blockCount: data.blockCount || 0
      });
    });
    return true;
  }

  if (message?.type === "SET_ENABLED") {
    chrome.storage.local.set({ enabled: Boolean(message.enabled) }).then(() => {
      sendResponse({ ok: true, enabled: Boolean(message.enabled) });
    });
    return true;
  }

  return false;
});
