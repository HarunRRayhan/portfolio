---
title: "Top 8 Load Balancer Algorithms You Should Know About"
slug: "eight-load-balancer-algorithms"
brief: "Eight ways a load balancer picks the next server, with an animation for each, the nginx, HAProxy and AWS settings, and a short guide to choosing one."
publishedAt: "2099-06-01T18:00:00.000Z"
draft: true
draftToken: "0244a19b63b72390aea9abe4216731d1"
readTimeInMinutes: 9
coverImageUrl: "/blog-assets/eight-load-balancer-algorithms/cover-v2.jpg"
reactionCount: 0
responseCount: 0
replyCount: 0
tags:
  - name: Devops
    slug: devops
  - name: AWS
    slug: aws
---

<p>A health check was green on all three boxes. CPU on the first one was pinned. The office NAT had hashed onto that one server, and every laptop in the building followed it there.</p>

<p>The algorithm was doing what it was told. I had just never watched the requests land.</p>

<p>Here are eight algorithms, and each one gets its own figure. It starts sending when the figure is on screen, and it stops when you scroll away. You can change the speed under the picture, and Reset starts it again.</p>

<figure>
  <img src="/blog-assets/eight-load-balancer-algorithms/diagram-eight-algorithms.jpg" alt="Eight cards, one per load balancer algorithm: round robin, weighted round robin, least connections, weighted least connections, least response time, IP hash, consistent hashing, and power of two choices. Each card shows the rule and which of three servers gets the next request" width="2000" height="1040" loading="eager" decoding="async" />
  <figcaption>All eight at a glance. Green is the server that gets the next request under each rule.</figcaption>
</figure>

<h2>1. Round robin</h2>

<p>Request 1 goes to A, 2 to B, 3 to C, 4 back to A. nginx uses this unless you say otherwise. HAProxy calls it <code>balance roundrobin</code>. It's also the default on an AWS Application Load Balancer.</p>

<div data-blog-activity="load-balancer" data-algorithm="round-robin"></div>

<p>Round robin doesn't look at the servers. It keeps a list, and it walks that list. Request 1 is A, request 2 is B, request 3 is C. Request 4 is A again, because the list ran out.</p>

<h3>How one lap lands</h3>

<table>
<thead>
<tr>
<th>Request</th>
<th>Server</th>
<th>Why that server</th>
</tr>
</thead>
<tbody>
<tr>
<td>1</td>
<td>A</td>
<td>First name in the list</td>
</tr>
<tr>
<td>2</td>
<td>B</td>
<td>Next name</td>
</tr>
<tr>
<td>3</td>
<td>C</td>
<td>Next name</td>
</tr>
<tr>
<td>4</td>
<td>A</td>
<td>The list ended, so it starts over</td>
</tr>
<tr>
<td>5</td>
<td>B</td>
<td>Same seat as request 2</td>
</tr>
<tr>
<td>6</td>
<td>C</td>
<td>Same seat as request 3</td>
</tr>
</tbody>
</table>

<p>Six requests is two full laps, so A, B, and C each hold two. Request 7 starts a third lap on A. Nothing in that walk asks whether A is already busy.</p>

<p>It's fair when every request costs about the same. It's a bad fit when one request uploads a video and the next one hits <code>/health</code>. The video stays on A while B and C keep taking cheap checks.</p>

<h3>What round robin decides</h3>

<table>
<thead>
<tr>
<th>Question</th>
<th>Answer</th>
</tr>
</thead>
<tbody>
<tr>
<td>What it counts</td>
<td>The next name in a fixed list</td>
</tr>
<tr>
<td>What it ignores</td>
<td>CPU, open connections, response time, and request size</td>
</tr>
<tr>
<td>nginx</td>
<td>This is the default. You write a directive only when you want a different algorithm</td>
</tr>
<tr>
<td>HAProxy</td>
<td><code>balance roundrobin</code></td>
</tr>
<tr>
<td>AWS Application Load Balancer</td>
<td>The default for a target group</td>
</tr>
<tr>
<td>Same client, next request</td>
<td>Can land on a different server. This is not sticky</td>
</tr>
<tr>
<td>Equal machines, short requests</td>
<td>This is enough</td>
</tr>
<tr>
<td>One huge upload, then health checks</td>
<td>The upload stays where it landed. The cheap checks keep walking the list</td>
</tr>
<tr>
<td>A server that is slow</td>
<td>It still gets its turn</td>
</tr>
<tr>
<td>Against least connections</td>
<td>Least connections skips a busy box. Round robin does not</td>
</tr>
</tbody>
</table>

