---
title: "Add Lightsail Load Balancer to Application hosted in Amazon Lightsail instance(s)"
seoTitle: "Add a Load Balancer to Amazon Lightsail Instances"
slug: "add-lightsail-load-balancer-to-application-hosted-in-amazon-lightsail-instances"
brief: "Create an Amazon Lightsail load balancer, attach instances, add a domain and enable HTTPS. It costs about $18 a month with no free tier."
publishedAt: "2022-05-28T11:02:53.352Z"
updatedAt: "2026-12-23"
readTimeInMinutes: 3
reactionCount: 0
responseCount: 0
replyCount: 0
sourceUrl: "https://web.archive.org/web/*/https://blog.harun.dev/add-lightsail-load-balancer-to-application-hosted-in-amazon-lightsail-instances"
coverImageUrl: "/blog-assets/add-lightsail-load-balancer-to-application-hosted-in-amazon-lightsail-instances/cover.jpg"
tags:
  - name: "AWS"
    slug: "aws"
  - name: "ec2"
    slug: "ec2"
  - name: "Cloud"
    slug: "cloud"
  - name: "Beginner Developers"
    slug: "beginners"
  - name: "Amazon Web Services"
    slug: "amazon-web-services"
---
<p>A Lightsail load balancer spreads web traffic across two or more Lightsail instances and stops sending it to one that fails its health check. It costs a flat $18 per month, and the HTTPS certificate is free. This guide creates one, attaches instances, points a domain at it and turns on HTTPS.</p>
<h2 id="heading-prerequisites">Prerequisites</h2>
<p>You need one or more Amazon Lightsail instances to attach to the load balancer, all in the same region. They can sit in different Availability Zones, and <a href="https://aws.amazon.com/lightsail/faq/" target="_blank" rel="noopener noreferrer">AWS recommends spreading them out</a>. You can create one by following <a target="_blank" href="https://harun.dev/blog/deploy-laravel-application-to-amazon-lightsail"><strong>Deploy Laravel Application to Amazon Lightsail</strong></a> or <a target="_blank" href="https://harun.dev/blog/deploy-wordpress-app-to-amazon-lightsail"><strong>Deploy WordPress App to Amazon Lightsail</strong></a></p>
<blockquote>
<p>⚠️ Warning: a Lightsail load balancer costs <strong>$18 per month</strong>. Read the whole article before you create one.</p>
</blockquote>
<h2 id="heading-provision-a-load-balanced">Create the load balancer</h2>
<ol>
<li><p>Go to the homepage of the Amazon Lightsail console. Click on the <strong>Networking</strong> tab and click on the <strong>Create load balancer</strong> button.
<img src="/blog-assets/add-lightsail-load-balancer-to-application-hosted-in-amazon-lightsail-instances/YhPj7TMSKh.png" alt="Lightsail Networking tab with the Create load balancer button" /></p>
</li>
<li><p>You should see the Create a load balancer screen, like this 👇
<img src="/blog-assets/add-lightsail-load-balancer-to-application-hosted-in-amazon-lightsail-instances/ZhwhaDAYk.jpg" alt="Create a load balancer page with the region, name and create button" /></p>
<ul>
<li>A. Change your region to where your instances are. My instances are in Virginia.</li>
<li>B. Give it a name, and</li>
<li>C. Hit the <strong>Create load balancer</strong> button from the bottom.</li>
</ul>
</li>
<li><p>The load balancer is created in a moment and you land on its page.</p>
</li>
</ol>
<h2 id="heading-attach-instances-to-the-load-balance">Attach instances to the load balancer</h2>
<ol>
<li><p>Go to the homepage again and then click the <strong>Networking</strong> tab. You should see your load balancers, including the one you just created. Click its name.
<img src="/blog-assets/add-lightsail-load-balancer-to-application-hosted-in-amazon-lightsail-instances/IrgiatFzx.png" alt="Networking tab listing the new LaravelAppLoadBalancer" /></p>
</li>
<li><p>Our load balancer doesn't have any attached instances yet, so let's attach one or more. Select your instance in the Target instances section.
<img src="/blog-assets/add-lightsail-load-balancer-to-application-hosted-in-amazon-lightsail-instances/tow7uBR8v.jpg" alt="Target instances dropdown with the Laravel-App instance selected" />
I just have one in this region. You should see all of the instances you have in the region where the load balancer is provisioned. </p>
</li>
<li><p>Confirm that you want to attach the instance.
<img src="/blog-assets/add-lightsail-load-balancer-to-application-hosted-in-amazon-lightsail-instances/-HlrPCaJl.jpg" alt="Attach link for the Laravel-App target instance" /></p>
</li>
<li><p>Repeat until all of your target instances are attached.</p>
</li>
<li><p>Open the load balancer URL (<strong>DNS name</strong>) and you should see your application.
<img src="/blog-assets/add-lightsail-load-balancer-to-application-hosted-in-amazon-lightsail-instances/h0TDAs9G8.png" alt="Load balancer page showing its DNS name" /></p>
</li>
</ol>
<blockquote>
<p>ℹ️ If you don't see the desired page, check your application and web server (Apache, Nginx, etc.) settings. The load balancer only sends traffic to instances that pass its health check, so make sure the health check path loads on the instance itself.</p>
</blockquote>
<h2 id="heading-add-domain-or-sub-domain">Add a domain or subdomain</h2>
<p>The load balancer gives you a DNS name, not a fixed IP address, so the record you need depends on where your DNS is:</p>
<ul>
<li><strong>Lightsail DNS zone:</strong> add an A record and choose the load balancer under "Resolves to". Use <code>@</code> for the root domain. <a target="_blank" rel="noopener noreferrer" href="https://docs.aws.amazon.com/lightsail/latest/userguide/add-alias-record-for-lightsail-load-balancer.html">AWS has the steps here</a>.</li>
<li><strong>Route 53:</strong> add an A record with <strong>Alias</strong> turned on, and paste the load balancer's DNS name as the target.</li>
<li><strong>Another DNS provider:</strong> add a CNAME record for your subdomain (such as <code>www</code>) that points to the DNS name. A normal A record only accepts an IP address, so it won't work here. For the root domain, your provider has to support ALIAS, ANAME or CNAME flattening.</li>
</ul>
<h2 id="heading-enable-https">Enable HTTPS</h2>
<ol>
<li>Go to the <strong>Inbound traffic</strong> tab of your load balancer.
<img src="/blog-assets/add-lightsail-load-balancer-to-application-hosted-in-amazon-lightsail-instances/badvd2GAs.jpg" alt="Inbound traffic tab with Create certificate, the certificate selector and the HTTP to HTTPS redirect toggle" /><ul>
<li>A. Create an SSL certificate for your domain by clicking the <strong>Create certificate +</strong> button. Lightsail gives you a CNAME record to add to your DNS, which proves you own the domain.</li>
<li>B. Once the certificate is validated, select it in the <strong>SSL/TLS certificate</strong> list.</li>
<li>C. Optionally, redirect HTTP to HTTPS. This is available once HTTPS is on.</li>
</ul>
</li>
</ol>
<p>The certificate is free with the load balancer, and Lightsail renews it for you.</p>
<h2>When a Lightsail load balancer isn't enough</h2>
<p>It uses round robin and scales by itself, which is fine for most sites. AWS suggests <a href="https://aws.amazon.com/lightsail/faq/" target="_blank" rel="noopener noreferrer">moving to EC2 with an Application Load Balancer</a> if you consistently handle more than 5 GB of data per hour or a very large number of connections. If you get there, you can <a href="https://harun.dev/blog/snapshot-restore-of-lightsail-instance-to-lightsail-ec2" target="_blank">export a Lightsail snapshot to EC2</a>.</p>
<h2 id="heading-conclusion">Conclusion</h2>
<p>Hope you enjoyed this short article. You can subscribe to my newsletter, and follow me on <a href="https://x.com/harundotdev" target="_blank" rel="noopener noreferrer">Twitter</a> and <a target="_blank" href="https://dev.to/harunrrayhan">Dev.to</a>. Grab every other link from my bio at <a href="https://harun.dev/bio" target="_blank" rel="noopener noreferrer">https://harun.dev/bio</a>.</p>
