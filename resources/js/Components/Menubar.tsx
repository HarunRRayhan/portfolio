'use client'

import * as React from 'react'
import { Link, router, usePage } from '@inertiajs/react'
import { cn } from '@/lib/utils'
import { Logo } from './Logo'
import {
  ArrowRight,
  Briefcase,
  Calendar,
  ChevronDown,
  CircleUser,
  Heart,
  Link2,
  LogOut,
  Mail,
  Menu,
  Package,
  Presentation,
  SquareTerminal,
  Trophy,
  User,
  Video,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import UserAvatar from '@/Components/UserAvatar'
const MobileNavigation = React.lazy(() => import('@/Components/MobileNavigation'))

const mainNavItems = [
  { name: 'Home', href: '/' },
  { name: 'Services', href: '/services', accent: true },
  { name: 'Roadmaps', href: '/roadmaps' },
  { name: 'Blog', href: '/blog' },
]

type MoreItem = {
  name: string
  href: string
  icon: LucideIcon
  description: string
  featured?: boolean
}

type MoreGroup = {
  title: string
  items: MoreItem[]
}

const moreGroups: MoreGroup[] = [
  {
    title: 'Work with me',
    items: [
      {
        name: 'Case Studies',
        href: '/case-studies',
        icon: Briefcase,
        description: 'Real engagements, with the client name left out.',
      },
      {
        name: 'Sponsor my work',
        href: '/sponsor-me',
        icon: Heart,
        description: 'Help keep the writing and tools free.',
        featured: true,
      },
    ],
  },
  {
    title: 'Things I make',
    items: [
      { name: 'Products', href: '/products', icon: Package, description: 'Tools and products I build and run.' },
      {
        name: 'RayStack',
        href: '/raystack',
        icon: SquareTerminal,
        description: 'Open-source skills for your coding agent.',
      },
      { name: 'Slides', href: '/slides', icon: Presentation, description: 'Decks from talks and presentations.' },
      { name: 'Videos', href: '/videos', icon: Video, description: 'Recorded talks, demos, and walkthroughs.' },
    ],
  },
  {
    title: 'About me',
    items: [
      { name: 'About', href: '/about', icon: User, description: 'Who I am and how I work.' },
      { name: 'Bio', href: '/bio', icon: Link2, description: 'Links, profiles, and ways to reach me.' },
      { name: 'Contact', href: '/contact', icon: Mail, description: 'Send a note. I read it and reply myself.' },
    ],
  },
]

const moreItems = moreGroups.flatMap((group) => group.items)

export function Menubar() {
  const [isScrolled, setIsScrolled] = React.useState(false)
  const [profileOpen, setProfileOpen] = React.useState(false)
  const [moreOpen, setMoreOpen] = React.useState(false)
  const [mobileOpen, setMobileOpen] = React.useState(false)
  const [mobileRequested, setMobileRequested] = React.useState(false)
  const mobileTriggerRef = React.useRef<HTMLButtonElement>(null)
  const { url } = usePage()
  const pathname = url.split('?')[0]
  const user = usePage().props.auth?.user as
    { name?: string; email?: string; avatar_url?: string | null; profile_handle?: string } | null | undefined
  const isAdmin = Boolean(usePage().props.auth?.isAdmin)
  const xp = usePage().props.auth?.xp ?? 0
  const profileRef = React.useRef<HTMLDivElement>(null)
  const moreRef = React.useRef<HTMLDivElement>(null)
  const profileTriggerRef = React.useRef<HTMLButtonElement>(null)
  const moreTriggerRef = React.useRef<HTMLButtonElement>(null)
  const morePanelId = React.useId()
  const profilePanelId = React.useId()

  React.useEffect(() => {
    if (typeof window === 'undefined') return

    const handleScroll = () => {
      setIsScrolled(window.scrollY > 24)
    }

    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false)
      }
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false)
      }
    }

    window.addEventListener('scroll', handleScroll)
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      window.removeEventListener('scroll', handleScroll)
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  const handleLogout = () => {
    router.post('/logout')
    setProfileOpen(false)
  }

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/'
    return pathname === href || pathname.startsWith(`${href}/`)
  }

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 border-b transition-all duration-300',
        isScrolled
          ? 'border-slate-200/50 bg-white/85 dark:border-slate-800/60 dark:bg-slate-950/85 shadow-[0_14px_40px_-24px_rgba(15,23,42,0.18)] backdrop-blur-xl'
          : 'border-transparent bg-white/70 backdrop-blur-md dark:bg-slate-950/70',
      )}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:grid lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:px-8">
        <Link href="/" aria-label="Harun R. Rayhan home" className="flex shrink-0 items-center gap-3">
          <Logo className="h-9 w-9" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight text-slate-900 dark:text-white">
              Harun R. Rayhan
            </p>
            <p className="hidden text-xs text-slate-600 dark:text-slate-400 sm:block">
              DevOps, AI/ML, Cloud, and Product Engineering
            </p>
          </div>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden justify-self-center lg:flex lg:w-full lg:justify-center">
          <div className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-white/60 p-1 shadow-sm dark:border-slate-700/80 dark:bg-slate-900/60">
            {mainNavItems.map((item) => {
              const active = isActive(item.href)
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={cn(
                    'rounded-full px-4 py-2 text-sm font-medium transition-all duration-200',
                    active
                      ? 'bg-slate-900 text-white shadow-sm dark:bg-white dark:text-slate-900'
                      : item.accent
                        ? 'inline-flex items-center gap-1.5 text-amber-700 hover:bg-amber-50 hover:text-amber-800 dark:text-amber-400 dark:hover:bg-amber-950/40'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
                  )}
                >
                  {item.accent && !active && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-amber-500" />}
                  {item.name}
                </Link>
              )
            })}

            {/* More dropdown */}
            {/* No `relative` here on purpose: the panel below resolves its
                `absolute` position against `header` (fixed = the nearest
                containing block), so it centers on the full-viewport-width
                header rather than trailing wherever "More" sits in the pill.
                This only works because nothing between here and `header`
                (this div, the pill, the nav) sets position/transform/filter/
                backdrop-filter -- any of those would become the containing
                block and re-skew the panel. The pill deliberately drops its
                backdrop blur for this reason. */}
            <div
              ref={moreRef}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setMoreOpen(false)
              }}
              onKeyDown={(event) => {
                if (event.key === 'Escape' && moreOpen) {
                  event.preventDefault()
                  event.stopPropagation()
                  setMoreOpen(false)
                  moreTriggerRef.current?.focus()
                }
              }}
            >
              <button
                ref={moreTriggerRef}
                type="button"
                onClick={() => {
                  setMoreOpen(!moreOpen)
                  setProfileOpen(false)
                }}
                aria-expanded={moreOpen}
                aria-controls={morePanelId}
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-4 py-2 text-sm font-medium transition-all duration-200',
                  moreOpen || moreItems.some((i) => isActive(i.href))
                    ? 'bg-slate-900 text-white shadow-sm dark:bg-white dark:text-slate-900'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
                )}
              >
                More
                <ChevronDown
                  className={cn('h-3.5 w-3.5 transition-transform duration-200', moreOpen && 'rotate-180')}
                />
              </button>
              {moreOpen && (
                <div
                  id={morePanelId}
                  className="absolute left-1/2 top-full z-50 mt-2 w-[40rem] max-w-[calc(100vw-2rem)] origin-top -translate-x-1/2 rounded-xl border border-slate-200 bg-white p-4 shadow-lg dark:border-slate-800 dark:bg-slate-900 lg:w-[46rem] xl:w-[54rem]"
                >
                  <div className="grid grid-cols-3 gap-6">
                    {moreGroups.map((group) => (
                      <div key={group.title}>
                        <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          {group.title}
                        </p>
                        <div className="flex flex-col gap-0.5">
                          {group.items.map((item) => {
                            const active = isActive(item.href)
                            const featured = item.featured
                            const Icon = item.icon
                            return (
                              <Link
                                key={item.name}
                                href={item.href}
                                className={cn(
                                  'group/item flex items-start gap-2.5 rounded-lg p-2.5 transition',
                                  featured
                                    ? 'border border-amber-200 bg-amber-50/80 shadow-sm hover:border-amber-300 hover:bg-amber-50'
                                    : active
                                      ? 'bg-slate-100 dark:bg-slate-800'
                                      : 'hover:bg-slate-100 dark:hover:bg-slate-800',
                                )}
                                onClick={() => setMoreOpen(false)}
                              >
                                <span
                                  className={cn(
                                    'mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition',
                                    featured
                                      ? 'border-amber-300 bg-amber-100 text-amber-700 group-hover/item:bg-amber-200'
                                      : active
                                        ? 'border-slate-900 bg-slate-900 text-white'
                                        : 'border-slate-200 bg-white text-slate-500 group-hover/item:border-slate-300 group-hover/item:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:group-hover/item:text-white',
                                  )}
                                >
                                  <Icon className="h-4 w-4" />
                                </span>
                                <span className="min-w-0">
                                  <span
                                    className={cn(
                                      'flex items-center gap-2 text-sm font-medium',
                                      featured ? 'text-amber-950' : 'text-slate-900 dark:text-white',
                                    )}
                                  >
                                    {item.name}
                                    {featured && (
                                      <span className="rounded-full bg-amber-200 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-amber-800">
                                        Support
                                      </span>
                                    )}
                                  </span>
                                  <span
                                    className={cn(
                                      'mt-0.5 block text-xs leading-snug',
                                      featured ? 'text-amber-800/80' : 'text-slate-500 dark:text-slate-400',
                                    )}
                                  >
                                    {item.description}
                                  </span>
                                </span>
                              </Link>
                            )
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <Link
            href="/consultation"
            className="group inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-4 py-2 text-sm font-medium text-amber-950 transition hover:bg-amber-400 active:scale-[0.97]"
          >
            <Calendar className="h-3.5 w-3.5" />
            Consultation
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>

          {user && (
            <Link
              href="/leaderboard"
              title="Your XP"
              className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-900/40"
            >
              <Trophy className="h-3.5 w-3.5" />
              {xp.toLocaleString()} XP
            </Link>
          )}
          {user ? (
            <div
              className="relative"
              ref={profileRef}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setProfileOpen(false)
              }}
              onKeyDown={(event) => {
                if (event.key === 'Escape' && profileOpen) {
                  event.preventDefault()
                  event.stopPropagation()
                  setProfileOpen(false)
                  profileTriggerRef.current?.focus()
                }
              }}
            >
              <button
                ref={profileTriggerRef}
                type="button"
                aria-label="Account"
                aria-expanded={profileOpen}
                aria-controls={profilePanelId}
                onClick={() => {
                  setProfileOpen(!profileOpen)
                  setMoreOpen(false)
                }}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <UserAvatar name={user.name ?? '?'} url={user.avatar_url} className="h-7 w-7 text-xs" />
              </button>

              {profileOpen && (
                <div
                  id={profilePanelId}
                  className="absolute right-0 top-full z-50 mt-2 w-48 origin-top-right rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-800 dark:bg-slate-900"
                >
                  {/* Only admins can open the dashboard; everyone else goes to their account page. */}
                  <Link
                    href={route(isAdmin ? 'dashboard' : 'profile.edit')}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                    onClick={() => setProfileOpen(false)}
                  >
                    <User className="h-4 w-4" />
                    {isAdmin ? 'Dashboard' : 'Account'}
                  </Link>
                  <Link
                    href={`/u/${user.profile_handle}`}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                    onClick={() => setProfileOpen(false)}
                  >
                    <CircleUser className="h-4 w-4" />
                    Your profile
                  </Link>
                  <Link
                    href="/leaderboard"
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                    onClick={() => setProfileOpen(false)}
                  >
                    <Trophy className="h-4 w-4" />
                    Leaderboard
                  </Link>
                  <hr className="my-1 border-slate-100 dark:border-slate-800" />
                  <button
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link
              href="/login"
              aria-label="Sign in"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <User className="h-4 w-4" />
            </Link>
          )}
        </div>

        {/* Mobile hamburger */}
        <div className="flex items-center justify-self-end lg:hidden">
          <button
            ref={mobileTriggerRef}
            aria-label="Open navigation menu"
            aria-haspopup="dialog"
            aria-expanded={mobileOpen}
            onClick={() => {
              setMobileRequested(true)
              setMobileOpen(true)
            }}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Menu className="h-5 w-5" />
          </button>
          {mobileRequested && (
            <React.Suspense
              fallback={
                <span role="status" className="sr-only">
                  Loading navigation…
                </span>
              }
            >
              <MobileNavigation
                open={mobileOpen}
                onOpenChange={setMobileOpen}
                onCloseAutoFocus={(event) => {
                  event.preventDefault()
                  mobileTriggerRef.current?.focus()
                }}
                mainItems={mainNavItems}
                moreItems={moreItems}
                isActive={isActive}
                user={user}
                isAdmin={isAdmin}
                xp={xp}
                onLogout={handleLogout}
              />
            </React.Suspense>
          )}
        </div>
      </div>
    </header>
  )
}
