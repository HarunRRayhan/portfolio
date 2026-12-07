'use client'

import { ServiceHero } from '@/Components/ServiceHero'
import { Button } from '@/Components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/ui/card'
import { Database, Zap, Lock, ArrowRight, CheckCircle, BarChart, GitBranch, Cloud } from 'lucide-react'
import { Link } from '@inertiajs/react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/Components/ui/accordion'
import { motion } from 'framer-motion'
import { InfiniteScrollTech } from '@/Components/InfiniteScrollTech'
import { getImageUrl } from '@/lib/imageUtils'

const technologies = [
  {
    name: 'MySQL',
    logo: getImageUrl('/images/logos/tech/mysql-logo.svg'),
  },
  {
    name: 'PostgreSQL',
    logo: getImageUrl('/images/logos/db/elephant.png'),
  },
  {
    name: 'MongoDB',
    logo: getImageUrl('/images/logos/db/leaf.png'),
  },
  {
    name: 'Oracle',
    logo: getImageUrl('/images/logos/tech/oracle-logo.svg'),
  },
  {
    name: 'Microsoft SQL Server',
    logo: getImageUrl('/images/logos/db/sql-server-logo.png'),
  },
  {
    name: 'Redis',
    logo: getImageUrl('/images/logos/tech/redis-logo.svg'),
  },
  {
    name: 'Elasticsearch',
    logo: getImageUrl('/images/logos/logo-elastic-outlined-black.svg'),
  },
  {
    name: 'Cassandra',
    logo: getImageUrl('/images/logos/tech/cassandra_logo.svg'),
  },
  {
    name: 'Amazon RDS',
    logo: getImageUrl('/images/logos/tech/aws-rds-logo.svg'),
  },
  {
    name: 'Google Cloud SQL',
    logo: getImageUrl('/images/logos/tech/cloud-logo.svg'),
  },
  {
    name: 'Azure SQL Database',
    logo: getImageUrl('/images/logos/cloud/azure.svg'),
  },
]

const fadeInUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.6 },
}

const staggerChildren = {
  animate: { transition: { staggerChildren: 0.1 } },
}

