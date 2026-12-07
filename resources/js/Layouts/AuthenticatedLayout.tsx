import AdminCommandPalette, { type CommandPaletteItem } from '@/Components/AdminCommandPalette'
import ApplicationLogo from '@/Components/ApplicationLogo'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/Components/ui/sheet'
import { SeoHead } from '@/Components/SeoHead'
import { Popover, PopoverContent, PopoverTrigger } from '@/Components/ui/popover'
import type { PageProps } from '@/types'
import UserAvatar from '@/Components/UserAvatar'
import { Link, usePage } from '@inertiajs/react'
import {
  BarChart3,
  Calendar,
  ChevronDown,
  CircleUser,
  ExternalLink,
  FileText,
  Fingerprint,
  Image,
  Images,
  KeyRound,
  LayoutDashboard,
  ChevronsUpDown,
  Globe,
  Heart,
  Inbox,
  LayoutTemplate,
  Link2,
  LogOut,
  Mail,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Presentation,
  Route as RouteIcon,
  Send,
  Ticket,
  Trash2,
  User,
  UserCog,
  Users,
  Video,
} from 'lucide-react'
import { PropsWithChildren, ReactNode, useEffect, useRef, useState } from 'react'

interface NavItem {
  label: string
  href: string
  icon: typeof LayoutDashboard
  active: boolean
  external?: boolean
}

interface NavSection {
  label: string
  icon: typeof LayoutDashboard
  items: NavItem[]
}

type SharedPageProps = PageProps<{
  flash?: { type?: string; message?: string } | null
}>

const expandedSectionsStorageKey = 'admin-nav-expanded-sections'

function FlashMessage() {
  const { flash } = usePage<SharedPageProps>().props
  if (!flash?.message) return null

  return (
    <div
      className={
        'border px-4 py-3 text-sm ' +
        (flash.type === 'error'
          ? 'border-red-200 bg-red-50 text-red-800'
          : 'border-emerald-200 bg-emerald-50 text-emerald-800')
      }
      role="status"
    >
      {flash.message}
    </div>
  )
}

function useNavSections(): NavSection[] {
  const { url, props } = usePage()
  const mediaType = new URLSearchParams(url.split('?')[1] ?? '').get('type')

  // Customers only have their account, which the sidebar's account menu already covers.
  if (!props.auth.isAdmin) return []

  return [
    {
      label: 'Overview',
      icon: LayoutDashboard,
      items: [
        { label: 'Dashboard', href: route('dashboard'), icon: LayoutDashboard, active: route().current('dashboard') },
        {
          label: 'Analytics',
          href: route('admin.analytics'),
          icon: BarChart3,
          active: route().current('admin.analytics'),
        },
        {
          label: 'Contacts',
          href: route('admin.contacts.index'),
          icon: Inbox,
          active: route().current('admin.contacts.*'),
        },
        {
          label: 'Sponsorships',
          href: route('admin.sponsorships.index'),
          icon: Heart,
          active: route().current('admin.sponsorships.*'),
        },
        {
          label: 'Roadmap access',
          href: route('admin.roadmap-access.index'),
          icon: RouteIcon,
          active: route().current('admin.roadmap-access.*'),
        },
      ],
    },
    {
      label: 'Posts',
      icon: FileText,
      items: [
        {
          label: 'All posts',
          href: route('admin.posts.index'),
          icon: FileText,
          active: route().current('admin.posts.index'),
        },
        {
          label: 'Post analytics',
          href: route('admin.posts.analytics'),
          icon: BarChart3,
          active: route().current('admin.posts.analytics'),
        },
      ],
    },
    {
      label: 'Bio page',
      icon: User,
      items: [
        {
          label: 'Bio links',
          href: route('admin.bio.index'),
          icon: Link2,
          active: route().current('admin.bio.*') && !route().current('admin.bio.analytics'),
        },
        {
          label: 'Bio analytics',
          href: route('admin.bio.analytics'),
          icon: BarChart3,
          active: route().current('admin.bio.analytics'),
        },
        { label: 'View public page', href: '/bio', icon: User, active: false, external: true },
      ],
    },
    {
      label: 'Short links',
      icon: Link2,
      items: [
        {
          label: 'Manage links',
          href: route('admin.short.index'),
          icon: Link2,
          active: route().current('admin.short.*') && !route().current('admin.short.analytics'),
        },
        {
          label: 'Link analytics',
          href: route('admin.short.analytics'),
          icon: BarChart3,
          active: route().current('admin.short.analytics'),
        },
      ],
    },
    {
      label: 'Media',
      icon: Image,
      items: [
        {
          label: 'All media',
          href: route('admin.media.index'),
          icon: Image,
          active: route().current('admin.media.*') && mediaType === null,
        },
        {
          label: 'Slides',
          href: route('admin.media.index', { type: 'slide' }),
          icon: Presentation,
          active: route().current('admin.media.index') && mediaType === 'slide',
        },
        {
          label: 'Videos',
          href: route('admin.media.index', { type: 'video' }),
          icon: Video,
          active: route().current('admin.media.index') && mediaType === 'video',
        },
        {
          label: 'Images',
          href: route('admin.media.index', { type: 'image' }),
          icon: Images,
          active: route().current('admin.media.index') && mediaType === 'image',
        },
      ],
    },
    {
      label: 'Newsletter',
      icon: Mail,
      items: [
        {
          label: 'Subscribers',
          href: route('admin.newsletter.index'),
          icon: Users,
          active: route().current('admin.newsletter.index'),
        },
        {
          label: 'Campaigns',
          href: route('admin.newsletter.campaigns'),
          icon: Send,
          active: route().current('admin.newsletter.campaigns'),
        },
        {
          label: 'Templates',
          href: route('admin.newsletter.templates'),
          icon: LayoutTemplate,
          active: route().current('admin.newsletter.templates'),
        },
      ],
    },
    {
      label: 'Consultations',
      icon: Calendar,
      items: [
        {
          label: 'Bookings',
          href: '/admin/consultations/bookings',
          icon: Calendar,
          active: route().current('admin.consultations.bookings.*'),
        },
        {
          label: 'Coupons',
          href: '/admin/consultations/coupons',
          icon: Ticket,
          active: route().current('admin.consultations.coupons.*'),
        },
        {
          label: 'Availability',
          href: '/admin/consultations/availability',
          icon: Calendar,
          active:
            route().current('admin.consultations.availability.*') || route().current('admin.consultations.google.*'),
        },
      ],
    },
  ]
}

