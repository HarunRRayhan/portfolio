// A small evaluator for the subset of Cloudflare's rules language that rules.mjs uses, so the
// tests can run the real expressions against real paths without calling Cloudflare. It throws on
// anything it does not know, which keeps the rules inside the subset the tests can prove.
//
// Supported: and, or, not, parentheses, eq, ne, contains, in {...}, lower(), starts_with(),
// ends_with(), string and number literals, and the fields listed in `context`.

const TOKEN = /\s*(?:("(?:[^"\\]|\\.)*")|(\d+)|([A-Za-z_][A-Za-z0-9_.]*)|(\(|\)|\{|\}|,))/y

function tokenize(source) {
  const tokens = []
  TOKEN.lastIndex = 0
  while (TOKEN.lastIndex < source.length) {
    const start = TOKEN.lastIndex
    const match = TOKEN.exec(source)
    if (!match) {
      if (source.slice(start).trim() === '') break
      throw new Error(`Cannot tokenize near: ${source.slice(start, start + 30)}`)
    }
    if (match[1] !== undefined) tokens.push({ type: 'string', value: JSON.parse(match[1]) })
    else if (match[2] !== undefined) tokens.push({ type: 'number', value: Number(match[2]) })
    else if (match[3] !== undefined) tokens.push({ type: 'word', value: match[3] })
    else tokens.push({ type: 'punct', value: match[4] })
  }
  return tokens
}

const FIELDS = new Set([
  'http.request.uri.path',
  'http.request.method',
  'http.host',
  'http.user_agent',
  'ip.src.asnum',
  'ip.src.country',
  'cf.client.bot',
])

/** Parse once, evaluate many times: returns (context) => boolean. */
export function compile(source) {
  const tokens = tokenize(source)
  let position = 0
  const peek = () => tokens[position]
  const take = () => tokens[position++]
  const isWord = (value) => peek()?.type === 'word' && peek().value === value
  const isPunct = (value) => peek()?.type === 'punct' && peek().value === value
  const expectPunct = (value) => {
    if (!isPunct(value)) throw new Error(`Expected "${value}" at token ${position} in: ${source.slice(0, 80)}`)
    take()
  }

  function parseOr() {
    let left = parseAnd()
    while (isWord('or')) {
      take()
      const right = parseAnd()
      const l = left
      left = (ctx) => l(ctx) || right(ctx)
    }
    return left
  }

  function parseAnd() {
    let left = parseNot()
    while (isWord('and')) {
      take()
      const right = parseNot()
      const l = left
      left = (ctx) => l(ctx) && right(ctx)
    }
    return left
  }

  function parseNot() {
    if (isWord('not')) {
      take()
      const inner = parseNot()
      return (ctx) => !inner(ctx)
    }
    return parseAtom()
  }

  function parseAtom() {
    if (isPunct('(')) {
      take()
      const inner = parseOr()
      expectPunct(')')
      return inner
    }
    const left = parseValue()
    const next = peek()
    if (next?.type === 'word' && ['eq', 'ne', 'contains', 'in'].includes(next.value)) {
      take()
      if (next.value === 'in') {
        expectPunct('{')
        const members = []
        while (!isPunct('}')) members.push(take().value)
        take()
        return (ctx) => members.includes(left(ctx))
      }
      const right = parseValue()
      if (next.value === 'eq') return (ctx) => left(ctx) === right(ctx)
      if (next.value === 'ne') return (ctx) => left(ctx) !== right(ctx)
      return (ctx) => String(left(ctx)).includes(right(ctx))
    }
    // A bare boolean field such as cf.client.bot.
    return (ctx) => Boolean(left(ctx))
  }

  function parseValue() {
    const token = take()
    if (!token) throw new Error(`Unexpected end of expression: ${source.slice(0, 80)}`)
    if (token.type === 'string' || token.type === 'number') return () => token.value
    if (token.type !== 'word') throw new Error(`Unexpected "${token.value}" in: ${source.slice(0, 80)}`)
    if (isPunct('(')) {
      take()
      const args = []
      while (!isPunct(')')) {
        args.push(parseValue())
        if (isPunct(',')) take()
      }
      take()
      const fn = { lower: (s) => s.toLowerCase(), starts_with: (s, p) => s.startsWith(p), ends_with: (s, p) => s.endsWith(p) }[
        token.value
      ]
      if (!fn) throw new Error(`Unsupported function ${token.value}`)
      return (ctx) => fn(...args.map((arg) => arg(ctx)))
    }
    if (!FIELDS.has(token.value)) throw new Error(`Unsupported field ${token.value}`)
    return (ctx) => ctx[token.value]
  }

  const root = parseOr()
  if (position !== tokens.length) throw new Error(`Unexpected "${peek().value}" at token ${position} in: ${source.slice(0, 80)}`)
  return root
}

/** A request as a browser on a normal home connection would send it. Override per case. */
export function request(path, overrides = {}) {
  return {
    'http.request.uri.path': path,
    'http.request.method': 'GET',
    'http.host': 'harun.dev',
    'http.user_agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0 Safari/537.36',
    'ip.src.asnum': 7922,
    'ip.src.country': 'US',
    'cf.client.bot': false,
    ...overrides,
  }
}
