/**
 * Runs in the page context to neutralize ad config on ytInitialPlayerResponse
 * and related player objects when possible.
 */
(() => {
  "use strict";

  const cleanPlayerResponse = (response) => {
    if (!response || typeof response !== "object") return response;

    try {
      if (response.adPlacements) response.adPlacements = [];
      if (response.adSlots) response.adSlots = [];
      if (response.playerAds) response.playerAds = [];

      if (response.auxiliaryUi?.messageRenderers?.enforcementMessageViewModel) {
        delete response.auxiliaryUi.messageRenderers.enforcementMessageViewModel;
      }

      if (response.playerConfig?.audioConfig) {
        response.playerConfig.audioConfig.loudnessDb = undefined;
      }

      const playerAds =
        response.adBreakHeartbeatParams ||
        response.playbackTracking?.videostatsPlaybackUrl;
      void playerAds;

      if (Array.isArray(response.adPlacements)) {
        response.adPlacements.length = 0;
      }
    } catch {
      /* ignore */
    }

    return response;
  };

  const defineCleanGetter = (obj, key) => {
    if (!obj) return;
    let value = obj[key];
    try {
      Object.defineProperty(obj, key, {
        configurable: true,
        enumerable: true,
        get() {
          return cleanPlayerResponse(value);
        },
        set(next) {
          value = cleanPlayerResponse(next);
        }
      });
      if (value) cleanPlayerResponse(value);
    } catch {
      /* already defined or non-configurable */
    }
  };

  defineCleanGetter(window, "ytInitialPlayerResponse");
  defineCleanGetter(window, "ytInitialData");

  const originalFetch = window.fetch;
  if (typeof originalFetch === "function") {
    window.fetch = async function patchedFetch(input, init) {
      const response = await originalFetch.call(this, input, init);
      try {
        const url = typeof input === "string" ? input : input?.url || "";
        if (
          /\/youtubei\/v1\/player/.test(url) ||
          /\/youtubei\/v1\/next/.test(url)
        ) {
          const clone = response.clone();
          const data = await clone.json();
          cleanPlayerResponse(data);
          return new Response(JSON.stringify(data), {
            status: response.status,
            statusText: response.statusText,
            headers: response.headers
          });
        }
      } catch {
        /* fall through to original response */
      }
      return response;
    };
  }

  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function patchedOpen(method, url, ...rest) {
    this.__ytAdBlockerUrl = String(url || "");
    return originalOpen.call(this, method, url, ...rest);
  };

  XMLHttpRequest.prototype.send = function patchedSend(...args) {
    this.addEventListener("readystatechange", function onReady() {
      if (this.readyState !== 4) return;
      const url = this.__ytAdBlockerUrl || "";
      if (!/\/youtubei\/v1\/(player|next)/.test(url)) return;
      try {
        const data = JSON.parse(this.responseText);
        cleanPlayerResponse(data);
        Object.defineProperty(this, "responseText", {
          configurable: true,
          get: () => JSON.stringify(data)
        });
        Object.defineProperty(this, "response", {
          configurable: true,
          get: () => JSON.stringify(data)
        });
      } catch {
        /* ignore */
      }
    });
    return originalSend.apply(this, args);
  };
})();
