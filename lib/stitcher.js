const MAX_CANVAS_DIM = 32768;

const PageStitcher = {
  stitch(frames, metrics) {
    const { totalHeight, viewportWidth, viewportHeight, stickyTopHeight, stickyBottomHeight } = metrics;
    const dpr = frames[0].dpr || 1;

    const canvasWidth = Math.min(viewportWidth * dpr, MAX_CANVAS_DIM);
    const canvasHeight = Math.min(totalHeight * dpr, MAX_CANVAS_DIM);

    const canvas = new OffscreenCanvas(canvasWidth, canvasHeight);
    const ctx = canvas.getContext('2d');

    const n = frames.length;

    for (let i = 0; i < n; i++) {
      const frame = frames[i];
      const img = frame.bitmap;
      const scrollY = frame.scrollY || 0;
      const imgWidth = img.width;
      const imgHeight = img.height;

      if (i === 0 && n === 1) {
        const h = Math.min(imgHeight, canvasHeight);
        ctx.drawImage(img, 0, 0, imgWidth, h, 0, 0, imgWidth, h);
      } else if (i === 0) {
        const cropBottom = stickyBottomHeight * dpr;
        const h = Math.min(imgHeight - cropBottom, canvasHeight);
        ctx.drawImage(img, 0, 0, imgWidth, h, 0, 0, imgWidth, h);
      } else {
        const cropTop = stickyTopHeight * dpr;
        const cropBottom = i === n - 1 ? 0 : stickyBottomHeight * dpr;
        const srcH = imgHeight - cropTop - cropBottom;
        const destY = Math.round((scrollY + stickyTopHeight) * dpr);

        if (srcH > 0 && destY < canvasHeight) {
          const drawH = Math.min(srcH, canvasHeight - destY);
          ctx.drawImage(img, 0, cropTop, imgWidth, drawH, 0, destY, imgWidth, drawH);
        }
      }

      img.close();
    }

    const finalHeight = Math.min(totalHeight * dpr, canvasHeight);
    const finalCanvas = new OffscreenCanvas(canvasWidth, finalHeight);
    const fctx = finalCanvas.getContext('2d');
    fctx.drawImage(canvas, 0, 0, canvasWidth, finalHeight, 0, 0, canvasWidth, finalHeight);

    return finalCanvas.convertToBlob({ type: 'image/png' });
  },

  async bitmapFromDataUrl(dataUrl) {
    const response = await fetch(dataUrl);
    const blob = await response.blob();
    return createImageBitmap(blob);
  }
};

if (typeof self !== 'undefined') {
  self.PageStitcher = PageStitcher;
}
