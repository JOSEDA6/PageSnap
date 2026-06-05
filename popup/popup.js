document.addEventListener('DOMContentLoaded', () => {
  i18n.init((lang) => {
    document.querySelector('#btn-lang span').textContent = lang === 'zh' ? 'EN' : '中文';
  });

  document.getElementById('btn-lang').addEventListener('click', () => {
    const next = i18n.getLang() === 'zh' ? 'en' : 'zh';
    i18n.setLang(next);
    document.querySelector('#btn-lang span').textContent = next === 'zh' ? 'EN' : '中文';
  });

  const views = {
    menu: document.getElementById('menu'),
    progress: document.getElementById('progress'),
    error: document.getElementById('error')
  };

  const els = {
    btnFullPage: document.getElementById('btn-full-page'),
    btnEnd: document.getElementById('btn-end'),
    btnCancel: document.getElementById('btn-cancel'),
    btnRetry: document.getElementById('btn-retry'),
    progressLabel: document.getElementById('progress-label'),
    progressPercent: document.getElementById('progress-percent'),
    progressFill: document.getElementById('progress-fill'),
    progressDetail: document.getElementById('progress-detail'),
    errorText: document.getElementById('error-text'),
    toast: document.getElementById('toast'),
    toggleOutput: document.getElementById('toggle-output-mode')
  };

  let outputMode = 'copy';

  // Load output mode preference
  chrome.storage.local.get('pagesnap_output_mode', (data) => {
    outputMode = data.pagesnap_output_mode || 'copy';
    els.toggleOutput.checked = outputMode === 'download';
  });

  els.toggleOutput.addEventListener('change', () => {
    outputMode = els.toggleOutput.checked ? 'download' : 'copy';
    chrome.storage.local.set({ pagesnap_output_mode: outputMode });
  });

  function showView(name) {
    Object.values(views).forEach(v => v.classList.add('hidden'));
    const target = views[name];
    target.classList.remove('hidden');
    target.style.opacity = '0';
    requestAnimationFrame(() => { target.style.opacity = '1'; });
  }

  function updateProgress(percent, label, detail) {
    els.progressFill.style.width = percent + '%';
    els.progressPercent.textContent = percent + '%';
    if (label) els.progressLabel.textContent = label;
    if (detail) els.progressDetail.textContent = detail;
  }

  function showError(message) {
    els.errorText.textContent = message;
    showView('error');
  }

  function showToast(message, duration = 2000) {
    els.toast.textContent = message;
    els.toast.classList.remove('hidden');
    setTimeout(() => els.toast.classList.add('show'), 10);
    setTimeout(() => {
      els.toast.classList.remove('show');
      setTimeout(() => els.toast.classList.add('hidden'), 300);
    }, duration);
  }

  function openResultPage() {
    chrome.tabs.create({ url: chrome.runtime.getURL('result/result.html') });
    window.close();
  }

  function copyImageToClipboard(dataUrl) {
    return fetch(dataUrl)
      .then(res => res.blob())
      .then(blob => navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob })
      ]));
  }

  function buildDownloadFilename(title, timestamp) {
    const clean = (title || 'screenshot')
      .replace(/[^a-zA-Z0-9\u4e00-\u9fff_-]/g, '_')
      .slice(0, 60);
    return `pagesnap-${clean}-${timestamp}.png`;
  }

  let captureInProgress = false;

  function handleCaptureResult(result) {
    if (outputMode === 'download') {
      const fname = buildDownloadFilename(result.title, result.timestamp);
      fetch(result.dataUrl)
        .then(res => res.blob())
        .then(blob => {
          const blobUrl = URL.createObjectURL(blob);
          chrome.downloads.download({ url: blobUrl, filename: fname, saveAs: true }, (downloadId) => {
            setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
            if (chrome.runtime.lastError) {
              showToast(i18n.t('capturedPreview'));
              setTimeout(() => openResultPage(), 1000);
            } else {
              showToast(i18n.t('capturedDownloaded'));
            }
          });
        })
        .catch(() => {
          showToast(i18n.t('capturedPreview'));
          setTimeout(() => openResultPage(), 1000);
        });
    } else {
      copyImageToClipboard(result.dataUrl).then(() => {
        showToast(i18n.t('capturedCopied'));
        setTimeout(() => window.close(), 1500);
      }).catch(() => {
        showToast(i18n.t('capturedPreview'));
        setTimeout(() => openResultPage(), 1000);
      });
    }
  }

  function finishCapture() {
    captureInProgress = false;
    chrome.storage.local.get('pagesnap_results', (data) => {
      const results = data.pagesnap_results || [];
      if (results.length === 0) {
        showError(i18n.t('captureFailed'));
        return;
      }
      handleCaptureResult(results[0]);
    });
  }

  // Full Page capture
  els.btnFullPage.addEventListener('click', () => {
    captureInProgress = true;
    showView('progress');
    updateProgress(0, i18n.t('capturingFull'), i18n.t('scrolling'));

    chrome.runtime.sendMessage({ action: 'captureFullPage' }, (response) => {
      if (chrome.runtime.lastError) {
        showError(chrome.runtime.lastError.message);
        return;
      }
      if (response && response.success) {
        finishCapture();
      } else if (response && response.cancelled) {
        captureInProgress = false;
        chrome.storage.local.remove('pagesnap_results');
        showView('menu');
      } else {
        showError(response?.error || i18n.t('captureFailed'));
      }
    });
  });

  // In-capture End/Cancel
  els.btnEnd.addEventListener('click', () => {
    if (!captureInProgress) return;
    els.btnEnd.disabled = true;
    els.btnCancel.disabled = true;
    updateProgress(parseInt(els.progressPercent.textContent) || 0, i18n.t('capturingFull'), 'Stopping...');
    chrome.runtime.sendMessage({ action: 'endCapture' }, (response) => {
      if (chrome.runtime.lastError) {
        els.btnEnd.disabled = false;
        els.btnCancel.disabled = false;
        showToast('Failed to send end signal');
      }
    });
  });

  els.btnCancel.addEventListener('click', () => {
    if (!captureInProgress) return;
    els.btnEnd.disabled = true;
    els.btnCancel.disabled = true;
    updateProgress(parseInt(els.progressPercent.textContent) || 0, i18n.t('capturingFull'), 'Cancelling...');
    chrome.runtime.sendMessage({ action: 'cancelCapture' }, (response) => {
      if (chrome.runtime.lastError) {
        els.btnEnd.disabled = false;
        els.btnCancel.disabled = false;
        showToast('Failed to send cancel signal');
      }
    });
  });

  els.btnRetry.addEventListener('click', () => showView('menu'));

  // Listen for progress updates from service worker
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.action === 'captureProgress') {
      updateProgress(msg.percent, i18n.t('capturingFull'), `${msg.percent}% complete`);
    }
  });
});
