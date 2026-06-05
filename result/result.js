document.addEventListener('DOMContentLoaded', () => {
  i18n.init();

  const preview = document.getElementById('preview');
  const tabs = document.getElementById('tabs');
  const infoTitle = document.getElementById('info-title');
  const infoSize = document.getElementById('info-size');
  const btnCopy = document.getElementById('btn-copy');
  const btnDownload = document.getElementById('btn-download');
  const btnDownloadAll = document.getElementById('btn-download-all');
  const btnNew = document.getElementById('btn-new');
  const toast = document.getElementById('toast');

  let results = [];
  let activeIndex = 0;

  chrome.storage.local.get('pagesnap_results', (data) => {
    results = data.pagesnap_results || [];
    if (results.length === 0) {
      preview.innerHTML = `<div class="preview-loading">${i18n.t('noScreenshots')}</div>`;
      return;
    }

    if (results.length > 1) {
      tabs.classList.remove('hidden');
      btnDownloadAll.classList.remove('hidden');
      renderTabs();
    }

    showImage(0);
  });

  function renderTabs() {
    tabs.innerHTML = '';
    results.forEach((r, i) => {
      const tab = document.createElement('button');
      tab.className = 'tab' + (i === activeIndex ? ' active' : '');
      tab.textContent = r.title || `Page ${i + 1}`;
      tab.addEventListener('click', () => showImage(i));
      tabs.appendChild(tab);
    });
  }

  function showImage(index) {
    activeIndex = index;
    const result = results[index];

    preview.innerHTML = '';
    const img = document.createElement('img');
    img.src = result.dataUrl;
    img.alt = result.title || 'Screenshot';
    img.addEventListener('load', () => {
      infoSize.textContent = `${img.naturalWidth} x ${img.naturalHeight}px`;
    });
    preview.appendChild(img);

    infoTitle.textContent = result.title || 'Screenshot';
    infoSize.textContent = '';

    if (results.length > 1) {
      renderTabs();
    }
  }

  btnCopy.addEventListener('click', async () => {
    try {
      const result = results[activeIndex];
      const response = await fetch(result.dataUrl);
      const blob = await response.blob();

      const pngBlob = blob.type === 'image/png' ? blob : await convertToPng(blob);

      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': pngBlob })
      ]);
      showToast(i18n.t('copiedToClipboard'));
    } catch (err) {
      console.error('Copy failed:', err);
      showToast(i18n.t('copyFailed'));
    }
  });

  btnDownload.addEventListener('click', () => {
    downloadImage(activeIndex);
  });

  btnDownloadAll.addEventListener('click', async () => {
    for (let i = 0; i < results.length; i++) {
      downloadImage(i);
      if (i < results.length - 1) {
        await new Promise(r => setTimeout(r, 300));
      }
    }
  });

  btnNew.addEventListener('click', () => {
    window.close();
  });

  function downloadImage(index) {
    const result = results[index];

    let domain = 'page';
    try {
      domain = new URL(result.url).hostname.replace(/\./g, '-');
    } catch {}

    const timestamp = new Date(result.timestamp).toISOString().slice(0, 19).replace(/[T:]/g, '-');
    const filename = `pagesnap-${domain}-${timestamp}.png`;

    fetch(result.dataUrl)
      .then(res => res.blob())
      .then(blob => {
        const blobUrl = URL.createObjectURL(blob);
        chrome.downloads.download({ url: blobUrl, filename: filename, saveAs: true }, () => {
          setTimeout(() => URL.revokeObjectURL(blobUrl), 30000);
        });
      });
  }

  async function convertToPng(blob) {
    const img = await createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.remove('hidden');
    toast.classList.add('show');
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.classList.add('hidden'), 300);
    }, 2000);
  }
});