<h2>2. Weighted round robin</h2>

<p>Use this when the machines are different sizes. A <code>c7g.xlarge</code> and a <code>t4g.small</code> shouldn't take the same count. You give each server a weight, and it gets that share of the requests.</p>

<div data-blog-activity="load-balancer" data-algorithm="weighted-round-robin"></div>

<pre><code class="language-text">upstream hrr_app {
    server 10.0.1.10 weight=5;
    server 10.0.1.11;
    server 10.0.1.12;
}</code></pre>

<p>With weights 5, 1 and 1, every seven requests split five to A, one to B and one to C. You might expect A to take five in a row. nginx <a href="https://github.com/nginx/nginx/commit/52327e0627f49dbda1e8db695e63a4b0af4448b1" target="_blank" rel="noopener noreferrer">mixes them instead</a>: A, A, B, A, C, A, A. B and C get work early in the lap, and they don't sit idle while A takes its five.</p>

<p>A weight is still a guess you typed into a config file. If A slows down at 3pm, it keeps getting five out of seven.</p>

<h2>3. Least connections</h2>

<p>The next request goes to the server with the fewest open requests. When a slow request ties up a server, the balancer sends new work somewhere else.</p>

<div data-blog-activity="load-balancer" data-algorithm="least-connections"></div>

<p>nginx calls this <code>least_conn</code>. HAProxy calls it <code>leastconn</code>, and its docs recommend it for long sessions such as SQL and LDAP more than for short HTTP requests.</p>

<p>On an AWS Application Load Balancer it's called least outstanding requests. You have to switch it on for the target group, because round robin is the default:</p>

<pre><code class="language-bash">aws elbv2 modify-target-group-attributes \
  --target-group-arn "$HRR_TARGET_GROUP_ARN" \
  --attributes Key=load_balancing.algorithm.type,Value=least_outstanding_requests</code></pre>

<p>There are two catches. On AWS you can't combine it with slow start mode. And on any balancer, a server that fails fast looks idle, because a quick 500 closes the request sooner than real work does. If your health check doesn't notice, this algorithm keeps feeding the broken box.</p>

<h2>4. Weighted least connections</h2>

<p>Least connections on its own treats a large box and a small box as equals. Weights fix that. The balancer divides open requests by weight and picks the lowest result.</p>

<div data-blog-activity="load-balancer" data-algorithm="weighted-least-connections"></div>

<table>
<thead>
<tr>
<th>Server</th>
<th>Open requests</th>
<th>Weight</th>
<th>Open divided by weight</th>
</tr>
</thead>
<tbody>
<tr>
<td>A</td>
<td>9</td>
<td>5</td>
<td>1.8, so A gets the next request</td>
</tr>
<tr>
<td>B</td>
<td>2</td>
<td>1</td>
<td>2</td>
</tr>
<tr>
<td>C</td>
<td>3</td>
<td>1</td>
<td>3</td>
</tr>
</tbody>
</table>

<p>A has the most open requests and still wins, because it's five times the size. You don't need a separate algorithm for this. nginx's <code>least_conn</code> already takes weights into account, and in HAProxy you put a <code>weight</code> on each server line next to <code>balance leastconn</code>.</p>

<h2>5. Least response time</h2>

<p>Open requests aren't the whole story. A server with one open request that answers in 12 ms can be a better pick than an idle server that answers in 40 ms.</p>

<div data-blog-activity="load-balancer" data-algorithm="least-response-time"></div>

<p>The figure multiplies each server's response time by the requests it would have open, and picks the smallest number. Real products use their own formulas, but they mix the same two things.</p>

<p>Check that you can turn it on before you plan around it. nginx has <code>least_time</code>, but only in the paid version. Traefik has <code>leasttime</code>. HAProxy doesn't list one among its <code>balance</code> options, and an Application Load Balancer doesn't offer it.</p>

<p>It earns its place when the boxes are the same size on paper and one of them is slower in practice.</p>

<h2>6. IP hash</h2>

<p>The balancer turns the client's IP address into a number, and that number picks the server. The same address keeps landing on the same server, so you get sticky routing without a cookie.</p>

<div data-blog-activity="load-balancer" data-algorithm="ip-hash"></div>

<p>It's also how one office NAT melts a single box. Every laptop shares one public address, so they all hash together.</p>

<p>nginx's <code>ip_hash</code> goes further than you'd expect. For IPv4 it only hashes the first three parts of the address. So <code>203.0.113.7</code> and <code>203.0.113.200</code> go to the same server, even when they're different customers.</p>

<p>HAProxy calls it <code>balance source</code>. With its default settings, adding or removing a server can move many clients to a different one.</p>