export default function DatabaseOptimization({ canonicalUrl }: { canonicalUrl?: string }) {
  return (
    <>
      <main className="flex flex-col min-h-screen">
        <ServiceHero
          icon={Database}
          title="Database Optimization"
          description="Slow queries, missing indexes, and connection limits. I fix the ones that show up under real load."
          backgroundImage="/service-assets/database-optimization/hero.jpg"
        />
        <div className="container mx-auto px-4 py-4">
          <Link
            href="/services"
            className="inline-flex items-center text-amber-700 dark:text-amber-500 hover:text-amber-800 dark:hover:text-amber-300 font-medium"
          >
            <ArrowRight className="w-4 h-4 mr-2 rotate-180" />
            Back to Services
          </Link>
        </div>
        <motion.section
          className="py-24 bg-white dark:bg-slate-900"
          initial="initial"
          animate="animate"
          variants={staggerChildren}
        >
          <div className="container mx-auto px-4">
            <motion.h2 className="text-3xl font-bold text-center mb-12" variants={fadeInUp}>
              What I do
            </motion.h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {[
                {
                  icon: Zap,
                  title: 'Queries, indexes, connections',
                  content: 'I fix the queries, indexes, and connection limits that show up under real load.',
                },
                {
                  icon: Lock,
                  title: 'Who can reach the database',
                  content: "I look at who can reach the database, and close the accounts that don't need to.",
                },
                {
                  icon: Database,
                  title: 'More rows, before the outage',
                  content: 'I plan for more rows and more connections before the database is the outage.',
                },
              ].map((service, index) => (
                <motion.div key={index} variants={fadeInUp}>
                  <Card>
                    <CardHeader>
                      <service.icon className="w-10 h-10 text-amber-600 mb-4" />
                      <CardTitle>{service.title}</CardTitle>
                    </CardHeader>
                    <CardContent>{service.content}</CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.section>

        <motion.section
          className="py-24 bg-gray-50 dark:bg-slate-950"
          initial="initial"
          animate="animate"
          variants={staggerChildren}
        >
          <div className="container mx-auto px-4">
            <motion.h2 className="text-3xl font-bold text-center mb-12" variants={fadeInUp}>
              What you get
            </motion.h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {[
                {
                  title: 'The database you already run',
                  content:
                    'I work with MySQL, PostgreSQL, and the usual managed databases, and I start from the queries you actually run.',
                },
                {
                  title: 'The slow query, not a guess',
                  content: 'I start from the queries that are actually slow, not from a checklist.',
                },
                {
                  title: 'The query and the app around it',
                  content: 'A missing index and an N+1 in the app are different fixes. I check both.',
                },
                {
                  title: 'A number you can watch',
                  content: 'I leave a way to see the slow queries after I leave.',
                },
              ].map((item, index) => (
                <motion.div key={index} className="flex items-start space-x-4" variants={fadeInUp}>
                  <CheckCircle className="w-6 h-6 text-amber-600 flex-shrink-0 mt-1" />
                  <div>
                    <h3 className="text-xl font-semibold mb-2">{item.title}</h3>
                    <p>{item.content}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.section>

        <motion.section
          className="py-24 bg-white dark:bg-slate-900"
          initial="initial"
          animate="animate"
          variants={staggerChildren}
        >
          <div className="container mx-auto px-4">
            <motion.h2 className="text-3xl font-bold text-center mb-12" variants={fadeInUp}>
              How the work goes
            </motion.h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
              {[
                {
                  icon: BarChart,
                  title: 'The slow log',
                  content: 'I look at the slow log, the locks, and the connection count.',
                },
                {
                  icon: GitBranch,
                  title: 'What hurts users first',
                  content: 'You get a short list, ordered by what hurts users first.',
                },
                {
                  icon: Database,
                  title: 'One change at a time',
                  content: 'I change one thing at a time and watch the query time.',
                },
                {
                  icon: Cloud,
                  title: 'The slow-query view stays',
                  content: 'I leave the slow-query view in place so the next regression is obvious.',
                },
              ].map((step, index) => (
                <motion.div key={index} variants={fadeInUp}>
                  <Card>
                    <CardHeader>
                      <step.icon className="w-10 h-10 text-amber-600 mb-4" />
                      <CardTitle>{step.title}</CardTitle>
                    </CardHeader>
                    <CardContent>{step.content}</CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.section>

        <InfiniteScrollTech technologies={technologies} backgroundColor="#F8F9FA" />

        <motion.section
          className="py-24 bg-white dark:bg-slate-900"
          initial="initial"
          animate="animate"
          variants={staggerChildren}
        >
          <div className="container mx-auto px-4">
            <motion.h2 className="text-3xl font-bold text-center mb-12" variants={fadeInUp}>
              Situations I get called in for
            </motion.h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-24">
              {[
                {
                  title: 'The database runs out of connections',
                  content:
                    'Errors start under load, or right after a deploy added more workers. Each PHP-FPM worker or Lambda can hold its own connection. I look at pooling with RDS Proxy or PgBouncer before raising max_connections.',
                },
                {
                  title: 'One page got slow as the table grew',
                  content:
                    'A page that was fine at launch is slow now, and the table behind it is much bigger. Usually a query scans the whole table, or sorts rows an index could return in order.',
                },
                {
                  title: "A bigger instance didn't help",
                  content:
                    "You moved to a larger RDS or Aurora instance and it's still slow. I find out what the queries are waiting on before anyone resizes again.",
                },
                {
                  title: 'Users see stale data',
                  content:
                    'Reads go to a replica, and the replica falls behind. I check replica lag, what is writing heavily on the primary, and which reads should go to the primary instead.',
                },
              ].map((item, index) => (
                <motion.div key={index} variants={fadeInUp}>
                  <Card>
                    <CardHeader>
                      <CardTitle>{item.title}</CardTitle>
                    </CardHeader>
                    <CardContent>{item.content}</CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
            <motion.h2 className="text-3xl font-bold text-center mb-12" variants={fadeInUp}>
              What I check first
            </motion.h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {[
                {
                  title: 'Top queries by total time',
                  content:
                    'pg_stat_statements on PostgreSQL, the slow query log or Performance Schema on MySQL. A fast query that runs on every request can cost more than one slow report.',
                },
                {
                  title: 'EXPLAIN ANALYZE on the worst ones',
                  content:
                    'I look for sequential scans on big tables, row estimates far from the real count, and sorts that spill to disk.',
                },
                {
                  title: 'Indexes missing and unused',
                  content:
                    'Columns used in joins and WHERE clauses with no index. PostgreSQL does not index foreign keys for you. Unused indexes go too, since each one slows every write.',
                },
                {
                  title: 'Connections and open transactions',
                  content:
                    'The connection count against max_connections, and sessions sitting idle in transaction. On PostgreSQL, a long open transaction also stops vacuum from cleaning dead rows.',
                },
                {
                  title: 'The RDS metrics next to the queries',
                  content:
                    'CPUUtilization, FreeableMemory, and DatabaseConnections in CloudWatch. On gp2 storage I also check BurstBalance. When the burst credits run out, every query slows at once.',
                },
              ].map((item, index) => (
                <motion.div key={index} className="flex items-start space-x-4" variants={fadeInUp}>
                  <CheckCircle className="w-6 h-6 text-amber-600 flex-shrink-0 mt-1" />
                  <div>
                    <h3 className="text-xl font-semibold mb-2">{item.title}</h3>
                    <p>{item.content}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.section>

        <motion.section
          className="py-24 bg-white dark:bg-slate-900"
          initial="initial"
          animate="animate"
          variants={staggerChildren}
        >
          <div className="container mx-auto px-4 text-center">
            <motion.h2 className="text-3xl font-bold mb-8" variants={fadeInUp}>
              If the database is the slow part, start there.
            </motion.h2>
            <motion.div variants={fadeInUp}>
              <Link href="/consultation">
                <Button size="lg" className="bg-slate-900 hover:bg-slate-800 text-white">
                  Book a consult
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
            </motion.div>
          </div>
        </motion.section>

        <motion.section
          className="py-24 bg-gray-50 dark:bg-slate-950"
          initial="initial"
          animate="animate"
          variants={staggerChildren}
        >
          <div className="container mx-auto px-4">
            <motion.h2 className="text-3xl font-bold text-center mb-12" variants={fadeInUp}>
              Questions people ask
            </motion.h2>
            <motion.div variants={fadeInUp}>
              <Accordion type="single" collapsible className="max-w-3xl mx-auto">
                {[
                  {
                    question: 'How do I know the database is the problem?',
                    answer:
                      "Slow queries, timeouts, and a CPU graph that's pegged. If the app feels slow and the database is the wait, that's the sign.",
                  },
                  {
                    question: 'What gets better when the database is faster?',
                    answer:
                      'Pages get faster, and you stop paying for a bigger database that a missing index would have fixed.',
                  },
                  {
                    question: 'Do you work with SQL and NoSQL?',
                    answer:
                      'Yes. I work with MySQL, PostgreSQL, and SQL Server, and with MongoDB and Redis when those are what you already run. The fix depends on which one is slow.',
                  },
                  {
                    question: 'Will the data stay intact?',
                    answer:
                      'I try the change in staging first, and I take a backup before anything that rewrites data.',
                  },
                  {
                    question: 'Can you do this on a cloud database?',
                    answer: "Yes. On AWS, and on Google Cloud or Azure if that's where it already runs.",
                  },
                  {
                    question: 'How long does a database pass take?',
                    answer: 'A few days for the obvious queries. A few weeks if the schema itself is the problem.',
                  },
                ].map((faq, index) => (
                  <AccordionItem key={index} value={`item-${index + 1}`}>
                    <AccordionTrigger>{faq.question}</AccordionTrigger>
                    <AccordionContent>{faq.answer}</AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </motion.div>
          </div>
        </motion.section>
      </main>
    </>
  )
}
