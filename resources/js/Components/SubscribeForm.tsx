import { useState, FormEvent } from 'react'
import { router } from '@inertiajs/react'
import { toast } from '@/lib/toast'
import { ArrowRight } from 'lucide-react'
import { Input } from '@/Components/ui/input'
import { Button } from '@/Components/ui/button'
import { cn } from '@/lib/utils'

export type SubscribeTheme = 'warm' | 'slate'

const THEME = {
  warm: {
    input:
      'bg-white dark:bg-slate-900 border-[#e4d7c4] focus-visible:ring-[#b8541f]/30 focus-visible:border-[#c98a4b] text-[#2b2320] placeholder:text-[#a08a6f]',
    button: 'bg-[#b8541f] hover:bg-[#9c4419] text-white shadow-sm shadow-[#b8541f]/25',
    error: 'text-[#b8541f]',
  },
  slate: {
    input:
      'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 focus-visible:ring-slate-400/30 focus-visible:border-slate-300 dark:focus-visible:border-slate-700 text-slate-950 dark:text-white placeholder:text-slate-400',
    button: 'bg-slate-900 hover:bg-slate-800 text-white shadow-sm',
    error: 'text-red-600',
  },
} as const

export function SubscribeForm({
  source,
  theme = 'slate',
  onSuccess,
  className,
}: {
  source: string
  theme?: SubscribeTheme
  onSuccess?: () => void
  className?: string
}) {
  const t = THEME[theme]
  const [email, setEmail] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [website, setWebsite] = useState('') // honeypot, see NewsletterController::subscribe
  const [askName, setAskName] = useState(false) // optional second step: "What should we call you?"
  const [name, setName] = useState('')

  const finishName = (save: boolean) => {
    const done = () => {
      setIsSubmitting(false)
      setAskName(false)
      setName('')
      onSuccess?.()
    }
    if (!save || !name.trim()) return done()
    setIsSubmitting(true)
    router.post(
      '/subscribe/name',
      { name: name.trim() },
      {
        preserveScroll: true,
        onSuccess: done,
        onError: (errors: Record<string, string>) => {
          setIsSubmitting(false)
          setError(errors.name ?? 'Something went wrong. Please try again.')
        },
      },
    )
  }

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setIsSubmitting(true)
    setError('')

    router.post(
      '/subscribe',
      { email, source, referrer: document.referrer || null, website },
      {
        preserveScroll: true,
        onSuccess: (page) => {
          setIsSubmitting(false)
          setEmail('')
          // Signed-in verified members are subscribed at once, so the server's flash says which case happened.
          const flash = (page.props as { flash?: { type?: string; message?: string; askName?: boolean } }).flash
          if (flash?.type === 'error') toast.error(flash.message ?? 'Something went wrong. Please try again.')
          else toast.success(flash?.message ?? 'Check your inbox to confirm.')
          if (flash?.askName) setAskName(true)
          else onSuccess?.()
        },
        onError: (errors: Record<string, string>) => {
          setIsSubmitting(false)
          const message = errors.email ?? 'Something went wrong. Please try again.'
          setError(message)
          toast.error(message)
        },
      },
    )
  }

  if (askName) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault()
          finishName(true)
        }}
        className={cn('flex flex-col gap-2.5', className)}
      >
        <label htmlFor={`subscribe-name-${source}`} className="px-1 text-sm font-medium">
          What should we call you? <span className="font-normal opacity-70">(optional)</span>
        </label>
        <Input
          id={`subscribe-name-${source}`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your first name"
          maxLength={40}
          autoComplete="given-name"
          autoFocus
          className={cn('h-12 rounded-full px-5 text-sm', t.input)}
        />
        {error && <p className={cn('px-1 text-xs', t.error)}>{error}</p>}
        <Button
          type="submit"
          disabled={isSubmitting}
          className={cn('h-12 w-full rounded-full text-sm font-semibold', t.button)}
        >
          {isSubmitting ? 'Saving…' : 'Save'}
        </Button>
        <button
          type="button"
          onClick={() => finishName(false)}
          disabled={isSubmitting}
          className="text-xs underline underline-offset-2 opacity-70 hover:opacity-100"
        >
          Skip
        </button>
      </form>
    )
  }

  return (
    <form onSubmit={handleSubmit} className={cn('flex flex-col gap-2.5', className)}>
      <Input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@example.com"
        required
        aria-label="Email address"
        className={cn('h-12 rounded-full px-5 text-sm', t.input)}
      />
      <input
        type="text"
        name="website"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute -left-[9999px] h-0 w-0 opacity-0"
      />
      <Button
        type="submit"
        disabled={isSubmitting}
        className={cn('group h-12 w-full gap-2 rounded-full text-sm font-semibold', t.button)}
      >
        {isSubmitting ? (
          'Subscribing…'
        ) : (
          <>
            Subscribe
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </>
        )}
      </Button>
      {error && <p className={cn('px-1 text-xs', t.error)}>{error}</p>}
    </form>
  )
}
