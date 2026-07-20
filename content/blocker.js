/**
 * YT AdBlocker — content script
 * Hides UI ads, auto-skips video ads, and dismisses anti-adblock prompts.
 */

(() => {
  "use strict";

  const STATE = {
    enabled: true,
    lastSkipAt: 0,
    observer: null
  };

  const SKIP_COOLDOWN_MS = 400;
  const TICK_MS = 250;

  const AD_SELECTORS = [
    ".ytp-ad-module",
    ".ytp-ad-player-overlay",
    ".ytp-ad-player-overlay-layout",
    ".ytp-ad-overlay-container",
    ".ytp-ad-image-overlay",
    ".ytp-ad-text-overlay",
    ".ytp-ad-progress",
    ".ytp-ad-progress-list",
    ".video-ads",
    ".ytp-ad-action-interstitial",
    "#player-ads",
    "#masthead-ad",
    "ytd-ad-slot-renderer",
    "ytd-banner-promo-renderer",
    "ytd-statement-banner-renderer",
    "ytd-in-feed-ad-layout-renderer",
    "ytd-promoted-sparkles-web-renderer",
    "ytd-promoted-video-renderer",
    "ytd-player-legacy-desktop-watch-ads-renderer",
    "ytd-action-companion-ad-renderer",
    "ytd-display-ad-renderer",
    "ytd-rich-item-renderer:has(ytd-ad-slot-renderer)",
    "ytd-reel-video-renderer:has(ytd-ad-slot-renderer)",
    "#panels ytd-engagement-panel-section-list-renderer[target-id='engagement-panel-ads']",
    "tp-yt-paper-dialog:has(#feedback)",
    ".ytmusic-mealbar-promo-renderer",
    "ytm-promoted-sparkles-text-search-renderer",
    "ytm-companion-ad-renderer"
  ];

  const SKIP_BUTTON_SELECTORS = [
    ".ytp-ad-skip-button",
    ".ytp-ad-skip-button-modern",
    ".ytp-skip-ad-button",
    ".ytp-ad-skip-button-container button",
    "button.ytp-ad-skip-button-modern",
    ".ytp-ad-skip-button-slot button",
    "#skip-button\\:3",
    ".ytp-ad-overlay-close-button"
  ];

  const ANTI_ADBLOCK_SELECTORS = [
    "tp-yt-paper-dialog ytd-enforcement-message-view-model",
    "ytd-enforcement-message-view-model",
    "#dismiss-button",
    ".ytd-popup-container ytd-modal-with-title-and-button-renderer"
  ];

  function notifyBlocked(count = 1) {
    try {
      chrome.runtime.sendMessage({ type: "AD_BLOCKED", count });
    } catch {
      /* extension context may be invalidated during navigation */
    }
  }

  function hideNode(node) {
    if (!node || node.dataset?.ytAdBlockerHidden === "1") return false;
    node.dataset.ytAdBlockerHidden = "1";
    node.style.setProperty("display", "none", "important");
    node.style.setProperty("visibility", "hidden", "important");
    node.style.setProperty("height", "0", "important");
    node.style.setProperty("max-height", "0", "important");
    node.style.setProperty("overflow", "hidden", "important");
    node.style.setProperty("pointer-events", "none", "important");
    notifyBlocked(1);
    return true;
  }

  function hideStaticAds() {
    let hidden = 0;
    for (const selector of AD_SELECTORS) {
      let nodes;
      try {
        nodes = document.querySelectorAll(selector);
      } catch {
        continue;
      }
      nodes.forEach((node) => {
        if (hideNode(node)) hidden += 1;
      });
    }
    return hidden;
  }

  function clickIfVisible(el) {
    if (!el) return false;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") return false;
    el.click();
    return true;
  }

  function trySkipAd() {
    const now = Date.now();
    if (now - STATE.lastSkipAt < SKIP_COOLDOWN_MS) return false;

    for (const selector of SKIP_BUTTON_SELECTORS) {
      const btn = document.querySelector(selector);
      if (clickIfVisible(btn)) {
        STATE.lastSkipAt = now;
        notifyBlocked(1);
        return true;
      }
    }
    return false;
  }

  function isAdPlaying() {
    const player = document.querySelector(".html5-video-player");
    if (!player) return false;
    return (
      player.classList.contains("ad-showing") ||
      player.classList.contains("ad-interrupting") ||
      Boolean(document.querySelector(".ytp-ad-player-overlay, .ytp-ad-text, .video-ads .ad-container"))
    );
  }

  function forceFinishVideoAd() {
    if (!isAdPlaying()) return false;

    const video = document.querySelector("video.html5-main-video, .html5-video-container video, video");
    if (!video) return false;

    try {
      // Jump near the end so YouTube advances past the ad quickly.
      if (Number.isFinite(video.duration) && video.duration > 0) {
        video.currentTime = Math.max(0, video.duration - 0.2);
      } else {
        video.currentTime = 1e6;
      }
      video.playbackRate = 16;
      video.muted = true;
      notifyBlocked(1);
      return true;
    } catch {
      return false;
    }
  }

  function restorePlaybackRate() {
    if (isAdPlaying()) return;
    const video = document.querySelector("video.html5-main-video, .html5-video-container video, video");
    if (video && video.playbackRate > 2) {
      video.playbackRate = 1;
    }
  }

  function dismissAntiAdblock() {
    // Close common enforcement / “ad blockers are not allowed” dialogs.
    const closeButtons = document.querySelectorAll(
      [
        "yt-button-renderer#dismiss-button button",
        "#dismiss-button button",
        "ytd-enforcement-message-view-model button",
        ".ytp-ad-overlay-close-button",
        "tp-yt-paper-dialog #close-button",
        "button[aria-label='Close']",
        "button[aria-label='No thanks']"
      ].join(",")
    );

    let dismissed = false;
    closeButtons.forEach((btn) => {
      if (clickIfVisible(btn)) dismissed = true;
    });

    ANTI_ADBLOCK_SELECTORS.forEach((selector) => {
      document.querySelectorAll(selector).forEach((node) => {
        const dialog = node.closest("tp-yt-paper-dialog, ytd-popup-container, .ytd-popup-container") || node;
        if (hideNode(dialog)) dismissed = true;
      });
    });

    // Remove backdrop that locks scrolling when a modal is forced.
    document.querySelectorAll("tp-yt-iron-overlay-backdrop, .iron-overlay-backdrop").forEach((el) => {
      hideNode(el);
      dismissed = true;
    });

    if (dismissed) {
      document.documentElement.style.removeProperty("overflow");
      document.body?.style.removeProperty("overflow");
    }

    return dismissed;
  }

  function tick() {
    if (!STATE.enabled) return;
    hideStaticAds();
    trySkipAd();
    forceFinishVideoAd();
    restorePlaybackRate();
    dismissAntiAdblock();
  }

  function startObserver() {
    if (STATE.observer) return;
    STATE.observer = new MutationObserver(() => {
      if (!STATE.enabled) return;
      hideStaticAds();
      trySkipAd();
      dismissAntiAdblock();
    });
    STATE.observer.observe(document.documentElement || document, {
      childList: true,
      subtree: true
    });
  }

  function injectPageScript() {
    try {
      const script = document.createElement("script");
      script.src = chrome.runtime.getURL("content/inject.js");
      script.async = false;
      (document.documentElement || document.head || document.body).appendChild(script);
      script.remove();
    } catch {
      /* ignore */
    }
  }

  async function loadSettings() {
    try {
      const { enabled } = await chrome.storage.local.get(["enabled"]);
      STATE.enabled = enabled !== false;
      document.documentElement.classList.toggle("yt-adblocker-off", !STATE.enabled);
    } catch {
      STATE.enabled = true;
    }
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes.enabled) return;
    STATE.enabled = changes.enabled.newValue !== false;
    document.documentElement.classList.toggle("yt-adblocker-off", !STATE.enabled);
  });

  async function init() {
    await loadSettings();
    injectPageScript();
    startObserver();
    tick();
    setInterval(tick, TICK_MS);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }

  // YouTube is a SPA — re-run on navigation.
  let lastHref = location.href;
  setInterval(() => {
    if (location.href !== lastHref) {
      lastHref = location.href;
      tick();
    }
  }, 1000);
})();
