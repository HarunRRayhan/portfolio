import React, { PropsWithChildren, Suspense } from 'react'
import { Menubar } from '@/Components/Menubar'
import { Footer } from '@/Components/Footer'
import { ErrorBoundary } from '@/Components/ErrorBoundary'
import { ServicePageCaseStudies } from '@/Components/ServicePageCaseStudies'
import { ServicePageReading } from '@/Components/ServicePageReading'
import { SeoHead } from '@/Components/SeoHead'
import { XpToast } from '@/Components/XpToast'

interface PublicLayoutProps {
  /** Override the default slate-50 background. Pages with custom gradients pass their own. */
  background?: string
  /** Hide footer on pages like Bio */
  hideFooter?: boolean
}

export default function PublicLayout({
  children,
  background = 'bg-slate-50',
  hideFooter = false,
}: PropsWithChildren<PublicLayoutProps>) {
  return (
    <div className={`min-h-screen ${background} font-sans text-slate-900 dark:bg-slate-950 dark:text-slate-100`}>
      <SeoHead />
      <ErrorBoundary>
        <Menubar />
      </ErrorBoundary>
      <main>
        <ErrorBoundary>{children}</ErrorBoundary>
      </main>
      <XpToast />
      <ErrorBoundary>
        <ServicePageReading />
      </ErrorBoundary>
      <ErrorBoundary>
        <ServicePageCaseStudies />
      </ErrorBoundary>
      {!hideFooter && (
        <ErrorBoundary>
          <Suspense fallback={null}>
            <Footer />
          </Suspense>
        </ErrorBoundary>
      )}
    </div>
  )
}
