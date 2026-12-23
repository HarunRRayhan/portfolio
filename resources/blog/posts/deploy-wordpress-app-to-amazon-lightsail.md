---
title: "Deploy WordPress App to Amazon Lightsail"
slug: "deploy-wordpress-app-to-amazon-lightsail"
brief: "Deploy WordPress on Amazon Lightsail with fixed monthly pricing: create the instance, get admin credentials, add a domain or import an existing site."
publishedAt: "2022-04-27T15:00:52.149Z"
readTimeInMinutes: 5
reactionCount: 0
responseCount: 0
replyCount: 0
sourceUrl: "https://web.archive.org/web/*/https://blog.harun.dev/deploy-wordpress-app-to-amazon-lightsail"
coverImageUrl: "/blog-assets/deploy-wordpress-app-to-amazon-lightsail/cover.jpg"
tags:
  - name: "AWS"
    slug: "aws"
  - name: "Amazon Web Services"
    slug: "amazon-web-services"
  - name: "WordPress"
    slug: "wordpress"
  - name: "development"
    slug: "development"
  - name: "Cloud"
    slug: "cloud"
---
<h2 id="heading-introduction">Introduction</h2>
<p>AWS Lightsail can be the easiest entry to the AWS Cloud. It has fixed monthly pricing unlike most other services, so you don't have to worry about a huge monthly bill. </p>
<p>Lightsail is really great for small to medium apps. It has out-of-the-box support for <strong>WordPress</strong>, Magento, Joomla, Prestashop, Drupal, Ghost, and Django apps. </p>
<p>It provides pre-configured stacks like LAMP, NGINX, MEAN, and Node.js. You can also launch pre-configured Plesk, WHM &amp; cPanel in just a few clicks. </p>
<p>But that's not all. You can launch any Linux-based and Windows OS instance. My personal favorites are <strong>Ubuntu</strong> and <strong>Amazon Linux 2</strong>.</p>
<h2 id="heading-prerequisites">Prerequisites</h2>
<p>Need a valid AWS account to deploy the WP app. If you don't have one, just create one from <a target="_blank" href="https://portal.aws.amazon.com/billing/signup">here</a>. Before starting to deploy your app read about <a target="_blank" href="https://aws.amazon.com/lightsail/pricing/">Amazon Lightsail Pricing and Free-Tier</a>. Don't worry, I'll try to keep everything within the free tier. At this time of writing, you can run a Lightsail instance for free for 3 months.</p>
<h2 id="heading-install-wordpress-app">Install WordPress App</h2>
<p>Login to your AWS account if not already. Go to <a target="_blank" href="https://lightsail.aws.amazon.com">Lightsail homepage</a>. You should see a page like this:</p>
<p><img src="/blog-assets/deploy-wordpress-app-to-amazon-lightsail/7TgXRwaI1.png" alt="Lightsail home page with no instances yet" /></p>
<p>Are you seeing this? Let's go 🏃‍♂️</p>
<h3 id="heading-create-instance">Create Instance</h3>
<ol>
<li><p>Now click on the big <strong>Create Instance</strong> button. If you don't see one, follow this:
<img src="/blog-assets/deploy-wordpress-app-to-amazon-lightsail/t7Kzr_AGl.png" alt="Lightsail Instances tab with an arrow pointing at Create instance" /></p>
</li>
<li><p>Let's choose <strong>Instance location</strong>, <strong>platform</strong>, and <strong>blueprint</strong>:
<img src="/blog-assets/deploy-wordpress-app-to-amazon-lightsail/SsoaPiAKt.jpg" alt="Instance location, Linux platform, Apps + OS and the WordPress blueprint selected" />
A. Click the link to change location and availability zone (AZ) if not what you want. I recommend selecting a location closer to your customers.
B. Choose the <strong>Linux/Unix</strong> platform.
C. Select the <strong>Apps + OS</strong> from the blueprint.
D. Now choose <strong>WordPress</strong> from the app list. <em>Not the multisite one</em>.</p>
</li>
<li><p>Now scroll down to <strong>Choose your instance plan</strong> section. I chose a free-tier plan and only one instance. Here is my setup:
<img src="/blog-assets/deploy-wordpress-app-to-amazon-lightsail/8eZaPa-e5.jpg" alt="$5 instance plan selected and the instance named My-WordPress-App" /></p>
</li>
<li><p>Finally scroll to the bottom of the page and click the <strong>Create instance</strong> button. Wait for the status to become <strong><em>Running</em></strong>. Congratulations, your instance has launched 🚀</p>
</li>
</ol>
<h3 id="heading-assign-a-static-ip-optional">Assign a Static IP (optional)</h3>
<p>AWS Lightsail Instance comes with public (and private) IP. Which changes every time Stop and Start the instance.  My Public IP was this when I launched the instance:
<img src="/blog-assets/deploy-wordpress-app-to-amazon-lightsail/xngXQF1qF.png" alt="Instance public IP address before the restart" /></p>
<p>After Stop and Start the instance, it got a new Public IP address:
<img src="/blog-assets/deploy-wordpress-app-to-amazon-lightsail/qlxGqkjSB.png" alt="Different public IP address after the restart" /></p>
<p>We need to fix that. So, let's create and assign a <strong>Static IP</strong>:</p>
<ol>
<li>Click on your application instance name to see the details of your instance. </li>
<li>Click on <strong>+ Create static IP</strong> from here:
<img src="/blog-assets/deploy-wordpress-app-to-amazon-lightsail/qL0v8VIuH.jpg" alt="Lightsail Networking tab with the Create static IP button" /></li>
<li>Add a meaningful name and click Create:
<img src="/blog-assets/deploy-wordpress-app-to-amazon-lightsail/wMDiRyzMD.png" alt="Static IP form with the instance and the static IP name" /><blockquote>
<p>⚠️ Warning: You're allowed to assign 5 static IPs for free. You'll be charged for static IP that is not attached to a running instance. </p>
</blockquote>
</li>
</ol>
<h3 id="heading-connect-to-the-instance-using-ssh">Connect to the instance using SSH</h3>
<p>You can connect to an instance in two ways: </p>
<h4 id="heading-using-browser">Using browser</h4>
<p>That's the easiest. Go to the <strong>Connect</strong> tab and click <strong>Connect using SSH</strong>:
<img src="/blog-assets/deploy-wordpress-app-to-amazon-lightsail/ofhpf4_1M.png" alt="Connect using SSH button on the instance page" /></p>
<h4 id="heading-using-ssh-client">Using SSH Client</h4>
<ol>
<li>Download the SSH key from here:
<img src="/blog-assets/deploy-wordpress-app-to-amazon-lightsail/OKPX9IZfO.png" alt="Download default key link on the instance page" /></li>
<li>If you're using PuTTY you can <a target="_blank" href="https://lightsail.aws.amazon.com/ls/docs/en_us/articles/lightsail-how-to-set-up-putty-to-connect-using-ssh">follow this tutorial</a>. </li>
<li>If you're using a terminal in macOS or Linux, run this command on where you downloaded the SSH key. </li>
</ol>
<pre><code class="lang-bash"><span class="hljs-comment"># Run for the first time to fix the permission</span>
chmod 400 &lt;path/to/your-lightsail-ssh-key&gt;.pem

