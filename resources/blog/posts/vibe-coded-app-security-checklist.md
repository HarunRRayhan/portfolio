---
title: "Your Vibe-Coded App Is Live. Run These 8 Security Checks"
seoTitle: "Vibe-Coded App Security Checklist: 8 Checks"
slug: "vibe-coded-app-security-checklist"
brief: "You built an app with AI and people are using it. Eight checks for leaked keys, an open database, other people's data, missing limits and surprise bills, with the commands to run."
publishedAt: "2099-06-01T18:00:00.000Z"
draft: true
draftToken: "e74f0dd487e32e91cfa9b2bcd998213c"
readTimeInMinutes: 6
coverImageUrl: "/blog-assets/vibe-coded-app-security-checklist/cover.jpg"
reactionCount: 0
responseCount: 0
replyCount: 0
tags:
  - name: Security
    slug: security
  - name: AI
    slug: ai
  - name: Vibe Coding
    slug: vibe-coding
  - name: Web Development
    slug: web-development
  - name: Supabase
    slug: supabase
---

<p>You described an app, an AI built it, and it works. People can sign up. Maybe some already have.</p>

<p>"It works" and "it's safe" are different tests, and the second one usually never got run. The AI built what you asked for. You probably didn't ask it to stop a stranger from reading your users' table.</p>

<p>Here are eight checks you can run this weekend. You don't need to be a security person. Run them only against your own app.</p>

<h2>The short list</h2>

<table>
<thead>
<tr><th>Check</th><th>What goes wrong</th><th>Time</th></tr>
</thead>
<tbody>
<tr><td>1. Keys in the browser</td><td>Anyone can copy your secret key</td><td>10 min</td></tr>
<tr><td>2. Keys in Git</td><td>Deleted from the code, still in history</td><td>10 min</td></tr>
<tr><td>3. Open database</td><td>Anyone can read or change your tables</td><td>30 min</td></tr>
<tr><td>4. Other people's data</td><td>Change an ID, see someone else's record</td><td>30 min</td></tr>
<tr><td>5. Unprotected actions</td><td>The button is hidden, the endpoint isn't</td><td>30 min</td></tr>
<tr><td>6. No rate limits</td><td>A script sends 10,000 emails or AI calls</td><td>30 min</td></tr>
<tr><td>7. No spending cap</td><td>You find out from the invoice</td><td>15 min</td></tr>
<tr><td>8. No tested backup</td><td>One bad command and it's gone</td><td>1 hour</td></tr>
</tbody>
</table>

<p>Short on time? Do 1, 3, 4 and 7.</p>

<h2>1. Is a secret key in your frontend?</h2>

<p>Everything your app sends to the browser can be read by anyone. In Vite, any variable that starts with <a href="https://vite.dev/guide/env-and-mode" target="_blank" rel="noopener noreferrer"><code>VITE_</code> ends up in the bundle</a>. In Next.js, <a href="https://nextjs.org/docs/app/guides/environment-variables" target="_blank" rel="noopener noreferrer"><code>NEXT_PUBLIC_</code> does the same</a>. AI tools sometimes add the prefix to make an "undefined variable" error go away.</p>

<p>Build your app, then search what you're about to ship:</p>

<pre><code class="language-bash">npm run build

# Use dist/ for Vite, .next/static/ for Next.js
grep -rhoE &#x27;sk-[A-Za-z0-9_-]{20,}|sk_live_[A-Za-z0-9]+|sb_secret_[A-Za-z0-9_-]+|AKIA[0-9A-Z]{16}&#x27; dist/

# Which variables did you mark as public?
grep -hE &#x27;^(VITE_|NEXT_PUBLIC_)&#x27; .env* | cut -d= -f1 | sort -u</code></pre>

<p>The first command should print nothing. It only knows a few key formats, so read the second list too. A name with <code>SECRET</code>, <code>PRIVATE</code> or <code>SERVICE_ROLE</code> in it is a problem.</p>

