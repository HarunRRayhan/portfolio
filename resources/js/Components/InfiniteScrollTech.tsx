'use client'

import { motion } from 'framer-motion'
import { getImageUrl } from '../lib/imageUtils'

interface Technology {
  name: string
  logo: string
}

interface InfiniteScrollTechProps {
  technologies: Technology[]
  backgroundColor?: string
}

export function InfiniteScrollTech({ technologies, backgroundColor = '#F8F9FA' }: InfiniteScrollTechProps) {
  return (
    <section className="py-24 overflow-hidden dark:bg-slate-950!" style={{ backgroundColor }}>
      <motion.div
        initial={{ opacity: 0, y: 50 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
        viewport={{ once: true }}
        className="container mx-auto text-center mb-12"
      >
        <h2 className="text-4xl font-bold text-gray-900 dark:text-white mb-4">Tools I use</h2>
        <p className="text-xl text-gray-600 dark:text-slate-300">These show up when they fit the job.</p>
      </motion.div>

      <div className="relative w-full">
        <div
          className={`absolute left-0 top-0 w-24 h-full bg-gradient-to-r from-[${backgroundColor}] dark:from-slate-950 to-transparent z-10`}
        />
        <div
          className={`absolute right-0 top-0 w-24 h-full bg-gradient-to-l from-[${backgroundColor}] dark:from-slate-950 to-transparent z-10`}
        />

        <div className="flex overflow-hidden">
          <motion.div
            initial={{ x: 0 }}
            animate={{ x: '-50%' }}
            transition={{
              duration: 120,
              repeat: Number.POSITIVE_INFINITY,
              ease: 'linear',
            }}
            className="flex items-center space-x-16 whitespace-nowrap py-8"
          >
            {technologies.concat(technologies).map((tech, index) => (
              <div
                key={`${tech.name}-${index}`}
                className="flex-shrink-0 h-20 w-[200px] transition-all duration-300 hover:scale-110"
              >
                <div className="flex flex-col items-center gap-2">
                  <img
                    src={getImageUrl(tech.logo || '/placeholder.svg')}
                    alt={`${tech.name} logo`}
                    width={64}
                    height={64}
                    loading="lazy"
                    decoding="async"
                    className="w-16 h-16 object-contain"
                  />
                  <span className="text-sm font-medium text-gray-600 dark:text-slate-300">{tech.name}</span>
                </div>
              </div>
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  )
}
