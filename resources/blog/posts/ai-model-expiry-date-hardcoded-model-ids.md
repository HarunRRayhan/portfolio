---
title: "Your AI Model Has an Expiry Date. Find Every Hardcoded Model ID"
seoTitle: "AI Model Deprecation: Find Every Hardcoded Model ID"
slug: "ai-model-expiry-date-hardcoded-model-ids"
brief: "GPT-4o leaves the OpenAI API on January 14 and Claude Opus 4.1 leaves Bedrock on January 8. How to find every model name you use, let CI watch the dates, and swap without surprises."
publishedAt: "2099-06-01T18:00:00.000Z"
draft: true
draftToken: "5881cf3ba4ea1b1c58c0a80ce3781f82"
readTimeInMinutes: 8
coverImageUrl: "/blog-assets/ai-model-expiry-date-hardcoded-model-ids/cover-v2.jpg"
reactionCount: 0
responseCount: 0
replyCount: 0
tags:
  - name: AI
    slug: ai
  - name: LLM
    slug: llm
  - name: Bedrock
    slug: bedrock
  - name: OpenAI
    slug: openai
  - name: DevOps
    slug: devops
---

<p>On January 14, 2027, OpenAI turns off <code>gpt-4o</code>, <code>gpt-4o-mini</code> and <code>gpt-4.1</code> in its API. Six days before that, Claude Opus 4.1 leaves Amazon Bedrock. If one of those names is sitting in your code, the calls that use it will start failing, and nobody will have deployed anything.</p>

<p>I searched this blog for model names to see how bad it gets. Two of my own posts, from April and June, had sample code that used Claude 3 Haiku on Bedrock. That model reached its end date in us-east-1 on September 10. The code was fine. The name in it stopped working, and I've since updated both.</p>

<p>That's the odd thing about AI models as a dependency. An old library keeps running until you upgrade it. An old model runs on somebody else's servers, and it stops on a date they pick. Here's how to find every one you use, and how to make the next swap a small job.</p>

<h2>What ends in January</h2>

<table>
<thead>
<tr><th>Date</th><th>What ends</th><th>Where</th></tr>
</thead>
<tbody>
<tr><td>Jan 6</td><td><code>tts-1</code>, <code>tts-1-hd</code>, <code>gpt-4o-mini-tts</code></td><td>OpenAI API</td></tr>
<tr><td>Jan 8</td><td>Claude Opus 4.1</td><td>Amazon Bedrock</td></tr>
<tr><td>Jan 14</td><td><code>gpt-4o</code>, <code>gpt-4o-mini</code>, <code>gpt-4.1</code>, <code>gpt-4.1-mini</code></td><td>OpenAI API</td></tr>
<tr><td>Jan 20</td><td>Older <code>gpt-realtime</code> and <code>gpt-audio</code> models</td><td>OpenAI API</td></tr>
<tr><td>Jan 22</td><td>Claude Opus 4.5</td><td>Claude API</td></tr>
</tbody>
</table>

<p>I checked these on December 29 against the <a href="https://developers.openai.com/api/docs/deprecations" target="_blank" rel="noopener noreferrer">OpenAI</a>, <a href="https://platform.claude.com/docs/en/about-claude/model-deprecations" target="_blank" rel="noopener noreferrer">Anthropic</a> and <a href="https://docs.aws.amazon.com/bedrock/latest/userguide/model-lifecycle-legacy.html" target="_blank" rel="noopener noreferrer">Amazon Bedrock</a> pages. Providers do move dates, so look again before you plan around one. Fine-tuned OpenAI models go down with the base model they were built on.</p>

<h2>The same model has more than one end date</h2>

<p>This is the part that catches people. The date depends on who runs the model for you, not only on who made it.</p>

