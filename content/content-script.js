(() => {
  const RENDER_DELAY = 300;
  const LAZY_LOAD_WAIT = 500;

  function getPageMetrics() {
    const body = document.body;
    const html = document.documentElement;
    const totalHeight = Math.max(
      body.scrollHeight, body.offsetHeight,
      html.clientHeight, html.scrollHeight, html.offsetHeight
    );
    const totalWidth = Math.max(
      body.scrollWidth, body.offsetWidth,
      html.clientWidth, html.scrollWidth, html.offsetWidth
    );
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;
    const scrollY = window.scrollY || window.pageYOffset;
    return { totalHeight, totalWidth, viewportHeight, viewportWidth, scrollY };
  }

  function findStickyElements() {
    const stickies = { top: [], bottom: [] };
    const candidates = document.querySelectorAll(
      '[style*="position"], header, nav, footer, [class*="sticky"], [class*="fixed"], [class*="toolbar"], [class*="header"], [class*="nav"]'
    );
    const checked = new Set();
    for (const el of candidates) {
      if (checked.has(el)) continue;
      checked.add(el);
      const style = window.getComputedStyle(el);
      if (style.position === 'fixed' || style.position === 'sticky') {
        const rect = el.getBoundingClientRect();
        if (rect.height > 0 && rect.width > 100) {
          if (rect.top < window.innerHeight / 2) {
            stickies.top.push({ el, height: rect.height, bottom: rect.bottom });
          } else {
            stickies.bottom.push({ el, height: rect.height, top: rect.top });
          }
        }
      }
    }
    if (stickies.top.length === 0 && stickies.bottom.length === 0) {
      const all = document.querySelectorAll('*');
      for (const el of all) {
        if (checked.has(el)) continue;
        const style = window.getComputedStyle(el);
        if (style.position === 'fixed' || style.position === 'sticky') {
          const rect = el.getBoundingClientRect();
          if (rect.height > 0 && rect.width > 100) {
            if (rect.top < window.innerHeight / 2) {
              stickies.top.push({ el, height: rect.height, bottom: rect.bottom });
            } else {
              stickies.bottom.push({ el, height: rect.height, top: rect.top });
            }
          }
        }
      }
    }
    return stickies;
  }

  function hideStickyElements(stickies) {
    const hidden = [];
    [...stickies.top, ...stickies.bottom].forEach(s => {
      const orig = s.el.style.visibility;
      s.el.style.visibility = 'hidden';
      hidden.push({ el: s.el, orig });
    });
    return hidden;
  }

  function restoreStickyElements(hidden) {
    hidden.forEach(h => { h.el.style.visibility = h.orig; });
  }

  function waitForRender() {
    return new Promise(resolve => {
      requestAnimationFrame(() => {
        setTimeout(resolve, RENDER_DELAY);
      });
    });
  }

  function waitForLazyContent() {
    return new Promise(resolve => {
      let settled = false;
      const observer = new MutationObserver(() => {
        settled = true;
      });
      observer.observe(document.body, { childList: true, subtree: true });
      setTimeout(() => {
        observer.disconnect();
        if (settled) {
          setTimeout(resolve, RENDER_DELAY);
        } else {
          resolve();
        }
      }, LAZY_LOAD_WAIT);
    });
  }

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === 'getPageMetrics') {
      sendResponse(getPageMetrics());
      return true;
    }

    if (msg.action === 'prepareCapture') {
      const metrics = getPageMetrics();
      const stickies = findStickyElements();
      const stickyTopHeight = stickies.top.reduce((max, s) => Math.max(max, s.bottom), 0);
      const stickyBottomHeight = stickies.bottom.reduce((max, s) => Math.max(max, metrics.viewportHeight - s.top), 0);

      window.scrollTo(0, 0);

      sendResponse({
        ...metrics,
        stickyTopHeight: Math.round(stickyTopHeight),
        stickyBottomHeight: Math.round(stickyBottomHeight)
      });
      return true;
    }

    if (msg.action === 'scrollTo') {
      window.scrollTo(0, msg.y);
      waitForRender().then(() => waitForLazyContent()).then(() => {
        const actualY = window.scrollY || window.pageYOffset;
        sendResponse({ scrollY: actualY });
      });
      return true;
    }

    if (msg.action === 'hideStickyElements') {
      const stickies = findStickyElements();
      const hidden = hideStickyElements(stickies);
      window.__pagesnap_hidden = hidden;
      sendResponse({ ok: true });
      return true;
    }

    if (msg.action === 'restoreStickyElements') {
      if (window.__pagesnap_hidden) {
        restoreStickyElements(window.__pagesnap_hidden);
        window.__pagesnap_hidden = null;
      }
      sendResponse({ ok: true });
      return true;
    }

    if (msg.action === 'restoreScroll') {
      window.scrollTo(0, msg.y);
      sendResponse({ ok: true });
      return true;
    }

    if (msg.action === 'waitForPageReady') {
      if (document.readyState === 'complete') {
        waitForLazyContent().then(() => sendResponse({ ready: true }));
      } else {
        window.addEventListener('load', () => {
          waitForLazyContent().then(() => sendResponse({ ready: true }));
        }, { once: true });
      }
      return true;
    }
  });
})();