/** Every sidebar destination plus a few shortcuts, for the Cmd/Ctrl+K palette. Admins only. */
function useCommandItems(): CommandPaletteItem[] {
  const sections = useNavSections()
  if (sections.length === 0) return []

  return [
    ...sections.flatMap((section) =>
      section.items.map((item) => ({
        label: item.label,
        group: section.label,
        href: item.href,
        icon: item.icon,
        external: item.external,
      })),
    ),
    { label: 'New short link', group: 'Create', href: route('admin.short.create'), icon: Plus, keywords: 'add url' },
    { label: 'New bio link', group: 'Create', href: route('admin.bio.create'), icon: Plus, keywords: 'add' },
    {
      label: 'New media item',
      group: 'Create',
      href: route('admin.media.create'),
      icon: Plus,
      keywords: 'add slide video image upload',
    },
    {
      label: 'Profile details',
      group: 'Account',
      href: route('profile.edit'),
      icon: UserCog,
      keywords: 'settings passkeys',
    },
    { label: 'API keys', group: 'Account', href: route('admin.api-keys.index'), icon: KeyRound, keywords: 'tokens' },
    { label: 'Home page', group: 'Public site', href: '/', icon: Globe, external: true, keywords: 'view website' },
    {
      label: 'Blog',
      group: 'Public site',
      href: '/blog',
      icon: Globe,
      external: true,
      keywords: 'view posts articles',
    },
  ]
}