<p>Some keys are meant to be public, such as a Stripe publishable key or a <a href="https://supabase.com/docs/guides/api/api-keys" target="_blank" rel="noopener noreferrer">Supabase publishable key</a>. Secret keys aren't. If one leaked, make a new one and revoke the old one. Removing it from the code isn't enough, because someone may already have it.</p>

<p>Supabase users have a second job. Supabase says it's deprecating the old <code>anon</code> and <code>service_role</code> keys in early 2027, so move to <code>sb_publishable_</code> and <code>sb_secret_</code> keys while you're in there.</p>

<h2>2. Is a key sitting in your Git history?</h2>

<p>You committed <code>.env</code> once, noticed, and deleted it. It's still in the history. <a href="https://github.com/gitleaks/gitleaks" target="_blank" rel="noopener noreferrer">Gitleaks</a> reads every commit:</p>

<pre><code class="language-bash"># macOS: brew install gitleaks
gitleaks git . --redact --verbose</code></pre>

<p>Rotate every real key it finds. Then make sure <code>.env</code> is in <code>.gitignore</code>, and turn on <a href="https://docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection" target="_blank" rel="noopener noreferrer">GitHub's push protection</a> where your plan allows it. It blocks many secrets before they reach the repository.</p>

<h2>3. Can a stranger query your database?</h2>

<p>This is the big one for apps on Supabase or Firebase, because the browser talks to the database directly. The public key is fine to expose only if the database rules do their job.</p>

<p><strong>Supabase.</strong> A table in an exposed schema without Row Level Security is <a href="https://supabase.com/docs/guides/database/postgres/row-level-security" target="_blank" rel="noopener noreferrer">readable and writable by any role with a grant on it</a>, and on many projects new tables get those grants automatically. List the tables with RLS off:</p>

<pre><code class="language-sql">select tablename
from pg_tables
where schemaname = &#x27;public&#x27; and rowsecurity = false;</code></pre>

<p>Then try it from outside, with nothing but the public key:</p>

<pre><code class="language-bash">curl &quot;https://YOUR-PROJECT.supabase.co/rest/v1/YOUR_TABLE?select=*&amp;limit=1&quot; \
  -H &quot;apikey: YOUR_PUBLISHABLE_KEY&quot;</code></pre>

<p>If a row comes back from a table that shouldn't be public, fix it now. This lets a signed-in user read their own rows and nobody else's:</p>

<pre><code class="language-sql">alter table public.notes enable row level security;

create policy &quot;read own notes&quot;
  on public.notes for select
  to authenticated
  using ((select auth.uid()) = user_id);</code></pre>

<p>You'll need matching policies for insert, update and delete. Turning on RLS with no policy blocks the app's access, so test after each table. Views can skip RLS, so check those too.</p>

<p><strong>Firebase.</strong> Open your rules and look for <code>allow read, write: if true;</code>. That means <a href="https://firebase.google.com/docs/rules/insecure-rules" target="_blank" rel="noopener noreferrer">anyone with your project ID can steal or delete the data</a>. A rule that only checks <code>request.auth != null</code> lets every signed-up user in, including one who signed up a minute ago to look around.</p>

<h2>4. Can one user see another user's data?</h2>

<p>Make two accounts. As the first one, create something private: an order, a note, an invoice. Copy its URL or the request from your browser's Network tab. Now sign in as the second account and ask for the same thing.</p>

<p>If you get it, your app checks <em>that</em> someone is logged in but not <em>whose</em> record it is. OWASP puts this first on its API security list, as <a href="https://api-security.owasp.org/editions/2023/en/0x11-t10/" target="_blank" rel="noopener noreferrer">broken object level authorization</a>. The fix goes in the query:</p>

<pre><code class="language-javascript">// Anyone signed in can read any invoice
const invoice = await db.invoice.findUnique({ where: { id: params.id } })

