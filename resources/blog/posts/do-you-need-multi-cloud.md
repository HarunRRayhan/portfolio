---
title: "Do You Need Multi-Cloud? Try a Second Region First"
slug: "do-you-need-multi-cloud"
brief: "Before you pay for a second cloud, try a second region and a tested restore. What two real outages show, what a private link between clouds costs now, and how to prove a failover works."
publishedAt: "2099-06-01T18:00:00.000Z"
draft: true
draftToken: "19c6367a042653465c311727fb795ddf"
readTimeInMinutes: 9
coverImageUrl: "/blog-assets/do-you-need-multi-cloud/cover.jpg"
reactionCount: 0
responseCount: 0
replyCount: 0
tags:
  - name: Multi-Cloud
    slug: multi-cloud
  - name: AWS
    slug: aws
  - name: Google Cloud
    slug: google-cloud
  - name: Azure
    slug: azure
  - name: Cloud
    slug: cloud
---

<p>At 11:48 PM Pacific on October 19, 2025, the DNS record for DynamoDB in us-east-1 went empty. New EC2 launches failed, load balancers dropped connections, and it took until 2:20 PM the next day for AWS to call it over. That's about fourteen and a half hours, by <a href="https://aws.amazon.com/message/101925/" target="_blank" rel="noopener noreferrer">AWS's own write-up</a>.</p>

<p>Outages like that are when somebody says "we should be on two clouds." Multi-cloud is one of the services I offer, and I'd still start from no. A second region, a restore you've tested, or a closer read of the contract will often solve the real problem.</p>

<p>There are good reasons to run two. One of them got a lot cheaper this year. Here's how I'd decide, with the real prices.</p>

<h2>The short answer</h2>

<table>
<thead>
<tr><th>What you're worried about</th><th>What usually fixes it</th><th>Second cloud?</th></tr>
</thead>
<tbody>
<tr><td>One server or one zone dies</td><td>Two Availability Zones</td><td>No</td></tr>
<tr><td>A whole region goes down</td><td>A second region on the same cloud</td><td>No</td></tr>
<tr><td>Someone deletes the account or the backups</td><td>Backups in a separate account, or a copy outside the provider</td><td>For the copy only</td></tr>
<tr><td>The whole provider fails, everywhere</td><td>A standby on another provider that you've actually failed over to</td><td>Yes</td></tr>
<tr><td>You want one service the other cloud does better</td><td>Use that service, keep the app where it is</td><td>Yes, for that service</td></tr>
<tr><td>A regulator or customer requires it</td><td>Whatever the text says, which is often an exit plan</td><td>Read it first</td></tr>
<tr><td>You don't want to be locked in</td><td>Postgres, containers, and data you can export</td><td>No</td></tr>
</tbody>
</table>

<h2>Two outages, two different answers</h2>

<p>It helps to look at what really broke, because the two big outages of 2025 point in opposite directions.</p>

<p><strong>AWS, October 2025.</strong> A race condition in DynamoDB's DNS automation left the regional endpoint with nothing behind it. It was a us-east-1 failure. AWS notes that customers with DynamoDB global tables could still reach their replica tables in other regions, with replication lag to and from us-east-1. A second region was the right tool. A second cloud would've worked too, at many times the effort.</p>

<p><strong>Google Cloud, June 2025.</strong> A policy change with blank fields was written to the database behind Google's API control plane, and it <a href="https://status.cloud.google.com/incidents/ow5i3PPK96RduMcb1SsW" target="_blank" rel="noopener noreferrer">replicated globally within seconds</a>. The service that checks every API request crashed in every region. Most regions were back in about two hours, and us-central1 took longer. A second Google region would've hit the same crash.</p>

<p>So "providers never fail globally" isn't true. It's just rare, and it was hours, not days. The question is what those hours cost you, against what a second cloud costs you every month.</p>

<figure><img src="/blog-assets/do-you-need-multi-cloud/diagram-blast-radius.jpg" alt="Three kinds of failure, side by side, and what covers each. A zone failure is covered by two Availability Zones. A region failure, like AWS us-east-1 in October 2025, is covered by a second region. A provider-wide failure, like Google Cloud in June 2025, is covered only by a second cloud. A bar underneath lists what can still take down both clouds: one DNS provider, one identity provider, one CI system, one Terraform state bucket." width="1600" height="844" loading="lazy" decoding="async"><figcaption>Each card to the right is a rarer failure. The bar at the bottom ignores all three.</figcaption></figure>

<h2>What the network costs now</h2>

<p>The old argument against two clouds was egress. Every gigabyte leaving AWS over the internet is billed: the first 100 GB a month are free, then <a href="https://aws.amazon.com/ec2/pricing/on-demand/#Data_Transfer" target="_blank" rel="noopener noreferrer">$0.09 per GB</a> for the first 10 TB and $0.085 for the next 40 TB in us-east-1. Copying to another AWS region is $0.02 per GB for most regions, and $0.01 from N. Virginia to Ohio. That gap is one more reason to try the second region first.</p>

