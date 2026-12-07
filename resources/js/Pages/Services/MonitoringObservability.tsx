'use client'

import { ServiceHero } from '@/Components/ServiceHero'
import { Button } from '@/Components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/ui/card'
import { MonitorSmartphone, BarChart, Bell, ArrowRight, CheckCircle, Cloud, GitBranch } from 'lucide-react'
import { Link } from '@inertiajs/react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/Components/ui/accordion'
import { motion } from 'framer-motion'
import { InfiniteScrollTech } from '@/Components/InfiniteScrollTech'
import { getImageUrl } from '@/lib/imageUtils'

const technologies = [
  {
    name: 'Prometheus',
    logo: getImageUrl('/images/logos/tech/prometheus-icon-color.svg'),
  },
  {
    name: 'Grafana',
    logo: getImageUrl('/images/logos/grafana_logo_swirl_fullcolor.svg'),
  },
  {
    name: 'ELK Stack',
    logo: getImageUrl('/images/logos/logo-elastic-outlined-black.svg'),
  },
  {
    name: 'Datadog',
    logo: getImageUrl('/images/logos/tech/dd_vertical_purple.png'),
  },
  {
    name: 'New Relic',
    logo: getImageUrl('/images/logos/tech/new_relic_logo_vertical.svg'),
  },
  {
    name: 'Splunk',
    logo: getImageUrl('/images/logos/tech/splunk-logo.png'),
  },
  {
    name: 'Nagios',
    logo: getImageUrl('/images/logos/Nagios-Logo.jpg'),
  },
  {
    name: 'Zabbix',
    logo: getImageUrl('/images/logos/tech/zabbix_logo_500x131.png'),
  },
  {
    name: 'Jaeger',
    logo: getImageUrl('/images/logos/tech/jaeger-logo.png'),
  },
  {
    name: 'Zipkin',
    logo: getImageUrl('/images/logos/zipkin-logo-200x119.jpg'),
  },
  {
    name: 'AWS CloudWatch',
    logo: getImageUrl('/images/logos/aws-cloudwatch-logo.svg'),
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

export default function MonitoringObservability({ canonicalUrl }: { canonicalUrl?: string }) {
  return (
    <>
      <main className="flex flex-col min-h-screen">
        <ServiceHero
          icon={BarChart}
          title="Monitoring & Observability"
          description="Metrics, logs, and traces, so you hear about a failure before your users do."
          backgroundImage="/service-assets/monitoring-observability/hero.jpg"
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
                  icon: MonitorSmartphone,
                  title: 'Metrics on what you already run',
                  content: 'I put metrics on the hosts, the app, and the cloud services you already run.',
                },
                {
                  icon: BarChart,
                  title: 'Which call ate the time',
                  content: 'I trace the slow request so you can see which call ate the time.',
                },
                {
                  icon: Bell,
                  title: 'An alarm that reaches a person',
                  content: 'An alarm should reach the person who can fix it, and it should not fire all day.',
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
                  title: 'The whole path',
                  content:
                    'Host, app, and the dependency in between. A green dashboard that hides the failure is useless.',
                },
                {
                  title: 'A dashboard you will open',
                  content: "I put the few graphs you'd check during an incident on one screen.",
                },
                {
                  title: 'Page before the users do',
                  content: 'The alarm fires on the thing that breaks the app, not on every CPU twitch.',
                },
                {
                  title: 'After the graphs exist',
                  content: 'Once the graphs exist, the slow path and the wasted capacity are easier to see.',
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
                  icon: MonitorSmartphone,
                  title: 'What fails silently',
                  content: 'I look at what you can already see, and what fails silently.',
                },
                {
                  icon: Cloud,
                  title: 'Which alarm pages a person',
                  content: 'You get the metrics, the logs, and which alarm pages a person.',
                },
                {
                  icon: GitBranch,
                  title: 'A dashboard and a test page',
                  content: 'I install it, build the dashboard, and send a test page.',
                },
                {
                  icon: BarChart,
                  title: 'Quiet the noisy alarms',
                  content: 'I tune the noisy alarms before I add more graphs.',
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
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {[
                {
                  title: 'Users report the outage before the alarm does',
                  content:
                    'The dashboards were green while checkout failed. The alarms watched CPU and disk, and nothing watched the requests that broke.',
                },
                {
                  title: 'On-call gets paged all night for nothing',
                  content:
                    'Most pages clear on their own before anyone opens a laptop. After a few weeks people stop reading them, and the real one gets missed.',
                },
                {
                  title: 'The monitoring bill grew faster than the app',
                  content:
                    'Debug logs ship at full volume, and custom metrics multiply with every new label. The CloudWatch or Datadog invoice becomes its own line item.',
                },
                {
                  title: 'A slow request with no clue where the time went',
                  content:
                    'The request passes through several services and a queue. Each log says it was fine. Without a trace, nobody can say which hop was slow.',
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
            <motion.h2 className="text-3xl font-bold text-center mt-20 mb-12" variants={fadeInUp}>
              What I check first
            </motion.h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {[
                {
                  title: 'Alarms on what users feel',
                  content:
                    'On an ALB I start with HTTPCode_Target_5XX_Count and TargetResponseTime. Errors and latency come before CPU, because users feel those first.',
                },
                {
                  title: 'Percentiles, not averages',
                  content:
                    'An average latency can look fine while one request in a hundred takes ten seconds. I alarm on p99, or at least p95.',
                },
                {
                  title: 'What happens when the data stops',
                  content:
                    'A CloudWatch alarm treats missing data as missing by default. A service that dies and stops sending metrics can sit in INSUFFICIENT_DATA instead of ALARM. For heartbeat metrics I set missing data to breaching.',
                },
                {
                  title: 'Label cardinality and log retention',
                  content:
                    'A Prometheus label holding a user ID or a raw URL creates a new series for every value. In CloudWatch, each dimension combination is a separate custom metric. Log groups also never expire unless someone sets retention.',
                },
                {
                  title: 'Trace context across every hop',
                  content:
                    'OpenTelemetry passes the W3C traceparent header over HTTP. A queue drops it unless the producer writes it into the message attributes and the consumer reads it back.',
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
              If users hear about a failure before you do, start there.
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
                    question: 'What is the difference between a metric and being able to ask why?',
                    answer:
                      "Monitoring is the metric you already decided to watch. Observability is being able to ask why a request was slow when you didn't predict the question.",
                  },
                  {
                    question: 'Which tools do you use?',
                    answer:
                      'Prometheus, Grafana, and CloudWatch. Datadog or an ELK stack if you already pay for one. I start with what you have.',
                  },
                  {
                    question: 'What changes once you can see a failure?',
                    answer: 'You hear about a failure before your users do, and you can see which part ate the time.',
                  },
                  {
                    question: 'Can you set up a few graphs and an alarm?',
                    answer:
                      "Yes. A few graphs you'd open during an incident, and an alarm that pages a person. Not a wall of green boxes.",
                  },
                  {
                    question: 'How do you watch a system made of many services?',
                    answer:
                      'I trace one request across the services, put the logs in one place, and give each service a health check.',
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
