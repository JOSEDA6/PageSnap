const i18n = (() => {
  const strings = {
    en: {
      snapFullPage: 'Snap Full Page',
      snapFullPageDesc: 'Capture entire page as one image',
      afterCapture: 'After capture:',
      modeCopy: 'Copy',
      modeDownload: 'Download',
      capturing: 'Capturing...',
      capturingFull: 'Capturing full page...',
      scrolling: 'Scrolling and capturing...',
      confirmHeading: 'Screenshot ready',
      endCapture: 'End',
      endCaptureTooltip: 'Proceed to save',
      cancelCapture: 'Cancel',
      cancelCaptureTooltip: 'Return to main menu',
      capturedCopied: 'Captured & copied to clipboard!',
      capturedDownloaded: 'Saved to downloads!',
      capturedPreview: 'Captured! Opening preview...',
      captureFailed: 'Capture failed. Please try again.',
      tryAgain: 'Try Again',
      // Result page
      loadingScreenshot: 'Loading screenshot...',
      copyToClipboard: 'Copy to Clipboard',
      downloadPNG: 'Download PNG',
      downloadAll: 'Download All',
      copiedToClipboard: 'Copied to clipboard!',
      copyFailed: 'Copy failed - try downloading instead',
      noScreenshots: 'No screenshots found.',
    },
    zh: {
      snapFullPage: '截取全页',
      snapFullPageDesc: '将整页截取为一张长图',
      afterCapture: '截取后：',
      modeCopy: '复制',
      modeDownload: '下载',
      capturing: '截取中...',
      capturingFull: '正在截取全页...',
      scrolling: '滚动并捕获中...',
      confirmHeading: '截图已就绪',
      endCapture: '结束',
      endCaptureTooltip: '进入保存流程',
      cancelCapture: '取消',
      cancelCaptureTooltip: '返回主界面',
      capturedCopied: '已截取并复制到剪贴板！',
      capturedDownloaded: '已保存到下载目录！',
      capturedPreview: '已截取！正在打开预览...',
      captureFailed: '截取失败，请重试。',
      tryAgain: '重试',
      // Result page
      loadingScreenshot: '加载截图中...',
      copyToClipboard: '复制到剪贴板',
      downloadPNG: '下载 PNG',
      downloadAll: '下载全部',
      copiedToClipboard: '已复制到剪贴板！',
      copyFailed: '复制失败 - 请尝试下载',
      noScreenshots: '未找到截图。',
    }
  };

  let lang = 'en';

  function t(key) {
    return strings[lang][key] || key;
  }

  function setLang(newLang) {
    lang = newLang;
    chrome.storage.local.set({ pagesnap_lang: lang });
    updateDOM();
  }

  function updateDOM() {
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      const text = t(key);
      if (text) el.textContent = text;
    });
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  }

  function init(callback) {
    chrome.storage.local.get('pagesnap_lang', (data) => {
      lang = data.pagesnap_lang || 'en';
      updateDOM();
      if (callback) callback(lang);
    });
  }

  return { t, setLang, init, getLang: () => lang };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { i18n };
}