<p>This year AWS changed the math. <a href="https://aws.amazon.com/interconnect/multicloud/pricing" target="_blank" rel="noopener noreferrer">AWS Interconnect - multicloud</a> is a managed private link to another provider with a flat hourly price and no per-GB charge. It went GA <a href="https://aws.amazon.com/about-aws/whats-new/2026/04/aws-announces-ga-AWS-interconnect-multicloud/" target="_blank" rel="noopener noreferrer">with Google Cloud in April</a>, then Oracle, and <a href="https://aws.amazon.com/about-aws/whats-new/2026/11/aws-announces-AWS-interconnect-multicloud-azure-ga/" target="_blank" rel="noopener noreferrer">Azure in November</a>.</p>

<p>You pay both providers, so add the two halves. This is a 1 Gbps link in N. Virginia, for a 730-hour month:</p>

<table>
<thead>
<tr><th>Link</th><th>AWS side</th><th>Other side</th><th>Total a month</th><th>Beats internet egress above</th></tr>
</thead>
<tbody>
<tr><td>AWS to Google Cloud</td><td>$1,000.10</td><td><a href="https://cloud.google.com/network-connectivity/docs/interconnect/pricing" target="_blank" rel="noopener noreferrer">$2,555.00</a></td><td>$3,555.10</td><td>about 41 TB</td></tr>
<tr><td>AWS to Azure (Local)</td><td>$1,000.10</td><td><a href="https://azure.microsoft.com/en-us/pricing/details/multicloud-interconnect/" target="_blank" rel="noopener noreferrer">$949.00</a></td><td>$1,949.10</td><td>about 22 TB</td></tr>
</tbody>
</table>

<p>The last column is my own arithmetic, for traffic leaving AWS only. If the other side sends a lot back, the link pays off sooner, because its internet egress costs money too. These are list prices from December 2026, so check the pages before you budget.</p>

<p>Below that, the plain internet with TLS is cheaper. At 1 TB a month you'd pay AWS about $83 for egress. Nobody needs a $3,555 link for that.</p>

<h3>The free tier is only half free</h3>

<p>AWS also has a <a href="https://aws.amazon.com/about-aws/whats-new/2026/05/aws-interconnect-multicloud-offers-free-500-mbps-tier" target="_blank" rel="noopener noreferrer">free 500 Mbps link</a>, one per provider per region. AWS says that's enough to move about 160 TB a month. But "free" is AWS's side only:</p>

<ul>
<li><strong>Azure</strong> has a matching free 500 Mbps tier, but it runs for up to 90 days, has no SLA, and can't be upgraded in place.</li>
<li><strong>Google's</strong> price list starts at 1 Gbps, at $3.50 an hour in N. Virginia. I didn't find a free tier on it.</li>
</ul>

<p>That makes it good for a trial. Don't build a production bill around it.</p>

<h2>When I'd say yes</h2>

<p><strong>One service is worth the trip.</strong> The app stays on AWS and the analytics team wants BigQuery. That's fine, and it's the easiest version, because nothing has to fail over. Move data in one direction, in batches, and keep user requests out of that path. If a page load has to cross clouds, you've tied your uptime to both of them.</p>

<p><strong>You bought a company.</strong> They run on Azure, you run on AWS. Moving nothing is a valid answer. Connect identity, connect the network if the two sides really talk, and leave the rest until there's a reason.</p>

<p><strong>A contract or regulator asks for it.</strong> Read the exact words. "Exit plan," "data portability," and "active-active on two providers" are three very different bills. A tested backup in another cloud often answers the first two.</p>

<p><strong>A few hours of provider-wide downtime is something you can't accept.</strong> Payments, emergency services, some healthcare. Then a second cloud is the honest answer, and you should budget for people as well as servers.</p>

<h2>What still fails together</h2>

<p>A second logo isn't a backup. These shared parts can take both sides down, and they're usually the things nobody drew on the diagram:</p>

<ul>
<li>One DNS provider for both clouds</li>
<li>One identity provider. In the October outage, AWS says IAM users had trouble signing in to the console, and customers with Identity Center in us-east-1 couldn't sign in with it at all</li>
<li>One CI system that does every deploy, including the failover</li>
<li>One Terraform state bucket, sitting in the cloud that's down</li>
<li>One container registry or secrets store the standby reads at startup</li>
</ul>

<p>You can find most of them in ten minutes. Swap in your own domain and folders:</p>

<pre><code class="language-bash"># Who answers DNS for both sides?
dig +short NS example.com

