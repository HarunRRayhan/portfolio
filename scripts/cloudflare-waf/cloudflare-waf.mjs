#!/usr/bin/env node
// Push the harun.dev WAF rules in rules.mjs to Cloudflare, without touching rules this repo does
// not own (a rule is ours when its description starts with "abuse: ").
//
//   node scripts/cloudflare-waf/cloudflare-waf.mjs check      offline: parse, limits (no token)
//   node scripts/cloudflare-waf/cloudflare-waf.mjs plan       read the zone, show what would change
//   node scripts/cloudflare-waf/cloudflare-waf.mjs apply --yes
//   node scripts/cloudflare-waf/cloudflare-waf.mjs disable --yes   turn our rules off (rollback)
//   node scripts/cloudflare-waf/cloudflare-waf.mjs remove --yes    delete our rules
//
// Token: CLOUDFLARE_WAF_API_TOKEN, else CLOUDFLARE_API_TOKEN (env, or .secrets/cloudflare.env).
// It needs Zone > Zone WAF > Edit on harun.dev. Zone: CLOUDFLARE_ZONE_ID. Values are never printed.

import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compile } from './expression.mjs'
import { OWNED_PREFIX, PLAN, phases } from './rules.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const API = 'https://api.cloudflare.com/client/v4'

function loadEnvFile(path) {
  if (!existsSync(path)) return
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const match = line.match(/^([A-Z][A-Z0-9_]*)=(.*)$/)
    if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2].trim().replace(/^["']|["']$/g, '')
  }
}