function NavList({ compact = false, onNavigate }: { compact?: boolean; onNavigate?: () => void }) {
  const sections = useNavSections()
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [flyout, setFlyout] = useState<{ label: string; top: number } | null>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const suppressFocusOpen = useRef(false)

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(expandedSectionsStorageKey) ?? '[]')
      if (Array.isArray(saved)) {
        const labels = new Set(sections.map((section) => section.label))
        setExpanded(
          Object.fromEntries(
            saved
              .filter((label): label is string => typeof label === 'string' && labels.has(label))
              .map((label) => [label, true]),
          ),
        )
      }
    } catch {
      // Navigation still works when storage is unavailable or contains invalid data.
    }
    // Restored once on mount; the section list is rebuilt on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(
    () => () => {
      if (closeTimer.current) clearTimeout(closeTimer.current)
    },
    [],
  )

  const cancelClose = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current)
  }
  const scheduleClose = () => {
    cancelClose()
    closeTimer.current = setTimeout(() => setFlyout(null), 120)
  }
  const openFlyout = (section: NavSection, trigger: HTMLButtonElement) => {
    cancelClose()
    setFlyout({
      label: section.label,
      top: Math.max(16, Math.min(trigger.getBoundingClientRect().top, window.innerHeight - 240)),
    })
  }
  const toggleSection = (label: string) => {
    const next = { ...expanded, [label]: expanded[label] !== true }
    setExpanded(next)
    try {
      window.localStorage.setItem(
        expandedSectionsStorageKey,
        JSON.stringify(Object.keys(next).filter((key) => next[key])),
      )
    } catch {
      // Keep the current page usable even if storage is unavailable.
    }
  }
  const renderItems = (section: NavSection) =>
    section.items.map((item) => {
      const Icon = item.icon
      const classes =
        'flex items-center gap-3 rounded-md border-l-2 px-3 py-2 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ' +
        (item.active
          ? 'border-primary bg-primary/10 text-primary'
          : 'border-transparent text-muted-foreground hover:bg-muted hover:text-foreground')
      const content = (
        <>
          <Icon className="h-4 w-4 shrink-0" />
          {item.label}
        </>
      )
      return item.external ? (
        <a key={item.label} href={item.href} target="_blank" rel="noopener noreferrer" className={classes}>
          {content}
        </a>
      ) : (
        <Link
          key={item.label}
          href={item.href}
          onClick={onNavigate}
          aria-current={item.active ? 'page' : undefined}
          className={classes}
        >
          {content}
        </Link>
      )
    })

  if (compact) {
    const activeFlyout = sections.find((section) => section.label === flyout?.label)
    return (
      <div className="min-h-0 flex-1" onMouseLeave={scheduleClose}>
        <nav aria-label="Admin navigation" className="h-full space-y-2 overflow-y-auto px-2 py-4">
          {sections.map((section) => {
            const Icon = section.icon
            const active = section.items.some((item) => item.active)
            const isOpen = flyout?.label === section.label
            return (
              <button
                key={section.label}
                type="button"
                aria-label={section.label}
                title={section.label}
                aria-expanded={isOpen}
                aria-controls={`nav-flyout-${section.label.replace(' ', '-')}`}
                onMouseEnter={(event) => openFlyout(section, event.currentTarget)}
                onFocus={(event) => {
                  if (suppressFocusOpen.current) {
                    suppressFocusOpen.current = false
                  } else {
                    openFlyout(section, event.currentTarget)
                  }
                }}
                onClick={(event) => (isOpen ? setFlyout(null) : openFlyout(section, event.currentTarget))}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') setFlyout(null)
                  if (event.key === 'ArrowRight') {
                    event.preventDefault()
                    openFlyout(section, event.currentTarget)
                    requestAnimationFrame(() =>
                      document
                        .getElementById(`nav-flyout-${section.label.replace(' ', '-')}`)
                        ?.querySelector<HTMLElement>('a')
                        ?.focus(),
                    )
                  }
                }}
                className={
                  'flex h-10 w-full items-center justify-center rounded-md transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ' +
                  (active || isOpen
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground')
                }
              >
                <Icon className="h-5 w-5" />
              </button>
            )
          })}
        </nav>
        {activeFlyout && (
          <div
            id={`nav-flyout-${activeFlyout.label.replace(' ', '-')}`}
            style={{ top: flyout?.top }}
            onMouseEnter={cancelClose}
            onMouseLeave={scheduleClose}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                setFlyout(null)
                suppressFocusOpen.current = true
                document
                  .querySelector<HTMLButtonElement>(
                    `button[aria-controls="nav-flyout-${activeFlyout.label.replace(' ', '-')}"]`,
                  )
                  ?.focus()
              }
            }}
            className="fixed left-16 z-50 w-56 max-h-[calc(100vh-2rem)] overflow-y-auto rounded-r-md border bg-background p-3 shadow-lg"
          >
            <p className="px-3 pb-2 text-xs font-semibold text-foreground">{activeFlyout.label}</p>
            <div className="space-y-1">{renderItems(activeFlyout)}</div>
          </div>
        )}
      </div>
    )
  }

  return (
    <nav aria-label="Admin navigation" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {sections.map((section) => {
        const isOpen = expanded[section.label] === true
        const Icon = section.icon
        return (
          <div key={section.label}>
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={`nav-${section.label.replace(' ', '-')}`}
              onClick={() => toggleSection(section.label)}
              className={
                'flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm font-medium hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ' +
                (section.items.some((item) => item.active)
                  ? 'text-primary'
                  : 'text-muted-foreground hover:text-foreground')
              }
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4 w-4" />
                {section.label}
              </span>
              <ChevronDown className={'h-4 w-4 transition-transform ' + (isOpen ? 'rotate-180' : '')} />
            </button>
            <div
              id={`nav-${section.label.replace(' ', '-')}`}
              className={'mt-1 space-y-1 ' + (!isOpen ? 'hidden' : '')}
            >
              {renderItems(section)}
            </div>
          </div>
        )
      })}
    </nav>
  )
}