# Where does the state for BOTH clouds live?
grep -rA4 &#x27;backend &quot;&#x27; infra/

# Which hosts does the standby call on startup?
grep -rhoE &#x27;https://[a-zA-Z0-9.-]+&#x27; standby/ | sort -u</code></pre>

<p>If the standby's list includes a hostname from the primary cloud, it isn't a standby yet.</p>

<h2>Connect them without copying keys</h2>

<p>The fastest way to make two clouds less safe than one is to paste a long-lived key from one into the other's secret store. You don't need to. Google Cloud can <a href="https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-other-clouds" target="_blank" rel="noopener noreferrer">accept AWS credentials directly</a> through Workload Identity Federation: the workload proves which AWS role it is, and gets a short-lived Google token back.</p>

<p>This lets one AWS role, <code>hrr-exporter</code>, write objects to one bucket and nothing else:</p>

<pre><code class="language-hcl">variable &quot;hrr_aws_account_id&quot; {
  type = string
}

resource &quot;google_iam_workload_identity_pool&quot; &quot;hrr_aws&quot; {
  workload_identity_pool_id = &quot;hrr-aws&quot;
}

resource &quot;google_iam_workload_identity_pool_provider&quot; &quot;hrr_aws&quot; {
  workload_identity_pool_id          = google_iam_workload_identity_pool.hrr_aws.workload_identity_pool_id
  workload_identity_pool_provider_id = &quot;hrr-aws-provider&quot;

  # Only this role in this account may trade its AWS credentials for a Google token.
  attribute_condition = &quot;assertion.arn.startsWith(&#x27;arn:aws:sts::${var.hrr_aws_account_id}:assumed-role/hrr-exporter/&#x27;)&quot;

  attribute_mapping = {
    &quot;google.subject&quot;     = &quot;assertion.arn&quot;
    &quot;attribute.aws_role&quot; = &quot;assertion.arn.extract(&#x27;assumed-role/{role_name}/&#x27;)&quot;
  }

  aws {
    account_id = var.hrr_aws_account_id
  }
}

resource &quot;google_storage_bucket_iam_member&quot; &quot;hrr_exporter&quot; {
  bucket = &quot;hrr-dr-exports&quot;
  role   = &quot;roles/storage.objectCreator&quot;
  member = &quot;principalSet://iam.googleapis.com/${google_iam_workload_identity_pool.hrr_aws.name}/attribute.aws_role/hrr-exporter&quot;
}</code></pre>

<p>The <code>attribute_condition</code> is the line to get right. Without it, any identity in that AWS account can get a token from the pool. It still couldn't write to the bucket, because the last block only grants one role, but don't lean on a single check.</p>

<p>For services that take OIDC tokens instead, AWS can now <a href="https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_outbound.html" target="_blank" rel="noopener noreferrer">issue its own signed JWTs</a> with <code>GetWebIdentityToken</code>.</p>

<h2>Prove the failover, or delete it</h2>

<p>A standby that has never taken traffic is a guess with a monthly bill. Run this drill before you count on it, and again every quarter:</p>

<ol>
<li>Write down the two numbers you promised: how long you can be down, and how much data you can lose.</li>
<li>Record a marker row in the primary database, with a timestamp.</li>
<li>Block the primary for real. Don't just stop calling it, or you'll miss the hidden dependencies.</li>
<li>Bring up the standby using only the runbook and only logins that don't depend on the primary cloud.</li>
<li>Send it real traffic, even 1%.</li>
<li>Find the newest marker row on the standby. The gap is your real data loss.</li>
<li>Fail back. People forget this half, and it's often the harder one.</li>
</ol>

<p>If step 4 needs someone's memory, fix the runbook. If nobody will give you a day a quarter to run it, that tells you how much the business wants the second cloud. Shut it down and spend the money on a second region.</p>

<h2>What I'd do first</h2>

<ol>
<li>Run across two Availability Zones, and check that the NAT gateway and database do too.</li>
<li>Restore a backup into an empty account and time it.</li>
<li>Copy backups somewhere the main account can't delete.</li>
<li>Add a second region for the parts that can't wait.</li>
<li>Only then price a second cloud, for the one failure that's left.</li>
</ol>

<p>Many teams can stop at step three or four. If you've got a contract, a merger, or an old failover setup that nobody has tested, that's what my <a href="/services/multi-cloud-architecture">multi-cloud architecture</a> work is for, and I'll tell you if the answer is to turn it off.</p>

<p>Hope you enjoyed this one. If you're running two clouds and it's paying off, I'd like to hear why. Find me on X at <a href="https://x.com/harundotdev" target="_blank" rel="noopener noreferrer">https://x.com/harundotdev</a>, and grab every other link from my bio at <a href="https://harun.dev/bio" target="_blank" rel="noopener noreferrer">https://harun.dev/bio</a>.</p>