<figure><img src="/blog-assets/ai-model-expiry-date-hardcoded-model-ids/diagram-same-model-two-dates.jpg" alt="Three Claude models, each with two end dates. Opus 4.1 ended on the Claude API on August 5, 2026 and ends on Amazon Bedrock on January 8, 2027. Sonnet 4.5 ended on the Claude API on November 30, 2026 and ends on Bedrock on April 8, 2027. Opus 4.5 ends on the Claude API on January 22, 2027 and on Bedrock on May 23, 2027." width="1600" height="844" loading="lazy" decoding="async"><figcaption>Dates from Anthropic and AWS on December 29, 2026. The Bedrock dates are for commercial regions. GovCloud can differ.</figcaption></figure>

<p>So a blog post saying "Opus 4.1 is gone" can be right for one of your services and wrong for another. Always check the page for the platform you call.</p>

<h2>Three rules in the small print</h2>

<p><strong>A quiet job can lose access early.</strong> On Bedrock, once a model is marked Legacy, AWS says existing customers <a href="https://docs.aws.amazon.com/bedrock/latest/userguide/model-lifecycle-legacy.html" target="_blank" rel="noopener noreferrer">may lose access after 15 days of inactivity</a>. Think about a report that runs once a month. It can break well before the end date on the page.</p>

<p><strong>The price can go up first.</strong> For models launched before September 7, 2026, Bedrock has a last stretch called public extended access, when AWS tells you to expect higher pricing set by the model provider. Claude Sonnet 4.5 enters it on January 8.</p>

<p><strong>Notice can be short.</strong> Bedrock models launched since September 7 get <a href="https://docs.aws.amazon.com/bedrock/latest/userguide/model-lifecycle.html" target="_blank" rel="noopener noreferrer">either 6 months or 45 days</a>, and the model's card says which. Most get the 6. Anthropic promises at least 60 days for public models on its own API. OpenAI gives 6 months for generally available models, 3 for specialized ones, and says a preview model may get as little as 2 weeks.</p>

<h2>Find every model you use</h2>

<p>Start with the code. This looks through every tracked file, including Terraform, tests and docs:</p>

<pre><code class="language-bash">git grep -nE &#x27;gpt-[0-9]|claude-(opus|sonnet|haiku|[0-9])|gemini-[0-9]|tts-1|whisper-1|text-embedding-&#x27;</code></pre>

<p>Add the names of any other models you use. Then check the places that search can't see:</p>

<ul>
<li>Environment variables and secrets on the server, not only in the repo</li>
<li>A settings table in your database, where an admin once picked a model from a dropdown</li>
<li>No-code tools like Zapier or n8n, where the model is a field in a form</li>
<li>IAM policies that allow one exact model</li>
<li>Test graders. If a model scores your other model's answers, it has an end date too</li>
</ul>

<p>Then compare your list with what you're billed for. OpenAI and Anthropic both break usage down by model in their dashboards, and that catches the script someone runs from a laptop.</p>

<h3>On AWS, let CloudWatch tell you</h3>

<p>Bedrock publishes a metric called <a href="https://docs.aws.amazon.com/bedrock/latest/userguide/monitoring-runtime-metrics.html" target="_blank" rel="noopener noreferrer"><code>LegacyModelInvocations</code></a>. It counts calls to models that already have an end date. If it's above zero, something needs moving. This alarm fires on the first one:</p>

<pre><code class="language-hcl">resource &quot;aws_cloudwatch_metric_alarm&quot; &quot;hrr_legacy_model&quot; {
  alarm_name          = &quot;bedrock-legacy-model-in-use&quot;
  namespace           = &quot;AWS/Bedrock&quot;
  metric_name         = &quot;LegacyModelInvocations&quot;
  statistic           = &quot;Sum&quot;
  period              = 3600
  evaluation_periods  = 1
  comparison_operator = &quot;GreaterThanThreshold&quot;
  threshold           = 0
  treat_missing_data  = &quot;notBreaching&quot;
  alarm_actions       = [aws_sns_topic.hrr_alerts.arn]
}</code></pre>

<p>You need one in each region you call Bedrock from. It covers the <code>bedrock-runtime</code> endpoint. The newer <code>bedrock-mantle</code> endpoint has its own metrics.</p>

