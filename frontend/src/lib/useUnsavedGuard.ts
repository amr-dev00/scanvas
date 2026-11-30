import { useEffect } from 'react'

/**
 * Asks before unsaved work is lost: closing or reloading the tab, or following a link in this tab.
 * The browser's Back button is not covered; BrowserRouter cannot block it.
 */
export function useUnsavedGuard(dirty: boolean, message: string): void {
  useEffect(() => {
    if (!dirty) return

    function onBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault()
      e.returnValue = ''
    }

    function onClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const link = (e.target as Element | null)?.closest?.('a[href]')
      if (!link || link.hasAttribute('download')) return
      const target = link.getAttribute('target')
      if (target && target !== '_self') return
      // A hash on this page, such as the skip link, loses nothing.
      if (link.getAttribute('href')?.startsWith('#')) return
      // React Router ignores a click that is already prevented.
      if (!window.confirm(message)) e.preventDefault()
    }

    window.addEventListener('beforeunload', onBeforeUnload)
    // Capture, so this runs before the router's own click handler.
    document.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload)
      document.removeEventListener('click', onClick, true)
    }
  }, [dirty, message])
}
