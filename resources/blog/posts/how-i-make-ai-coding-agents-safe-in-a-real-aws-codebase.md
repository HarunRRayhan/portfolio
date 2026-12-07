---
title: "How I Make AI Coding Agents Safe in a Real AWS Codebase"
slug: "how-i-make-ai-coding-agents-safe-in-a-real-aws-codebase"
brief: "The guardrails, permissions, and review flow I use so coding agents can help without touching the wrong AWS resources"
publishedAt: "2026-06-03T10:31:33.829Z"
readTimeInMinutes: 7
reactionCount: 0
responseCount: 0
replyCount: 0
sourceUrl: "https://web.archive.org/web/*/https://blog.harun.dev/how-i-make-ai-coding-agents-safe-in-a-real-aws-codebase"
coverImageUrl: "/blog-assets/how-i-make-ai-coding-agents-safe-in-a-real-aws-codebase/cover.jpg"
tags:
  - name: "AWS"
    slug: "aws"
  - name: "AI"
    slug: "ai"
  - name: "Devops"
    slug: "devops"
  - name: "TypeScript"
    slug: "typescript"
  - name: "Nodejs"
    slug: "nodejs"
---
<p>AI coding agents are useful, but only if you treat them like a fast junior engineer, not like a magic autopilot.</p>
<p>I use them to save time on repetitive work, explore code paths, draft changes, and help me understand a messy repo faster. I do not let them roam free in production, guess at infrastructure changes, or push anything without a review loop.</p>
<p>That sounds obvious, but once you start using agents every day, the boundary matters. A small mistake in a normal app codebase is annoying. A small mistake in an AWS codebase can become an IAM problem, a deployment problem, or an expensive surprise.</p>
<p>So I built a workflow that keeps the speed and removes most of the risk. This post is the version I actually trust.</p>
<p>If you want the short version, my rule is simple: the agent can suggest, but it cannot decide alone.</p>
<p><img src="https://images.pexels.com/photos/5474295/pexels-photo-5474295.jpeg?auto=compress&amp;cs=tinysrgb&amp;h=650&amp;w=940" alt="Developer working on a laptop with cloud security in mind" />
<sub>Photo by <a href="https://www.pexels.com/@cottonbro">cottonbro studio</a> on <a href="https://www.pexels.com/photo/hands-on-a-laptop-keyboard-5474295/">Pexels</a></sub></p>
<h2>Where AI Agents Help Me Most</h2>
<p>The best use of an AI coding agent is not &quot;write my whole app&quot;. The best use is the boring stuff that still takes time.</p>
<p>Here is where I actually use them:</p>
<ul>
<li>explaining a code path before I touch it</li>
<li>finding similar patterns across a repo</li>
<li>drafting a refactor that I will inspect line by line</li>
<li>generating tests for a change I already understand</li>
<li>summarizing logs, error traces, or a failing deployment path</li>
</ul>
<p>That last one matters a lot in AWS work. When a deployment breaks, I do not want an agent guessing. I want it to read the logs, compare the last good deployment with the broken one, and point me to the likely file or config that changed.</p>
<p>This is the sweet spot. The agent saves time, but I stay in charge of the actual decision.</p>
<p>The moment I start asking it to invent architecture, permissions, or rollout logic from scratch, I slow down on review and increase the chance of a bad change.</p>
<h2>The Guardrails I Put in Front of It</h2>
<p>The first thing I learned is that guardrails beat clever prompts.</p>
<p>A good prompt helps, but a good boundary is better. I try to make the agent operate inside a limited scope from the start.</p>
<p>My basic guardrails look like this:</p>
<pre><code class="language-text">- Work only in the current branch
- Do not modify infrastructure without explicit instruction
- Prefer small patches over large rewrites
- If a file touches IAM, networking, deployment, or secrets, stop and explain first
- Write tests for behavior changes before suggesting the final patch
</code></pre>
<p>I also separate tasks by risk. Low-risk work like renaming a helper, adding validation, or drafting tests is fair game. High-risk work like IAM policies, Terraform, deployment scripts, S3 buckets, or CloudFront settings gets a harder review pass.</p>
<p>That separation keeps the agent useful without making it reckless.</p>
<p>I also like to keep the agent working from a narrow question. Instead of saying &quot;fix the repo&quot;, I say something like &quot;inspect the Lambda deploy path and tell me why the latest build is failing&quot;. Clear scope produces much better output.</p>
<p>The less room the agent has to improvise, the better the result usually is.</p>
<h2>Permissions Matter More Than Prompts</h2>
<p>If an AI agent has too much access, prompts do not save you.</p>
<p>In a real AWS codebase, I try to think about permissions the same way I think about IAM. Give the minimum access required for the task, then expand only when necessary.</p>
<p>That means I avoid handing an agent broad write access to everything by default. I prefer:</p>
<ul>
<li>read access to the repo first</li>
<li>targeted write access only when I know the task</li>
<li>no direct AWS credentials for casual code exploration</li>
<li>no access to secrets files unless the work truly needs it</li>
</ul>
<p>For cloud changes, I want the agent to work against code, not against live resources. It can inspect Terraform, CloudFormation, shell scripts, Docker files, and deployment configs. But when something looks risky, I want a human in the loop before it touches anything live.</p>
<p>The same logic applies to CI. If the agent suggests a pipeline change, I review the permissions, the execution order, and the rollback path. A workflow that can deploy is also a workflow that can break things if it is too broad.</p>
<p>So my rule is: use the agent to prepare changes, not to bypass control.</p>
<p><img src="https://images.pexels.com/photos/6570858/pexels-photo-6570858.jpeg?auto=compress&amp;cs=tinysrgb&amp;h=650&amp;w=940" alt="Cloud infrastructure permissions and security" />
<sub>Photo by <a href="https://www.pexels.com/@thegr8ossab">Ilman Muhammad</a> on <a href="https://www.pexels.com/photo/white-cctv-camera-under-the-blue-sky-6570858/">Pexels</a></sub></p>
<h2>I Make the Agent Prove the Change With Tests</h2>
<p>I trust an agent more when it can prove what it changed.</p>
<p>For application code, that usually means tests. For infrastructure code, that means plan output, validation, or dry-run style checks. For deployment scripts, that means a local run against a safe target or a controlled preview.</p>
<p>If the agent changes behavior, I want to see at least one of these:</p>
<ol>
<li>a failing test before the change</li>
<li>a passing test after the change</li>
<li>a build or lint command that proves the patch is clean</li>
<li>a plan or diff that shows the risk clearly</li>
</ol>
<p>That is especially important in AWS work, where a tiny config change can have a bigger blast radius than it first appears.</p>
<p>I also like to ask the agent for the test first. This keeps the change honest. If the agent cannot tell me what would fail before the fix, I do not want to trust the final patch yet.</p>
<p>In practice, this is one of the biggest ways I keep agents safe. They do not just write code. They have to explain how I can verify the code.</p>
<h2>Observability Is My Safety Net</h2>
<p>If I let an agent help with a deploy path, I want to see what happened after the change ships.</p>
<p>That means logs, metrics, and clear error handling. I want CloudWatch to tell me what changed, not force me to guess. I want deployment logs to show the exact step where a rollout stalled. I want alarms on the things that matter, not a flood of useless noise.</p>
<p>This is where a lot of AI workflow posts get too abstract. The real question is not &quot;can the agent write code?&quot; The real question is &quot;can I tell what it did when something goes wrong?&quot;</p>
<p>My answer is usually yes if I do three things well:</p>
<ul>
<li>log the important checkpoints</li>
<li>keep changes small enough to trace</li>
<li>use rollbacks that I can trust</li>
</ul>
<p>When the agent is part of the workflow, observability becomes even more important. I do not want a mysterious change. I want a breadcrumb trail.</p>
<p>If I cannot explain what the agent changed and why, I do not ship it.</p>
<p>That is the safety layer that makes the whole thing workable in production.</p>
<p><img src="https://images.pexels.com/photos/35380637/pexels-photo-35380637.jpeg?auto=compress&amp;cs=tinysrgb&amp;h=650&amp;w=940" alt="Cloud monitoring and observability dashboard" />
<sub>Photo by <a href="https://www.pexels.com/@efeburakbaydar">Efe Burak Baydar</a> on <a href="https://www.pexels.com/photo/outdoor-surveillance-camera-under-blue-sky-35380637/">Pexels</a></sub></p>
<h2>The Rollout Flow I Actually Use</h2>
<p>My safest workflow is simple.</p>
<p>First, I let the agent inspect the code and propose a patch. Then I review the patch myself. Then I run the tests. Then I deploy to a safe environment. Only after that do I let the change move closer to production.</p>
<p>If the task touches AWS infrastructure, I add another filter:</p>
<ul>
<li>check the diff for IAM or network changes</li>
<li>confirm the blast radius</li>
<li>review the rollback path</li>
<li>make sure the deploy can fail cleanly</li>
</ul>
<p>This is boring, and that is the point.</p>
<p>AI coding agents are most useful when they speed up the middle of the process, not when they replace the process. They help me get from idea to reviewable patch faster. They do not replace review, testing, or rollout discipline.</p>
<p>That is the real lesson. You do not make agents safe by hoping they behave. You make them safe by surrounding them with the same engineering habits that already keep the rest of your stack reliable.</p>
<p>Hope you enjoyed this one. If you want more practical AWS and AI engineering notes, follow me on X at <a href="https://x.com/harundotdev" target="_blank" rel="noopener noreferrer">https://x.com/harundotdev</a>. Grab every other link from my bio at <a href="https://harun.dev/bio" target="_blank" rel="noopener noreferrer">https://harun.dev/bio</a>.</p>
