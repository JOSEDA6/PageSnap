importScripts('/lib/stitcher.js');

const CAPTURE_DELAY = 150;

// Interrupt signal: null = running, 'end' = stop & save partial, 'cancel' = abort
let captureAbort = null;

async function sendToTab(tabId, message) {
  return chrome.tabs.sendMessage(tabId, message);
}

async function ensureContentScript(tabId) {
  try {
    await sendToTab(tabId, { action: 'getPageMetrics' });
  } catch {
    if (captureAbort) return;
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['content/content-script.js']
    });
    if (captureAbort) return;
    await new Promise(r => setTimeout(r, 200));
  }
  if (captureAbort) return;
  try {
    await Promise.race([
      sendToTab(tabId, { action: 'waitForPageReady' }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Page load timed out')), 10000))
    ]);
  } catch {
    // Continue even if page isn't fully loaded after timeout
  }
}

async function captureFullPage(tabId, onProgress) {
  await ensureContentScript(tabId);
  if (captureAbort) return null;

  const originalScroll = await sendToTab(tabId, { action: 'getPageMetrics' });
  if (captureAbort) return null;
  const metrics = await sendToTab(tabId, { action: 'prepareCapture' });
  if (captureAbort) return null;

  const { totalHeight, viewportHeight, viewportWidth, stickyTopHeight, stickyBottomHeight } = metrics;

  const effectiveViewport = viewportHeight - stickyTopHeight - stickyBottomHeight;
  const stepSize = Math.max(effectiveViewport - 20, viewportHeight / 2);

  const totalSteps = Math.ceil((totalHeight - viewportHeight) / stepSize) + 1;
  const frames = [];

  await sendToTab(tabId, { action: 'scrollTo', y: 0 });
  await delay(CAPTURE_DELAY);

  let lastScrollY = 0;

  for (let i = 0; i < totalSteps; i++) {
    if (captureAbort) break;

    const scrollY = i === 0 ? 0 : Math.min(i * stepSize, totalHeight - viewportHeight);
    lastScrollY = scrollY;

    if (i > 0) {
      await sendToTab(tabId, { action: 'scrollTo', y: scrollY });
      if (captureAbort) break;
      await delay(CAPTURE_DELAY);
      if (captureAbort) break;

      await sendToTab(tabId, { action: 'hideStickyElements' });
      await delay(50);
      if (captureAbort) break;
    }

    const dataUrl = await chrome.tabs.captureVisibleTab(null, { format: 'png' });
    if (captureAbort) break;

    if (i > 0) {
      await sendToTab(tabId, { action: 'restoreStickyElements' });
    }

    const bitmap = await PageStitcher.bitmapFromDataUrl(dataUrl);
    const dpr = bitmap.width / viewportWidth;

    frames.push({ bitmap, scrollY, dpr });

    if (onProgress) {
      onProgress(Math.round(((i + 1) / totalSteps) * 100));
    }
  }

  await sendToTab(tabId, { action: 'restoreScroll', y: originalScroll.scrollY || 0 });

  if (frames.length === 0) return null;

  // If ended early by user, use only the captured portion
  const effectiveTotalHeight = captureAbort === 'end'
    ? Math.min(lastScrollY + viewportHeight, totalHeight)
    : totalHeight;

  const blob = await PageStitcher.stitch(frames, {
    totalHeight: effectiveTotalHeight,
    viewportWidth,
    viewportHeight,
    stickyTopHeight: stickyTopHeight || 0,
    stickyBottomHeight: stickyBottomHeight || 0
  });

  return blob;
}

function delay(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  // Interrupt signals — set flag checked by the capture loop
  if (msg.action === 'endCapture') {
    captureAbort = 'end';
    sendResponse({ ok: true });
    return;
  }
  if (msg.action === 'cancelCapture') {
    captureAbort = 'cancel';
    sendResponse({ ok: true });
    return;
  }

  if (msg.action === 'captureFullPage') {
    (async () => {
      try {
        captureAbort = null; // Reset for new capture
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        const blob = await captureFullPage(tab.id, (percent) => {
          chrome.runtime.sendMessage({ action: 'captureProgress', percent }).catch(() => {});
        });

        // User cancelled — discard everything
        if (captureAbort === 'cancel') {
          sendResponse({ success: false, cancelled: true });
          return;
        }

        // Aborted before any frames captured — treat as cancel
        if (!blob) {
          sendResponse({ success: false, cancelled: true });
          return;
        }

        const dataUrl = await blobToDataUrl(blob);

        await chrome.storage.local.set({
          pagesnap_results: [{
            dataUrl,
            title: tab.title || 'Untitled',
            url: tab.url,
            timestamp: Date.now()
          }]
        });

        sendResponse({ success: true });
      } catch (err) {
        console.error('PageSnap capture error:', err);
        sendResponse({ success: false, error: err.message });
      }
    })();
    return true;
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'capture-full-page') {
    try {
      captureAbort = null;
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const blob = await captureFullPage(tab.id, (percent) => {
        chrome.runtime.sendMessage({ action: 'captureProgress', percent }).catch(() => {});
      });

      if (captureAbort === 'cancel') return;
      if (!blob) return;

      const dataUrl = await blobToDataUrl(blob);

      await chrome.storage.local.set({
        pagesnap_results: [{
          dataUrl,
          title: tab.title || 'Untitled',
          url: tab.url,
          timestamp: Date.now()
        }]
      });

      chrome.tabs.create({ url: chrome.runtime.getURL('result/result.html') });
    } catch (err) {
      console.error('PageSnap command capture error:', err);
    }
  }
});
