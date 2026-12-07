import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react'
import { router } from '@inertiajs/react'
import type { SubscribeTheme } from '@/Components/SubscribeForm'
import { useIdleSubscribe } from '@/hooks/useIdleSubscribe'

const IDLE_MS = 60_000
const SubscribePopup = lazy(() =>
  import('@/Components/SubscribePopup').then((module) => ({ default: module.SubscribePopup })),
)
const DISMISS_KEY = 'subscribe-popup-dismissed'
type NewsletterPageProps = {
  newsletter?: { subscriberCount?: number; accountSubscribed?: boolean; offerAfterSignup?: boolean }
}
const AccountNewsletterOffer = lazy(() =>
  import('@/Components/AccountNewsletterOffer').then((module) => ({ default: module.AccountNewsletterOffer })),
)

/** Admin/authenticated pages (sidebar layout) never show the subscribe popup. */
function isAdminPath(pathname: string) {
  return pathname === '/profile' || pathname.startsWith('/admin')
}

function isArticlePath(pathname: string) {
  return /^\/blog\/.+/.test(pathname)
}

function pathnameOf(url: string) {
  return new URL(url, window.location.origin).pathname
}

function useIsAdminArea(initialUrl: string) {
  const [isAdmin, setIsAdmin] = useState(() => isAdminPath(new URL(initialUrl, 'http://localhost').pathname))

  useEffect(() => {
    return router.on('navigate', (event) => {
      setIsAdmin(isAdminPath(new URL(event.detail.page.url, window.location.origin).pathname))
    })
  }, [])

  return isAdmin
}

type SubscribeContextValue = {
  openPopup: (source: string, theme?: SubscribeTheme) => void
}

const SubscribeContext = createContext<SubscribeContextValue | null>(null)

export function useSubscribePopup() {
  const ctx = useContext(SubscribeContext)
  if (!ctx) throw new Error('useSubscribePopup must be used within a SubscribeProvider')
  return ctx
}

/** Mounted once around the whole app so the idle popup covers every public
 *  page, including Bio, which renders its own layout. */
export function SubscribeProvider({
  children,
  subscriberCount = 0,
  initialUrl = '/',
  initialAccountSubscribed = false,
  initialOffer = false,
}: {
  children: ReactNode
  subscriberCount?: number
  initialUrl?: string
  initialAccountSubscribed?: boolean
  initialOffer?: boolean
}) {
  const isAdminArea = useIsAdminArea(initialUrl)
  const [pathname, setPathname] = useState(() => new URL(initialUrl, 'http://localhost').pathname)
  const [open, setOpen] = useState(false)
  const [hasOpened, setHasOpened] = useState(false)
  const [source, setSource] = useState('idle-popup')
  const [theme, setTheme] = useState<SubscribeTheme>('slate')
  const [currentSubscriberCount, setCurrentSubscriberCount] = useState(subscriberCount)
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const [accountSubscribed, setAccountSubscribed] = useState(initialAccountSubscribed)
  const [offerOpen, setOfferOpen] = useState(initialOffer)

  useEffect(() => {
    return router.on('navigate', (event) => {
      setPathname(pathnameOf(event.detail.page.url))
      const nextCount = (event.detail.page.props as NewsletterPageProps).newsletter?.subscriberCount

      if (typeof nextCount === 'number') setCurrentSubscriberCount(nextCount)
      const newsletter = (event.detail.page.props as NewsletterPageProps).newsletter
      setAccountSubscribed(Boolean(newsletter?.accountSubscribed))
      if (newsletter?.offerAfterSignup) setOfferOpen(true)
    })
  }, [])

  const openPopup = useCallback(
    (nextSource: string, nextTheme: SubscribeTheme = 'slate') => {
      if (isAdminArea) return
      // Capture before lazy-loading the dialog's focus-management listeners.
      if (!open) {
        returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      }
      setSource(nextSource)
      setTheme(nextTheme)
      setHasOpened(true)
      setOpen(true)
    },
    [isAdminArea, open],
  )

  const closePopup = useCallback(() => {
    setOpen(false)
    sessionStorage.setItem(DISMISS_KEY, '1')
  }, [])

  // Newsletter emails link forwarded readers to ?subscribe=1.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has('subscribe') && !initialAccountSubscribed)
      openPopup('forwarded-email')
    // Checked once on the first page load only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useIdleSubscribe(
    () => openPopup('idle-popup'),
    IDLE_MS,
    DISMISS_KEY,
    // No idle nudge for a signed-in reader whose account email already gets it, or while the sign-up offer shows.
    !isAdminArea && !isArticlePath(pathname) && !accountSubscribed && !offerOpen,
  )

  return (
    <SubscribeContext.Provider value={{ openPopup }}>
      {children}
      {!isAdminArea && hasOpened && (
        <Suspense fallback={null}>
          <SubscribePopup
            open={open}
            onClose={closePopup}
            source={source}
            theme={theme}
            subscriberCount={currentSubscriberCount}
            returnFocusTo={returnFocusRef.current}
          />
        </Suspense>
      )}
      {offerOpen && (
        <Suspense fallback={null}>
          <AccountNewsletterOffer onClose={() => setOfferOpen(false)} />
        </Suspense>
      )}
    </SubscribeContext.Provider>
  )
}
