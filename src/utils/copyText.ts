export async function copyTextSafely(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard?.writeText && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the legacy selection copy path for LAN/http origins.
  }

  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.setAttribute('aria-hidden', 'true');
    // Keep the fallback selectable instead of display:none/opacity:0. Some browsers
    // reject execCommand('copy') for fully hidden controls on insecure LAN origins.
    area.style.position = 'fixed';
    area.style.left = '-10000px';
    area.style.top = '0';
    area.style.width = '2px';
    area.style.height = '2px';
    area.style.pointerEvents = 'none';
    area.style.zIndex = '-1';
    document.body.appendChild(area);
    area.focus({ preventScroll: true });
    area.select();
    area.setSelectionRange(0, area.value.length);
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } finally {
      document.body.removeChild(area);
    }
    return copied;
  } catch {
    return false;
  }
}