// Only the owner can
const invoice = await db.invoice.findFirst({
  where: { id: params.id, userId: session.user.id },
})</code></pre>

<p>Try editing and deleting too, not just reading. Long random IDs don't fix this. They only make the ID harder to guess.</p>

<h2>5. Are your actions protected on the server?</h2>

<p>Hiding the "Admin" button protects nothing. Someone can call the endpoint without your UI. Copy an admin request from the Network tab as cURL, delete the cookie and <code>Authorization</code> header, and run it. You want a 401 or 403. Then run it as a normal user.</p>

<p>Also look for anything the server believes because the browser said so: a <code>role</code>, a <code>userId</code>, a price, a "payment succeeded" flag. The server should work those out itself. Payment status should come from the payment provider's signed webhook.</p>

<h2>6. What happens if a script hits it 10,000 times?</h2>

<p>Find every endpoint that costs you money or bothers someone: sign-up, password reset, contact form, anything that sends email or SMS, anything that calls an AI model. Each needs a limit per user and per IP address, and public forms need a bot check such as Cloudflare Turnstile.</p>

<p>Ask your AI tool for it by name: "Add a server-side rate limit to these routes, stored somewhere all instances share." A counter held in memory doesn't work well on serverless hosting, where each instance counts on its own. If your site sits behind Cloudflare, you can also <a href="https://harun.dev/blog/block-scanner-traffic-cloudflare-waf-rules" target="_blank" rel="noopener noreferrer">stop a lot of scanner traffic at the edge</a>.</p>

<h2>7. Will anything stop the bill?</h2>

<p>An alert and a limit aren't the same thing, and the default is often the alert, or nothing.</p>

<ul>
<li><strong>Vercel:</strong> <a href="https://vercel.com/docs/spend-management" target="_blank" rel="noopener noreferrer">setting a budget doesn't stop usage on its own</a>. Turn on "Pause production deployments" too. Some charges, such as AI Gateway and storage, keep going.</li>
<li><strong>AWS:</strong> <a href="https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html" target="_blank" rel="noopener noreferrer">cost budgets send alerts</a>, and the notice can arrive after the charge. Create one anyway, today.</li>
<li><strong>AI APIs:</strong> set a monthly limit or use prepaid credit with auto top-up off, whichever your provider offers.</li>
</ul>

<p>A cap can take your app offline. For a side project, I'd take that over an open-ended bill.</p>

<h2>8. Can you get your data back?</h2>

<p>Check whether your database plan includes backups at all. Free plans often don't. Then restore one into a separate, empty project and open the app against it. Until you've done that, you have a file, not a backup.</p>

<p>While you're there, stop your AI agent from working against the live database. Give it a development copy.</p>

<h2>Let the AI help, then check its work</h2>

<p>Paste this into your coding tool:</p>

<pre><code class="language-text">Review this app as an attacker would. Don&#x27;t change any code yet.
List every API route, server action and database table. For each one, say who
can call or read it, how that is enforced, and which file and line enforce it.
If nothing enforces it, say &quot;nothing&quot;.</code></pre>

<p>Asking for the file and line matters. It's easy for a model to tell you the app is secure. It's harder to point at a check that isn't there. Then run checks 3, 4 and 5 yourself, because a review isn't a test.</p>

<p>Passing all eight doesn't make an app secure. It closes the doors that are easiest to walk through. If you store health, payment or children's data, or the app now earns real money, get someone to review it properly. That's part of my <a href="https://harun.dev/services/security-consulting" target="_blank" rel="noopener noreferrer">security consulting</a> work.</p>

<p>Hope you enjoyed this one, and that your checks came back boring. Find me on X at <a href="https://x.com/harundotdev" target="_blank" rel="noopener noreferrer">https://x.com/harundotdev</a>, and grab every other link from my bio at <a href="https://harun.dev/bio" target="_blank" rel="noopener noreferrer">https://harun.dev/bio</a>.</p>