<p>An AWS Network Load Balancer also hashes, but not only the IP. For TCP it includes the ports and the sequence number, so each new connection from the same laptop can land on a different target.</p>

<h2>7. Consistent hashing</h2>

<p>IP hash sticks a client to a server. Consistent hashing sticks a key to a server, such as a URL or a user ID, and it moves as few keys as it can when you add or remove a node.</p>

<div data-blog-activity="load-balancer" data-algorithm="consistent-hash"></div>

<p>Say you have three cache servers and you add a fourth. If you pick a server with <code>hash % servers</code>, about 75% of your keys now point at a different box, and most of your cache is useless. With consistent hashing, about 25% move, which is the share the new server should own.</p>

<pre><code class="language-text">upstream hrr_cache {
    hash $request_uri consistent;
    server 10.0.2.10;
    server 10.0.2.11;
    server 10.0.2.12;
}</code></pre>

<p>In HAProxy it's <code>balance uri</code> with <code>hash-type consistent</code>. Envoy has two versions, ring hash and Maglev, and Maglev comes from Google's own load balancer.</p>

<p>It won't save you from one very popular key. If everyone wants the same URL, they all go to the same box.</p>

<h2>8. Power of two choices</h2>

<p>Pick two servers at random. Send the request to the one with less load. You don't have to compare the whole pool, and you still avoid the busiest server.</p>

<div data-blog-activity="load-balancer" data-algorithm="power-of-two"></div>

<p>This helps most when you run several load balancers. With least connections, they can all see the same quiet server and send work to it at the same moment. Random pairs break that up.</p>

<p>You may already be using it. HAProxy's <code>balance random</code> draws two servers by default. Envoy's least request policy does the same when the weights are equal. In nginx you write <code>random two least_conn;</code>, and in Traefik it's <code>p2c</code>. An Application Load Balancer has a weighted random option, but that isn't the same thing.</p>

<h2>What I check before I pick one</h2>

<table>
<thead>
<tr>
<th>Your situation</th>
<th>Start with</th>
</tr>
</thead>
<tbody>
<tr>
<td>Same machines, short requests</td>
<td>Round robin</td>
</tr>
<tr>
<td>Different machine sizes, short requests</td>
<td>Weighted round robin</td>
</tr>
<tr>
<td>Some requests stay open much longer than others</td>
<td>Least connections</td>
</tr>
<tr>
<td>Long requests and different machine sizes</td>
<td>Weighted least connections</td>
</tr>
<tr>
<td>One box is slow even when it looks idle</td>
<td>Least response time, if your balancer has it</td>
</tr>
<tr>
<td>A client must stay on one box and you can't use a cookie</td>
<td>IP hash, but check who shares an address</td>
</tr>
<tr>
<td>A cache key must stay on one box</td>
<td>Consistent hashing</td>
</tr>
<tr>
<td>Many servers, or several load balancers in front of them</td>
<td>Power of two choices</td>
</tr>
</tbody>
</table>

<p>If you're not sure, start with round robin and watch the open requests on each server. If the numbers drift apart, move to least connections. And if you only need sticky sessions because the session lives on one box, move the session to a shared store first. Then any server can take any request.</p>

<p>I checked the settings in this post against the official docs for <a href="https://nginx.org/en/docs/http/ngx_http_upstream_module.html" target="_blank" rel="noopener noreferrer">nginx</a>, <a href="https://docs.haproxy.org/3.2/configuration.html#4.2-balance" target="_blank" rel="noopener noreferrer">HAProxy</a>, <a href="https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/upstream/load_balancing/load_balancers" target="_blank" rel="noopener noreferrer">Envoy</a>, <a href="https://doc.traefik.io/traefik/reference/routing-configuration/http/load-balancing/service/" target="_blank" rel="noopener noreferrer">Traefik</a>, and AWS's <a href="https://docs.aws.amazon.com/elasticloadbalancing/latest/application/edit-target-group-attributes.html" target="_blank" rel="noopener noreferrer">Application</a> and <a href="https://docs.aws.amazon.com/elasticloadbalancing/latest/network/introduction.html" target="_blank" rel="noopener noreferrer">Network</a> Load Balancers.</p>

<p>Hope you enjoyed this one. If you want to argue about sticky sessions versus a shared store, find me on X at <a href="https://x.com/harundotdev" target="_blank" rel="noopener noreferrer">https://x.com/harundotdev</a>. Grab every other link from my bio at <a href="https://harun.dev/bio" target="_blank" rel="noopener noreferrer">https://harun.dev/bio</a>.</p>
