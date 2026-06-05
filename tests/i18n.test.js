import { describe, it, expect, beforeEach, vi } from 'vitest';

describe('i18n', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    i18n.setLang('en');
  });

  describe('t() — translation', () => {
    it('returns English string for known key', () => {
      expect(i18n.t('snapFullPage')).toBe('Snap Full Page');
    });

    it('returns Chinese string after switching to zh', () => {
      i18n.setLang('zh');
      expect(i18n.t('snapFullPage')).toBe('截取全页');
    });

    it('returns key if translation not found', () => {
      expect(i18n.t('nonexistent_key')).toBe('nonexistent_key');
    });

    it('returns English after switching back from Chinese', () => {
      i18n.setLang('zh');
      i18n.setLang('en');
      expect(i18n.t('snapFullPage')).toBe('Snap Full Page');
    });
  });

  describe('setLang() — language switching', () => {
    it('persists language to chrome.storage.local', () => {
      i18n.setLang('zh');
      expect(chrome.storage.local.set).toHaveBeenCalledWith(
        { pagesnap_lang: 'zh' }
      );
    });

    it('returns correct value from getLang()', () => {
      i18n.setLang('zh');
      expect(i18n.getLang()).toBe('zh');
    });
  });

  describe('output mode toggle translations', () => {
    it('has afterCapture key', () => {
      expect(i18n.t('afterCapture')).toBe('After capture:');
    });

    it('has modeCopy key', () => {
      expect(i18n.t('modeCopy')).toBe('Copy');
    });

    it('has modeDownload key', () => {
      expect(i18n.t('modeDownload')).toBe('Download');
    });

    it('has capturedDownloaded key', () => {
      expect(i18n.t('capturedDownloaded')).toBe('Saved to downloads!');
    });
  });

  describe('confirm view translations', () => {
    it('has endCapture key', () => {
      expect(i18n.t('endCapture')).toBe('End');
    });

    it('has cancelCapture key', () => {
      expect(i18n.t('cancelCapture')).toBe('Cancel');
    });

    it('has confirmHeading key', () => {
      expect(i18n.t('confirmHeading')).toBe('Screenshot ready');
    });

    it('has endCapture zh key', () => {
      i18n.setLang('zh');
      expect(i18n.t('endCapture')).toBe('结束');
    });

    it('has cancelCapture zh key', () => {
      i18n.setLang('zh');
      expect(i18n.t('cancelCapture')).toBe('取消');
    });
  });

  describe('result page translations', () => {
    it('has copyToClipboard key', () => {
      expect(i18n.t('copyToClipboard')).toBeTruthy();
    });

    it('has downloadPNG key', () => {
      expect(i18n.t('downloadPNG')).toBeTruthy();
    });

    it('has noScreenshots key', () => {
      expect(i18n.t('noScreenshots')).toBeTruthy();
    });
  });
});
