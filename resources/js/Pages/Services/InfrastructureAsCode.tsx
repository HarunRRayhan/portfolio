'use client'

import { Link } from '@inertiajs/react'
import { motion } from 'framer-motion'
import { ServiceHero } from '@/Components/ServiceHero'
import { Button } from '@/Components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/ui/card/index'
import { Server, GitBranch, ArrowRight, CheckCircle, BarChart, Users, Code, Cloud } from 'lucide-react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/Components/ui/accordion'

const fadeInUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.6 },
}

const staggerChildren = {
  animate: { transition: { staggerChildren: 0.1 } },
}

export default function InfrastructureAsCodePage({ canonicalUrl }: { canonicalUrl?: string }) {
  return (
    <>
      <main className="flex flex-col min-h-screen">
        <ServiceHero
          icon={Server}
          title="Infrastructure as Code"
          description="Need to change AWS infrastructure without guessing what Terraform will touch? I can help review the current stack, make the change, and check the plan before it is applied."
          backgroundImage="/service-assets/infrastructure-as-code/hero.jpg"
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
              Where I can help with Terraform
            </motion.h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {[
                {
                  icon: Code,
                  title: 'Changes to an existing stack',
                  content:
                    'Add or change AWS resources in your Terraform code. Start with the modules, state, account, and region you already use.',
                },
                {
                  icon: GitBranch,
                  title: 'Plan and IAM review',
                  content:
                    'Read the Terraform plan for replacements, downtime, and unexpected cost. Check generated IAM policies before a change reaches production.',
                },
                {
                  icon: Cloud,
                  title: 'Checks in the delivery pipeline',
                  content:
                    'Add validation and plan checks to the pull request workflow so reviewers can see what will change before an apply.',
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
              What the work includes
            </motion.h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {[
                {
                  title: 'Your existing conventions',
                  content:
                    'I read the repository and its deployment rules before editing. Resource names, state location, account boundaries, and cost limits matter more than a generic template.',
                },
                {
                  title: 'A reviewable plan',
                  content:
                    'The change comes with a Terraform plan and a short explanation of additions, replacements, and anything that needs a human decision.',
                },
                {
                  title: 'Checks before apply',
                  content:
                    'Validation catches syntax and provider errors. The full plan catches changes validation cannot see, including resource replacement and drift.',
                },
                {
                  title: 'A usable handoff',
                  content:
                    'I document the commands, state assumptions, and review steps so your team can make the next change without rediscovering them.',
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
              How an engagement starts
            </motion.h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
              {[
                {
                  icon: BarChart,
                  title: '1. Read the stack',
                  content:
                    'I look at the repository, state backend, AWS accounts, deployment path, and the change you need to make.',
                },
                {
                  icon: Code,
                  title: '2. Agree on the change',
                  content:
                    'You and I identify the affected resources and decide what needs review or should stay out of scope.',
                },
                {
                  icon: GitBranch,
                  title: '3. Code and plan',
                  content:
                    'I make the change, run validation, and review the plan with you before anything is applied.',
                },
                {
                  icon: Users,
                  title: '4. Hand over',
                  content: 'You get the code, the plan review notes, and the steps needed to maintain the change.',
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

        <section className="py-20 bg-[#F8F9FA] dark:bg-slate-950">
          <div className="container mx-auto px-4 max-w-3xl">
            <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">See the workflow before we talk</h2>
            <p className="text-lg text-gray-700 dark:text-slate-200 mb-6">
              I wrote up how I use Claude Code with Terraform on AWS, including the context file, validation hooks, plan
              review, and the places where I still check everything myself.
            </p>
            <Link
              href="/blog/claude-code-for-aws-infrastructure-agentic-devops-workflow-with-terraform"
              className="inline-flex items-center font-semibold text-amber-700 dark:text-amber-300 hover:text-amber-800 dark:hover:text-amber-300"
            >
              Read my AWS and Terraform workflow <ArrowRight className="w-4 h-4 ml-2" />
            </Link>
          </div>
        </section>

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
                  title: 'The state no longer matches the account',
                  content:
                    'Someone fixed an incident in the AWS console. Now every plan shows changes nobody wrote, and the team is afraid to apply anything.',
                },
                {
                  title: 'A small edit wants to replace the database',
                  content:
                    'A rename or a changed attribute shows up as destroy and create on an RDS instance. I find out why before anyone types yes.',
                },
                {
                  title: 'Resources Terraform has never seen',
                  content:
                    'Part of the account was built by hand. I bring it under Terraform with import blocks and check that the next plan is empty.',
                },
                {
                  title: 'One state file holds everything',
                  content:
                    'Network, databases, and app services share one state. Every plan is slow, and every apply puts unrelated parts at risk. I split it along the lines that change at different speeds.',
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
                  title: 'The state backend and its lock',
                  content:
                    'Where state lives, whether the S3 bucket has versioning on, and how locking works. Older setups lock with a DynamoDB table. Newer Terraform versions can lock in S3 itself with use_lockfile.',
                },
                {
                  title: 'Every line that says must be replaced',
                  content:
                    'On a stateful resource, forces replacement is where data loss starts. Sometimes the fix is a moved block. Sometimes it is prevent_destroy and a different change.',
                },
                {
                  title: 'Version pins and the lock file',
                  content:
                    'I check that the AWS provider and modules are pinned and that .terraform.lock.hcl is committed. A new major provider version can change defaults under you.',
                },
                {
                  title: 'Drift before the change',
                  content:
                    'I run terraform plan -refresh-only first. It shows what changed outside Terraform without proposing to touch real infrastructure. If the drift was intended, it goes into the code. If not, the next apply puts it back.',
                },
                {
                  title: 'IAM inside the plan',
                  content:
                    'Wildcard actions, iam:PassRole on every resource, and trust policies that let too many principals assume a role. These pass validation and still fail a review.',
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
              Need a second set of eyes on a Terraform change?
            </motion.h2>
            <motion.div variants={fadeInUp}>
              <Link href="/contact">
                <Button size="lg" className="bg-slate-900 hover:bg-slate-800 text-white">
                  Discuss your infrastructure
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
                    question: 'Can you work with the Terraform code we already have?',
                    answer:
                      'Yes. I start by reading your modules, state setup, account boundaries, and deployment rules. The aim is to make the requested change in your existing stack rather than replace it with a new template.',
                  },
                  {
                    question: 'What do you check before applying a Terraform plan?',
                    answer:
                      'I run validation and review the plan for resource replacement, downtime, IAM permissions, and unexpected cost. A valid configuration can still produce a risky plan, so the plan needs a human review.',
                  },
                  {
                    question: 'Can you add checks to our pull request workflow?',
                    answer:
                      'Yes. I can add validation and plan checks that fit your repository and approval process. Reviewers should be able to see the proposed infrastructure change before an apply.',
                  },
                  {
                    question: 'What will we have when the work is done?',
                    answer:
                      'You will have the code change, the reviewed plan, and notes on the state assumptions and steps your team needs for the next change. The exact handoff depends on the scope we agree on first.',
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