<h2>Put the names in one file</h2>

<p>The fix for next time is boring. Keep every model name in one place, and name each entry after the job it does:</p>

<pre><code class="language-json">{
  &quot;summarize-ticket&quot;: { &quot;provider&quot;: &quot;openai&quot;, &quot;id&quot;: &quot;gpt-4o-mini&quot; },
  &quot;review-contract&quot;: { &quot;provider&quot;: &quot;anthropic&quot;, &quot;id&quot;: &quot;claude-opus-4-5-20251101&quot; },
  &quot;monthly-report&quot;: { &quot;provider&quot;: &quot;bedrock&quot;, &quot;id&quot;: &quot;us.anthropic.claude-opus-4-1-20250805-v1:0&quot; },
  &quot;chat&quot;: { &quot;provider&quot;: &quot;anthropic&quot;, &quot;id&quot;: &quot;claude-opus-5-6&quot; }
}</code></pre>

<p>Your code asks for <code>summarize-ticket</code>. It never says <code>gpt-4o-mini</code>. When a model ends, you change one line, and the diff shows exactly which job is affected.</p>

<p>Don't point everything at one shared "default model". A cheap model that sorts tickets and a strong one that reads contracts should be swapped, and tested, on their own.</p>

<h2>Let CI watch the dates</h2>

<p>All three platforms now return the end date from their API, so you don't have to remember to read a web page. This script reads <code>models.json</code> and fails if anything ends within 90 days:</p>

<pre><code class="language-python">import json, os, re, sys, urllib.request
from datetime import date, timedelta

WARN_DAYS = 90
TODAY = date.today()


def get(url, headers):
    with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=20) as r:
        return json.load(r)