/** Offline checks shared with the tests: every expression parses and fits the Free plan. */
export function validate() {
  const problems = []
  for (const [phase, rules] of Object.entries(phases)) {
    const limit = phase === 'http_ratelimit' ? PLAN.rateLimitRules : PLAN.customRules
    if (rules.length > limit) problems.push(`${phase}: ${rules.length} rules, the plan allows ${limit}`)
    for (const rule of rules) {
      if (!rule.description.startsWith(OWNED_PREFIX)) problems.push(`${rule.description}: must start with "${OWNED_PREFIX}"`)
      if (rule.expression.length > PLAN.expressionLength) problems.push(`${rule.description}: expression is ${rule.expression.length} characters`)
      try {
        compile(rule.expression)
      } catch (error) {
        problems.push(`${rule.description}: ${error.message}`)
      }
    }
  }
  return problems
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const owned = (rule) => typeof rule.description === 'string' && rule.description.startsWith(OWNED_PREFIX)
const KEEP = ['id', 'action', 'action_parameters', 'expression', 'description', 'enabled', 'ratelimit', 'logging']
const clean = (rule) => Object.fromEntries(KEEP.filter((key) => rule[key] !== undefined).map((key) => [key, rule[key]]))
const comparable = (rule) => ({
  action: rule.action,
  expression: rule.expression,
  enabled: rule.enabled !== false,
  ratelimit: rule.ratelimit ?? null,
})

function connection() {
  loadEnvFile(resolve(root, '.secrets/cloudflare.env'))
  const token = process.env.CLOUDFLARE_WAF_API_TOKEN || process.env.CLOUDFLARE_API_TOKEN
  const zone = process.env.CLOUDFLARE_ZONE_ID
  if (!token || !zone) throw new Error('Set CLOUDFLARE_ZONE_ID and CLOUDFLARE_WAF_API_TOKEN (or CLOUDFLARE_API_TOKEN) in .secrets/cloudflare.env')
  return { token, zone }
}

async function api({ token, zone }, method, path, body) {
  const response = await fetch(`${API}/zones/${zone}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await response.json().catch(() => ({}))
  return { status: response.status, ok: response.ok && json.success !== false, json }
}

async function readPhase(conn, phase) {
  const result = await api(conn, 'GET', `/rulesets/phases/${phase}/entrypoint`)
  if (result.status === 404) return []
  if (!result.ok) {
    const message = (result.json.errors ?? []).map((error) => error.message).join('; ') || `HTTP ${result.status}`
    throw new Error(`Cannot read ${phase}: ${message}. The token needs Zone > Zone WAF > Edit on this zone.`)
  }
  return result.json.result?.rules ?? []
}

function build(phase, current, mode) {
  const foreign = current.filter((rule) => !owned(rule)).map(clean)
  const ours = mode === 'remove' ? [] : phases[phase].map((rule) => ({ ...rule, enabled: mode === 'disable' ? false : rule.enabled }))
  return [...foreign, ...ours]
}

function describe(phase, current, mode) {
  const lines = []
  const existing = new Map(current.filter(owned).map((rule) => [rule.description, rule]))
  const wanted = mode === 'remove' ? [] : phases[phase].map((rule) => ({ ...rule, enabled: mode === 'disable' ? false : rule.enabled }))
  for (const rule of wanted) {
    const found = existing.get(rule.description)
    existing.delete(rule.description)
    lines.push(`  ${!found ? 'add   ' : same(comparable(found), comparable(rule)) ? 'keep  ' : 'change'} ${rule.action.padEnd(17)} ${rule.description}`)
  }
  for (const rule of existing.values()) lines.push(`  remove ${rule.action.padEnd(16)} ${rule.description}`)
  const foreign = current.filter((rule) => !owned(rule))
  lines.push(`  ${foreign.length} other rule(s) left untouched${foreign.length ? `: ${foreign.map((rule) => rule.description || rule.id).join(', ')}` : ''}`)
  return lines
}

async function run(command, flags) {
  if (command === 'check') {
    const problems = validate()
    if (problems.length) {
      console.error(problems.map((problem) => `- ${problem}`).join('\n'))
      return 1
    }
    console.log(`ok: ${Object.values(phases).flat().length} rules parse and fit the Free plan`)
    return 0
  }

  if (!['plan', 'apply', 'disable', 'remove'].includes(command)) {
    console.error('Usage: cloudflare-waf.mjs check | plan | apply --yes | disable --yes | remove --yes')
    return 2
  }
  const problems = validate()
  if (problems.length) {
    console.error(problems.map((problem) => `- ${problem}`).join('\n'))
    return 1
  }

  const conn = connection()
  const mode = command === 'plan' ? 'apply' : command
  const writes = []
  for (const phase of Object.keys(phases)) {
    const current = await readPhase(conn, phase)
    console.log(`${phase}`)
    console.log(describe(phase, current, mode).join('\n'))
    const rules = build(phase, current, mode)
    const limit = phase === 'http_ratelimit' ? PLAN.rateLimitRules : PLAN.customRules
    if (rules.length > limit) {
      // Rate limit slots are scarce (one on Free) and another rule may hold it. Never displace it.
      if (phase === 'http_ratelimit') {
        console.log(`  skipped: the plan allows ${limit} rate limiting rule(s) and another rule holds the slot`)
        continue
      }
      throw new Error(`${phase} would hold ${rules.length} rules, the plan allows ${limit}`)
    }
    writes.push({ phase, rules })
  }
  if (command === 'plan') {
    console.log('\nPlan only. Nothing was changed. Run `apply --yes` to deploy.')
    return 0
  }
  if (!flags.includes('--yes')) {
    console.error(`\nRefusing to ${command} without --yes.`)
    return 2
  }
  for (const { phase, rules } of writes) {
    const result = await api(conn, 'PUT', `/rulesets/phases/${phase}/entrypoint`, { rules })
    if (!result.ok) throw new Error(`PUT ${phase} failed: ${(result.json.errors ?? []).map((error) => error.message).join('; ') || result.status}`)
    const back = await readPhase(conn, phase)
    console.log(`${phase}: ${back.length} rule(s) now live, ${back.filter(owned).length} ours`)
  }
  return 0
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command = '', ...flags] = process.argv.slice(2)
  run(command, flags).then(
    (code) => process.exit(code),
    (error) => {
      console.error(error.message)
      process.exit(1)
    },
  )
}
