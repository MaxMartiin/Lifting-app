// Keeps the installed app up to date without re-adding it to the home screen.
//
// The service worker (skipWaiting + clientsClaim) takes over as soon as a new version
// is downloaded. When that happens the app reloads into the new version, but only
// once no API request is in flight, so an update can never cut off a save.
// The workout in progress is in localStorage, so it survives the reload.
//
// iOS home-screen apps resume rather than reload, so the app also checks for a new
// version each time it comes back to the foreground, not just at launch.
import { Workbox } from 'workbox-window'
import { whenIdle } from './api.js'

export function registerUpdates() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return

  const wb = new Workbox('/sw.js', { scope: '/' })

  // A version found after this page loaded is "external"; one found at registration is an "update".
  // Either way, once it controls the page, reload into it. The very first install (neither flag) needs no reload.
  wb.addEventListener('controlling', (event) => {
    if (event.isUpdate || event.isExternal) whenIdle().then(() => window.location.reload())
  })

  wb.register().then((registration) => {
    if (!registration) return
    const check = () => {
      if (navigator.onLine && document.visibilityState === 'visible') registration.update().catch(() => {})
    }
    document.addEventListener('visibilitychange', check)
    window.addEventListener('focus', check)
  })
}