// Account menu: the only place for account settings (profile, passkeys, API keys). They live on one page; these jump to its sections.
function SidebarUser({ compact = false }: { compact?: boolean }) {
  const { user, isAdmin } = usePage().props.auth
  const item =
    'flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground'
  return (
    <div className={'border-t ' + (compact ? 'p-2' : 'p-3')}>
      <Popover>
        <PopoverTrigger
          aria-label="Account menu"
          title={compact ? 'Account' : undefined}
          className={
            'flex w-full items-center rounded-md py-2 text-left hover:bg-muted ' +
            (compact ? 'justify-center' : 'gap-3 px-3')
          }
        >
          <UserAvatar name={user.name} url={user.avatar_url} className="h-8 w-8 text-xs" />
          {!compact && (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-foreground">{user.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
              </span>
              <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" />
            </>
          )}
        </PopoverTrigger>
        <PopoverContent side="top" align="start" className="w-60 p-1">
          <Link href={route('profile.edit')} className={item}>
            <UserCog className="h-4 w-4" />
            Profile details
          </Link>
          <Link href={route('profile.edit') + '#public-profile'} className={item}>
            <CircleUser className="h-4 w-4" />
            Public profile
          </Link>
          <Link href={route('profile.edit') + '#passkeys'} className={item}>
            <Fingerprint className="h-4 w-4" />
            Passkeys
          </Link>
          {isAdmin && (
            <Link href={route('admin.api-keys.index')} className={item}>
              <KeyRound className="h-4 w-4" />
              API keys
            </Link>
          )}
          <Link href={`/u/${user.profile_handle}`} className={item}>
            <ExternalLink className="h-4 w-4" />
            View my profile
          </Link>
          <Link href={route('profile.edit') + '#delete-account'} className={item + ' text-red-600 hover:text-red-700'}>
            <Trash2 className="h-4 w-4" />
            Delete account
          </Link>
          <div className="my-1 border-t" />
          <Link href={route('logout')} method="post" as="button" className={item}>
            <LogOut className="h-4 w-4" />
            Log out
          </Link>
        </PopoverContent>
      </Popover>
    </div>
  )
}

function SidebarBrand({ compact = false }: { compact?: boolean }) {
  return (
    <a
      href="/"
      target="_blank"
      rel="noopener noreferrer"
      aria-label={compact ? 'Harun R. Rayhan home' : undefined}
      className={'flex h-14 shrink-0 items-center gap-2 border-b ' + (compact ? 'justify-center px-2' : 'px-4')}
    >
      <ApplicationLogo className="block h-8 w-8" />
      {!compact && <span className="text-sm font-semibold text-foreground">Harun R. Rayhan</span>}
    </a>
  )
}

export default function Authenticated({ header, children }: PropsWithChildren<{ header?: ReactNode }>) {
  const [showingMobileSidebar, setShowingMobileSidebar] = useState(false)
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true)
  const commandItems = useCommandItems()

  useEffect(() => {
    setDesktopSidebarOpen(window.localStorage.getItem('admin-sidebar-open') !== 'false')
  }, [])

  const toggleDesktopSidebar = () => {
    setDesktopSidebarOpen((open) => {
      window.localStorage.setItem('admin-sidebar-open', String(!open))
      return !open
    })
  }

  return (
    <div className="no-dark flex min-h-screen bg-muted/30">
      <SeoHead />
      <aside
        className={
          'sticky top-0 z-40 hidden h-screen shrink-0 flex-col border-r bg-background lg:flex ' +
          (desktopSidebarOpen ? 'w-64' : 'w-16')
        }
      >
        <SidebarBrand compact={!desktopSidebarOpen} />
        <NavList compact={!desktopSidebarOpen} />
        <SidebarUser compact={!desktopSidebarOpen} />
      </aside>
      <Sheet open={showingMobileSidebar} onOpenChange={setShowingMobileSidebar}>
        <SheetContent side="left" className="flex w-64 flex-col p-0">
          <SheetTitle className="sr-only">Admin navigation</SheetTitle>
          <SheetDescription className="sr-only">Navigate to dashboard sections and account settings.</SheetDescription>
          <SidebarBrand />
          <NavList onNavigate={() => setShowingMobileSidebar(false)} />
          <SidebarUser />
        </SheetContent>
      </Sheet>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background px-4">
          <button
            type="button"
            onClick={() => setShowingMobileSidebar(true)}
            aria-label="Open navigation"
            className="inline-flex items-center justify-center rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={toggleDesktopSidebar}
            aria-label={desktopSidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            aria-expanded={desktopSidebarOpen}
            className="hidden items-center justify-center rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary lg:inline-flex"
          >
            {desktopSidebarOpen ? <PanelLeftClose className="h-5 w-5" /> : <PanelLeftOpen className="h-5 w-5" />}
          </button>
          <div className="min-w-0 flex-1">{header}</div>
          <AdminCommandPalette items={commandItems} />
        </div>
        <main className="flex-1">
          <div className="px-4 pt-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-5xl">
              <FlashMessage />
            </div>
          </div>
          {children}
        </main>
      </div>
    </div>
  )
}
