---
title: "Add Database to Application hosted in Amazon Lightsail"
slug: "add-database-to-application-hosted-in-amazon-lightsail"
brief: "Use an Amazon Lightsail managed database instead of an on-instance one: create it, connect over an SSH tunnel and wire it to Laravel, Node.js or WordPress."
publishedAt: "2022-05-23T13:57:31.743Z"
readTimeInMinutes: 3
reactionCount: 0
responseCount: 0
replyCount: 0
sourceUrl: "https://web.archive.org/web/*/https://blog.harun.dev/add-database-to-application-hosted-in-amazon-lightsail"
coverImageUrl: "/blog-assets/add-database-to-application-hosted-in-amazon-lightsail/cover.jpg"
tags:
  - name: "AWS"
    slug: "aws"
  - name: "Databases"
    slug: "databases"
  - name: "Cloud"
    slug: "cloud"
  - name: "Laravel"
    slug: "laravel"
  - name: "WordPress"
    slug: "wordpress"
---
<p>Amazon Lightsail offers dedicated Databases. You can use it instead of an on-instance database. It's easy and managed, it's secure, and most importantly it's not tied to the instance. So, your database will be safe even if instance crashes.</p>
<p>In "<strong><a target="_blank" href="https://harun.dev/blog/deploy-wordpress-app-to-amazon-lightsail">Deploy WordPress App to Amazon Lightsail</a></strong>, the database is installed in the instance. This article covers dedicated databases.</p>
<blockquote>
<p>⚠️ Warning: Dedicated Lightsail Databases are going to cost $$$. It has a 3-month free tier at this time of writing. Check your plan before creating a database.</p>
</blockquote>
<p>Let's get started 🏃‍♂️</p>
<h2 id="heading-create-a-database-instance">Create a Database Instance</h2>
<ol>
<li><p>Go to your Amazon Lightsail home page. And then click on the <strong>Databases</strong> tab.</p>
</li>
<li><p>Now click on the <strong>Create database</strong> button
<img src="/blog-assets/add-database-to-application-hosted-in-amazon-lightsail/gEcI9vj3t.png" alt="Lightsail Databases tab with the Create database button" /></p>
</li>
<li><p>Now you're on the database creation page:
<img src="/blog-assets/add-database-to-application-hosted-in-amazon-lightsail/u04toFGII.jpg" alt="Create a database page with the region, MySQL 8.0.28, login credentials and master database name" /></p>
<ul>
<li>(A) Select AWS Region and Availablity Zone (AZ). for me Virginia and Zone A are perfect.</li>
<li>(B) Choose the Database engine and version. I selected MySQL 8.</li>
<li>(C) Click on <strong>Specify login credentials</strong>, and</li>
<li>(D) Click on <strong>Specify the master database name</strong>.</li>
</ul>
</li>
<li><p>Scroll down a little and configure this:
<img src="/blog-assets/add-database-to-application-hosted-in-amazon-lightsail/DRvaNLKt4.jpg" alt="Database user name, database name, $15 plan and the Create database button" /></p>
<ul>
<li>(A) Choose Database username</li>
<li>(B) Password. I'm okay with the generated password, but you can choose yours.</li>
<li>(C) The first/master database. You can create more later.</li>
<li>(D &amp; E) Choose your plan type and the actual plan. You can choose the free-tier option like me.</li>
<li>(F) Give it a name, and</li>
<li>(G) Hit the <strong>Create database</strong> button
Your database should be created within a few minutes. Please wait for it until it's <strong>Running</strong>.</li>
</ul>
</li>
</ol>
<h2 id="heading-database-credentials">Database Credentials</h2>
<p>You already know your database username and master database. For everything else, go to your database and click on the <strong>Connect</strong> tab. You should see your credentials like this:
<img src="/blog-assets/add-database-to-application-hosted-in-amazon-lightsail/o9bP5UDl4.jpg" alt="Database Connect tab with the user name, hidden password, endpoint and port 3306" /></p>
<ul>
<li>(A) DB Username</li>
<li>(B) DB Password</li>
<li>(C) DB Endpoint</li>
<li>(D) DB Port</li>
</ul>
<h2 id="heading-connect-to-the-database">Connect to the database</h2>
<h3 id="heading-instance-cli">Instance CLI</h3>
<p>You can <a target="_blank" href="https://harun.dev/blog/deploy-laravel-application-to-amazon-lightsail#heading-connect-to-the-instance-using-ssh">SSH into your instance</a>. </p>
<p>Install MySQL using the following command:</p>
<pre><code class="lang-bash">sudo apt install mysql-server -y
sudo systemctl start mysql.service
</code></pre>
<p>And then connect to MySQL:</p>
<pre><code class="lang-bash">mysql --host &lt;db_endpoint&gt; --user &lt;db_username&gt; --password
</code></pre>
<p>You'll be asked for your DB password. If successful, you'll see this screen:
<img src="/blog-assets/add-database-to-application-hosted-in-amazon-lightsail/gIFUYhIHz.png" alt="Terminal connected to the Lightsail database at the MySQL prompt" /></p>
<h3 id="heading-sql-client-app-over-ssh-ssh-tunneling">SQL Client App over SSH (SSH Tunneling)</h3>
<p>Most modern SQL Client applications (ex <a target="_blank" href="https://docs.tableplus.com/gui-tools/manage-connections#ssh-tunneling">TablePlus</a>, MySQL Workbench) have the option to connect Database via SSH. You can connect using that option. </p>
<h2 id="heading-add-database-to-your-application">Add Database to your application</h2>
<h3 id="heading-laravel-and-nodejs">Laravel and NodeJS</h3>
<p>You can update your application's <code>.env</code> file with Database credentials.</p>
<h3 id="heading-wordpress">WordPress</h3>
<p>Update your <code>wp-config.php</code> file with the database credentials.</p>
<h3 id="heading-any-other-app">Any other app</h3>
<p>Update your database credential in your application's configuration and/or environment file. Check your application's documentation for that. Or it's custom, you know where to put it.</p>
<h2 id="heading-conclusion">Conclusion</h2>
<p>Thanks for reading the article. Adding dedicated databases to Amazon Lightsail instance isn't that hard. You can follow me to get instant updates on my posts. You can also subscribe to <a target="_blank" href="https://harun.dev/blog">my newsletter</a>. </p>

<p>Find me on X at <a href="https://x.com/harundotdev" target="_blank" rel="noopener noreferrer">https://x.com/harundotdev</a>, and grab every other link from my bio at <a href="https://harun.dev/bio" target="_blank" rel="noopener noreferrer">https://harun.dev/bio</a>.</p>
