import { toBlob } from 'html-to-image';
import { parkStamp } from './time';

const MAX_SIDE = 16000; // px per side: safe in every browser
const MAX_AREA = 8e6;   // total pixels (8 megapixels)

/** Export the element's whole scrolled content, without scrollbars, scaled down if it would be too big. */
function exportOptions(el) {
  const w = el.scrollWidth, h = el.scrollHeight;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_SIDE / w, MAX_SIDE / h, Math.sqrt(MAX_AREA / (w * h)));
  return {
    backgroundColor: getComputedStyle(el).getPropertyValue('--bg').trim() || '#fff',
    width: w,
    height: h,
    pixelRatio,
    style: { overflow: 'visible', height: `${h}px`, maxHeight: 'none' },
  };
}

async function render(el) {
  const blob = await toBlob(el, exportOptions(el));
  if (!blob) throw new Error('No image produced (too large for this browser?)');
  return blob;
}

/** Copy the element as a PNG. `notify(message)` reports the result. */
export async function copyImage(el, notify) {
  try {
    // hand the clipboard a promise so the write starts during the click (Safari requires this)
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': render(el) })]);
    notify('Copied to clipboard');
  } catch (e) {
    console.error('copyImage failed:', e);
    notify('Couldn’t copy to clipboard');
  }
}

/** The plots of the tab that's open (its [data-plots] area), for the Share menu. */
export function activePlots() {
  return document.querySelector('.ygh-app [data-view="active"] [data-plots]')
    ?? document.querySelector('.ygh-app [data-view="active"]');
}

/**
 * Save the element as an image. Where the browser can share files (phones), this opens the phone's
 * share menu (Save Image, Files, Messages…); otherwise it downloads YGH_<park time>.png.
 */
export async function shareOrSaveImage(el, notify) {
  try {
    const blob = await render(el);
    const file = new File([blob], `YGH_${parkStamp()}.png`, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'YGH plots' }); }
      catch (e) { if (e.name !== 'AbortError') throw e; } // closing the share menu isn't an error
      return;
    }
    download(blob);
    notify('Image saved');
  } catch (e) {
    console.error('shareOrSaveImage failed:', e);
    notify('Couldn’t save image');
  }
}

function download(blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `YGH_${parkStamp()}.png`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Download the element as YGH_<park time>.png. */
export async function saveImage(el, notify) {
  try {
    const url = URL.createObjectURL(await render(el));
    const a = document.createElement('a');
    a.href = url;
    a.download = `YGH_${parkStamp()}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify('Image saved');
  } catch (e) {
    console.error('saveImage failed:', e);
    notify('Couldn’t save image');
  }
}