<span class="hljs-comment"># Connect to your Lightsail instance</span>
<span class="hljs-comment"># Username and Public IP can be found in "Connect" tab</span>
ssh -i <span class="hljs-string">"&lt;path/to/your-lightsail-key&gt;.pem"</span> &lt;username&gt;@&lt;public_ip&gt;
</code></pre>
<h3 id="heading-get-admin-username-and-password">Get Admin Username and Password</h3>
<ol>
<li>You can get the username from the <strong>Connect</strong> tab. The username is <strong>user</strong> for this stack.</li>
<li>To get the password, log in to SSH and run this command<pre><code class="lang-bash">cat bitnami_application_password
</code></pre>
<img src="/blog-assets/deploy-wordpress-app-to-amazon-lightsail/Ehgt_JWU7.png" alt="Terminal running cat bitnami_application_password, with the password hidden" /></li>
<li>Now open a browser tab and go to <code>http://&lt;public_ip&gt;/wp-admin</code>. Enter username and password above. You should see the WP Admin dashboard like me.</li>
</ol>
<h2 id="heading-add-a-domain">Add a Domain</h2>
<ol>
<li>Go to the <strong>Home</strong> page. Click on the <strong>Networking</strong> tab and then hit <strong>Create DNS zone</strong> button
<img src="/blog-assets/deploy-wordpress-app-to-amazon-lightsail/POkz7myRi.jpg" alt="Lightsail Networking tab with the Create DNS zone button" /></li>
<li>Add your domain name. Scroll to the bottom and click the <strong>Create DNS zone</strong> button
<img src="/blog-assets/deploy-wordpress-app-to-amazon-lightsail/fz1N3wW4u.jpg" alt="Create a DNS zone form" /></li>
<li>Add these name server records in your domain control panel (ex. Namecheap, GoDaddy). You might have different records than mine
<img src="/blog-assets/deploy-wordpress-app-to-amazon-lightsail/Y_EVt8m18.png" alt="DNS zone page listing its four name servers" /></li>
<li>Now to the good part. Click <strong>+ Add Record</strong> button. Add your instance and click on tick icon to save.
<img src="/blog-assets/deploy-wordpress-app-to-amazon-lightsail/pp15TFvIg.jpg" alt="A record that resolves to the My-WordPress-App instance" /><blockquote>
<p>⚠️ It may take few minutes to days to propagate DNS records. </p>
</blockquote>
</li>
<li>Now update the domain name in <code>siteurl</code> and <code>home</code> rows of <code>wp_options</code> table.</li>
</ol>
<h2 id="heading-import-existing-app">Import Existing App</h2>
<h3 id="heading-import-database">Import Database</h3>
<p>You may have an existing database. You can import your database to the Lightsail instance. You can use a Database client app like TablePlus, MySQL Workbench, or even just the terminal. </p>
<p>Your database credentials exist in <code>wp-config.php</code> file. Connect to your instance via SSH and run this command: </p>
<pre><code class="lang-bash">cat stack/wordpress/wp-config.php
</code></pre>
<p>Use DB credentials to connect to DB, and replace <code>localhost</code> with the instance's public IP. Connect to your DB via SSH (recommended) or add the <code>3306</code> port here:
<img src="/blog-assets/deploy-wordpress-app-to-amazon-lightsail/vdJ8wmLh2.jpg" alt="IPv4 firewall rule for MySQL on TCP port 3306" /></p>
<blockquote>
<p>ℹ️ Don't forget to change the domain name in <code>siteurl</code> and <code>home</code> rows of <code>wp_options</code> table.</p>
</blockquote>
<h3 id="heading-import-existing-files">Import existing files</h3>
<p>Application folder located in <code>stack/wordpress</code>. You can upload files in two ways: </p>
<ol>
<li>SFTP Client: You can use SFTP clients like FileZilla or Transmit to upload files. Use the same SSH credential to upload files. </li>
<li>Git: Connect to your instance via SSH. Install git by using this command:<pre><code class="lang-bash">sudo apt-get install git
</code></pre>
Now pull your files from git using the git clone/pull command. </li>
</ol>
<h2 id="heading-conclusion">Conclusion</h2>
<p>This is just the first step toward deploying your WordPress app to Amazon Lightsail instance. There are lot more you can do. You're welcome to ask your questions, give me feedback, or any improvement request. </p>

<p>Hope you enjoyed this one. Find me on X at <a href="https://x.com/harundotdev" target="_blank" rel="noopener noreferrer">https://x.com/harundotdev</a>, and grab every other link from my bio at <a href="https://harun.dev/bio" target="_blank" rel="noopener noreferrer">https://harun.dev/bio</a>.</p>