def hrr_openai(model_id):
    m = get(f&quot;https://api.openai.com/v1/models/{model_id}&quot;,
            {&quot;Authorization&quot;: f&quot;Bearer {os.environ[&#x27;OPENAI_API_KEY&#x27;]}&quot;})
    return m.get(&quot;shutdown_date&quot;)


def hrr_anthropic(model_id):
    m = get(f&quot;https://api.anthropic.com/v1/models/{model_id}&quot;,
            {&quot;Authorization&quot;: f&quot;Bearer {os.environ[&#x27;ANTHROPIC_API_KEY&#x27;]}&quot;,
             &quot;anthropic-version&quot;: &quot;2026-10-21&quot;})
    # Deprecated with no date yet still needs a person to look at it.
    return None if m[&quot;lifecycle&quot;] == &quot;active&quot; else m[&quot;retires_at&quot;] or TODAY


def hrr_bedrock(model_id):
    import boto3
    base = re.sub(r&quot;^(global|us-gov|us|eu|apac|jp|au)\.&quot;, &quot;&quot;, model_id)  # profile ID -&gt; model ID
    m = boto3.client(&quot;bedrock&quot;).get_foundation_model(modelIdentifier=base)
    life = m[&quot;modelDetails&quot;][&quot;modelLifecycle&quot;]
    return None if life[&quot;status&quot;] == &quot;ACTIVE&quot; else life.get(&quot;endOfLifeTime&quot;) or TODAY


LOOKUP = {&quot;openai&quot;: hrr_openai, &quot;anthropic&quot;: hrr_anthropic, &quot;bedrock&quot;: hrr_bedrock}
failed = False

for job, m in json.load(open(&quot;models.json&quot;)).items():
    try:
        ends = LOOKUP[m[&quot;provider&quot;]](m[&quot;id&quot;])
    except Exception as e:  # a retired model can be an error here, so never skip it quietly
        print(f&quot;FAIL {job}: {m[&#x27;id&#x27;]}: {e}&quot;)
        failed = True
        continue
    if not ends:
        print(f&quot;ok   {job}: {m[&#x27;id&#x27;]}: no end date announced&quot;)
        continue
    day = date.fromisoformat(str(ends)[:10])
    late = day &lt;= TODAY + timedelta(days=WARN_DAYS)
    failed |= late
    print(f&quot;{&#x27;FAIL&#x27; if late else &#x27;ok  &#x27;} {job}: {m[&#x27;id&#x27;]}: ends {day}&quot;)

sys.exit(failed)</code></pre>

<p>With the dates published today, that file gives you:</p>

<pre><code class="language-text">FAIL summarize-ticket: gpt-4o-mini: ends 2027-01-14
FAIL review-contract: claude-opus-4-5-20251101: ends 2027-01-22
FAIL monthly-report: us.anthropic.claude-opus-4-1-20250805-v1:0: ends 2027-01-08
ok   chat: claude-opus-5-6: no end date announced</code></pre>

<p>I tested it against sample responses built from each provider's API docs, not with live keys, so run it once by hand first. It needs <code>boto3</code>, a default AWS region, and the <code>bedrock:GetFoundationModel</code> permission for the Bedrock part.</p>

<p>Run it on a weekly schedule, not only when someone pushes. The project that breaks is usually the one nobody has touched since spring.</p>

<h2>Changing the name is not the whole job</h2>

<p>A newer model can reject a request the old one accepted. Going from Claude Opus 4.1 to Opus 5.6, <a href="https://platform.claude.com/docs/en/models/opus-5-6/migration-guide" target="_blank" rel="noopener noreferrer">Anthropic's migration guide</a> says these can return a 400 error:</p>

<ul>
<li>Setting <code>temperature</code>, <code>top_p</code> or <code>top_k</code></li>
<li>Turning thinking off, or giving it a fixed token budget</li>
<li>Forcing the model to call a tool</li>
<li>Starting the model's answer for it, known as prefill</li>
</ul>

<p>The same guide says the price per token is lower but the same text can take more tokens. So compare the cost of a finished task, not the price list.</p>

<p>On AWS there's one more trap. If your IAM policy names the old model, the new one fails with an access error, even though your code is right. And when you call a model through an inference profile, the policy needs <a href="https://docs.aws.amazon.com/bedrock/latest/userguide/inference-profiles-prereq.html" target="_blank" rel="noopener noreferrer">the profile and the model in every region it can route to</a>. Naming exact models is still right, and <a href="/blog/lock-down-bedrock-iam-lambda-data-leak">I've written about why</a>. Just change the policy and the model in the same pull request.</p>

<p>Embedding models are the hard case. Vectors from two different models can't be compared, so a new one means embedding every document again. Give that weeks, not an afternoon.</p>

<h2>Do this before the old model goes</h2>

<p>You can only compare old and new while both of them answer. After the shutdown, whatever you saved is all you have. So this week:</p>

<ol>
<li>Save 30 real requests for each job, with the old model's answers, time and token counts. Take out personal data first.</li>
<li>Run the same 30 on the new model.</li>
<li>Read them side by side. Look for a changed format, a longer answer, and a refusal where there used to be an answer.</li>
<li>Send a small share of real traffic to the new model and watch errors and cost.</li>
<li>Switch the rest, and keep the old name in Git so you can go back while it still works.</li>
</ol>

<p>I wouldn't add an automatic "if it fails, try another model" for this. It hides the problem, and you end up in production on a model nobody tested. Let CI shout early instead.</p>

<h2>If you only have ten minutes</h2>

<p>Run the search. Look up each name on its provider's page. If you find <code>gpt-4o</code> or Opus 4.1, that's this week's job. Then put a date in your calendar for everything else.</p>

<p>Hope you enjoyed this one. If the search turned up a model you'd forgotten about, I'd like to hear where it was hiding. Find me on X at <a href="https://x.com/harundotdev" target="_blank" rel="noopener noreferrer">https://x.com/harundotdev</a>, and grab every other link from my bio at <a href="https://harun.dev/bio" target="_blank" rel="noopener noreferrer">https://harun.dev/bio</a>.</p>
