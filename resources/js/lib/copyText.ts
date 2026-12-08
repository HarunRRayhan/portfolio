// Copy text to the clipboard. Call it from a click handler: both paths need a user gesture.

function legacyCopy(text: string): boolean {
  if (typeof document === 'undefined' || !document.body) return false

  const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.setAttribute('aria-hidden', 'true')
  area.tabIndex = -1
  area.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none'
  document.body.appendChild(area)

  try {
    area.select()
    area.setSelectionRange(0, text.length)
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    area.remove()
    previous?.focus({ preventScroll: true })
  }
}

/** Resolves true when the text reached the clipboard. Falls back to a hidden textarea when the Clipboard API is
 *  missing (insecure context) or refuses (permission denied). */
export async function copyText(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && typeof navigator.clipboard?.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // Permission denied or no focus: try the legacy path below.
    }
  }

  return legacyCopy(text)
}
