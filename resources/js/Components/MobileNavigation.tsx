import { useState } from 'react'
import { Link } from '@inertiajs/react'
import { ArrowRight, Calendar, ChevronDown, LogOut, Trophy, User, type LucideIcon, CircleUser } from 'lucide-react'
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from '@/Components/ui/sheet'
import { cn } from '@/lib/utils'

export type MobileNavigationProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCloseAutoFocus: (event: Event) => void
  mainItems: { name: string; href: string }[]
  moreItems: { name: string; href: string; icon: LucideIcon; featured?: boolean }[]
  isActive: (href: string) => boolean
  user: { name?: string; email?: string; avatar_url?: string | null; profile_handle?: string } | null | undefined
  isAdmin: boolean
  xp: number
  onLogout: () => void
}

export default function MobileNavigation({
  open,
  onOpenChange,
  onCloseAutoFocus,
  mainItems,
  moreItems,
  isActive,
  user,
  isAdmin,
  xp,
  onLogout,
}: MobileNavigationProps) {
  const [moreOpen, setMoreOpen] = useState(false)

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-[min(18rem,calc(100vw-2.5rem))] overflow-y-auto border-slate-200 p-6 pt-12 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <SheetTitle className="sr-only">Navigation menu</SheetTitle>
        <SheetDescription className="sr-only">Jump to a page or open the consultation page.</SheetDescription>
        <nav className="flex flex-col gap-1">
          {mainItems.map((item) => (
            <SheetClose key={item.name} asChild>
              <Link
                href={item.href}
                className={cn(
                  'rounded-lg px-3 py-3 text-sm font-medium transition',
                  isActive(item.href)
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
                )}
              >
                {item.name}
              </Link>
            </SheetClose>
          ))}
        </nav>

        <div className="mt-4 border-t border-slate-200 dark:border-slate-800 pt-4">
          <button
            onClick={() => setMoreOpen(!moreOpen)}
            aria-expanded={moreOpen}
            className="flex w-full items-center justify-between rounded-lg px-3 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            More
            <ChevronDown className={cn('h-4 w-4 transition-transform duration-200', moreOpen && 'rotate-180')} />
          </button>
          {moreOpen && (
            <div className="ml-2 mt-1 flex flex-col gap-1 border-l-2 border-slate-100 pl-2 dark:border-slate-800">
              {moreItems.map((item) => {
                const Icon = item.icon
                return (
                  <SheetClose key={item.name} asChild>
                    <Link
                      href={item.href}
                      className={cn(
                        'flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition',
                        item.featured
                          ? 'border border-amber-200 bg-amber-50 text-amber-950 shadow-sm'
                          : isActive(item.href)
                            ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white'
                            : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
                      )}
                    >
                      <Icon className={cn('h-4 w-4', item.featured ? 'text-amber-600' : 'text-slate-400')} />
                      {item.name}
                      {item.featured && (
                        <span className="ml-auto font-mono text-[9px] font-semibold uppercase tracking-wider text-amber-700">
                          Support
                        </span>
                      )}
                    </Link>
                  </SheetClose>
                )
              })}
            </div>
          )}
        </div>

        <div className="mt-6 border-t border-slate-200 dark:border-slate-800 pt-6">
          {user ? (
            <div className="flex flex-col gap-2">
              <div className="px-1 pb-1">
                <p className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-white">
                  {user.name ?? 'Account'}
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                    {xp.toLocaleString()} XP
                  </span>
                </p>
                <p className="text-xs text-slate-500">{user.email}</p>
              </div>
              <SheetClose asChild>
                <Link
                  href={route(isAdmin ? 'dashboard' : 'profile.edit')}
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <User className="h-4 w-4" />
                  {isAdmin ? 'Dashboard' : 'Account'}
                </Link>
              </SheetClose>
              <SheetClose asChild>
                <Link
                  href={`/u/${user.profile_handle}`}
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <CircleUser className="h-4 w-4" />
                  Your profile
                </Link>
              </SheetClose>
              <SheetClose asChild>
                <Link
                  href="/leaderboard"
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Trophy className="h-4 w-4" />
                  Leaderboard
                </Link>
              </SheetClose>
              <SheetClose asChild>
                <button
                  onClick={onLogout}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-red-200 px-4 py-3 text-sm font-medium text-red-600 transition hover:bg-red-50"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              </SheetClose>
            </div>
          ) : (
            <SheetClose asChild>
              <Link
                href="/login"
                className="block px-3 py-2 text-center text-sm text-slate-500 underline-offset-4 hover:text-slate-900 hover:underline dark:text-slate-400 dark:hover:text-white"
              >
                Sign in
              </Link>
            </SheetClose>
          )}
          <div className="mt-3">
            <SheetClose asChild>
              <Link
                href="/consultation"
                className="group inline-flex w-full items-center justify-center gap-2 rounded-full bg-amber-500 px-4 py-3 text-sm font-medium text-amber-950 transition hover:bg-amber-400"
              >
                <Calendar className="h-4 w-4" />
                Consultation
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            </SheetClose>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
