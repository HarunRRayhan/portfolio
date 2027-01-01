---
title: "How to Deploy an MCP Server on AWS Lambda (Streamable HTTP)"
slug: "deploying-an-mcp-server-on-aws-lambda"
brief: "How I deployed a remote MCP server on AWS Lambda behind API Gateway: stateless Streamable HTTP, API key auth, CloudFormation, and Claude Desktop setup."
publishedAt: "2026-04-20T09:00:00.000Z"
updatedAt: "2027-01-01T12:00:00.000Z"
seoTitle: "Deploy an MCP Server on AWS Lambda (Streamable HTTP)"
readTimeInMinutes: 20
reactionCount: 0
responseCount: 0
replyCount: 0
sourceUrl: "https://web.archive.org/web/*/https://blog.harun.dev/deploying-an-mcp-server-on-aws-lambda"
coverImageUrl: "https://raw.githubusercontent.com/HarunRRayhan/blog-assets/main/covers/deploying-an-mcp-server-on-aws-lambda/cover.jpg"
tags:
  - name: "AWS"
    slug: "aws"
  - name: "serverless"
    slug: "serverless"
  - name: "AI"
    slug: "ai"
  - name: "mcp"
    slug: "mcp"
  - name: "Node.js"
    slug: "nodejs"
---
<p>I wanted Claude to be able to query my SaaS's data directly from the chat window. Not through some copy-paste workflow. Not by uploading CSVs. I wanted to type "show me the top 10 users by activity this week" and get a real answer, pulled live from my own database.</p>
<p>That's when I found MCP.</p>
<p>Model Context Protocol is an open standard, started by Anthropic, for connecting AI assistants to external tools and data sources. Claude Desktop, Cursor, and other AI tools can connect to an MCP server, discover what tools it offers, and call them during a conversation. It's like giving your AI assistant a direct line to your backend.</p>
<p>But every tutorial I found showed the same thing: a local Node.js process, started with <code>npx</code>, talking over stdio. Great for trying it out on your laptop. Not great for a production SaaS that needs to be always available, authenticated, and deployed through CI/CD.</p>
<p>I already had my backend running on Lambda with Fastify. I had the RAG pipeline I wrote about in my last post. So naturally, I wanted MCP to live on the same stack. Same deployment process. Same auth. Same near-zero cost when idle.</p>
<p>It took some figuring out, but I got it working. Let me show you how.</p>
<p><strong>Short answer:</strong> I run the MCP SDK inside a Lambda function behind an API Gateway HTTP API, using Streamable HTTP with no sessions. The SDK's <code>createMcpHandler</code> builds a fresh server for each request, an API key check runs before the request reaches it, and one SAM template holds the function, the API, and the IAM role. It costs me about $7/month.</p>
<p><em>Updated January 2027: the code now uses version 2 of the TypeScript SDK. The handler I first published passed a plain object to a method that expects Node's request and response objects, so it wouldn't run. I've also fixed the deploy commands, the runtime and the Claude Desktop setup. If you're upgrading a server you already have, read <a href="/blog/mcp-stateless-spec-broke-my-lambda-mcp-server">what the 2026-07-28 MCP spec broke</a>.</em></p>
<p><img src="https://images.pexels.com/photos/32021560/pexels-photo-32021560.jpeg?auto=compress&amp;cs=tinysrgb&amp;h=650&amp;w=940" alt="Developer working with an AI chat assistant" />
<sub>Photo by <a href="https://www.pexels.com/@tim-witzdam-1081250691">Tim Witzdam</a> on <a href="https://www.pexels.com/photo/smartphone-displaying-ai-chat-interface-32021560/">Pexels</a></sub></p>
<h2>What Is MCP and Why It Matters</h2>
<p>MCP stands for Model Context Protocol. The name sounds fancy, but the concept is straightforward. It's a standard way for AI models to discover and call tools that live on your server.</p>
<p>Think of it like building a REST API, but instead of browsers and mobile apps calling your endpoints, an AI assistant calls them. You define tools with names, descriptions, and input schemas. The AI reads those descriptions, decides which tool to call based on the conversation, and sends a request. Your server runs the tool and sends back the result. The AI then uses that result to answer the user.</p>
<p>Here's what makes this different from just telling the AI to call a URL. MCP handles the whole lifecycle. The AI connects to your server, asks "what tools do you have?", gets back a list with descriptions and schemas, and then knows exactly how to call each one. You don't have to explain your API in the system prompt. The protocol handles discovery automatically.</p>
<p>For SaaS builders, this is a big deal. Your AI assistant can now query your own product's data. It can create records, run reports, trigger workflows. All through a standardized protocol that works with Claude Desktop, Cursor, Windsurf, and any other tool that supports MCP.</p>
<p>The typical MCP setup uses stdio transport, where the AI host spawns your server as a child process and communicates over stdin/stdout. That's fine for local development. But for production, you want HTTP transport. The AI sends HTTP requests to your server, and your server responds. No child processes. No local file access. Just clean HTTP, which is exactly what Lambda is built for.</p>
<h2>The Architecture</h2>
<p>The architecture is simple. It's the same pattern I've been using for everything else in my SaaS, just with an MCP handler instead of Fastify routes.</p>
<p>Here's the flow:</p>
<ol>
<li><strong>Claude Desktop</strong> (or Cursor, or any MCP client) sends an HTTP POST request to your API Gateway endpoint.</li>
<li><strong>API Gateway HTTP API</strong> receives the request and forwards it to Lambda.</li>
<li><strong>Lambda</strong> validates the API key, processes the MCP request through the SDK, and calls whatever tool the AI requested.</li>
<li><strong>Your tool functions</strong> do the actual work. Query the database, call another API, run a calculation, whatever your SaaS needs.</li>
<li><strong>Lambda</strong> returns the result through MCP's response format, back through API Gateway, back to Claude.</li>
</ol>
<p>The key decisions:</p>
<p><strong>Stateless HTTP transport.</strong> The MCP spec defines two standard transports, stdio and Streamable HTTP. The older HTTP+SSE transport is deprecated. For Lambda, Streamable HTTP is the right choice. Lambda is stateless by nature. You don't have persistent connections. Each request comes in, gets processed, and returns a response. Streamable HTTP works the same way. A single POST request carries the MCP message, and the response comes back in the same HTTP response. No WebSockets. No long-lived connections. Perfect fit.</p>
<p><strong>API Gateway HTTP API, not REST API.</strong> HTTP APIs are cheaper ($1 per million requests vs $3.50) and have lower latency. For MCP, you don't need the extra features of REST APIs like request validation or WAF integration. Keep it simple.</p>
<p><strong>CloudFormation for infrastructure.</strong> Same as the rest of my stack. The Lambda function, API Gateway, and IAM role are all defined in a template. The template uses AWS SAM, so one <code>sam deploy</code> and it's live.</p>
<p><strong>GitHub Actions for CI/CD.</strong> Same OIDC pattern from my first post. Push to main, tests run, CloudFormation deploys. No AWS credentials stored in GitHub.</p>
<p><img src="https://images.pexels.com/photos/2881229/pexels-photo-2881229.jpeg?auto=compress&amp;cs=tinysrgb&amp;h=650&amp;w=940" alt="Server network and cloud infrastructure" />
<sub>Photo by <a href="https://www.pexels.com/@brett-sayles">Brett Sayles</a> on <a href="https://www.pexels.com/photo/cables-connected-on-server-2881229/">Pexels</a></sub></p>
<h2>Setting Up the MCP Server in Node.js</h2>
<p>The official MCP SDK makes this surprisingly easy. You create a server, register your tools, and the SDK handles the protocol details.</p>
<p>First, install the dependencies:</p>
<pre><code class="language-bash">npm install @modelcontextprotocol/server zod
</code></pre>
<p>Now create a function that builds the server and registers some tools. I'm going to show three tools that tie into my SaaS: one for user stats, one for recent events, and one for querying documents (using the RAG pipeline from my previous post).</p>
<pre><code class="language-javascript">import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

export function createServer() {
  const server = new McpServer({ name: "hrr-saas-tools", version: "1.0.0" });

  // Tool 1: Get user statistics
  server.registerTool(
    "get_user_stats",
    {
      description: "Get activity statistics for a specific user including login count, API calls, and last active date",
      inputSchema: z.object({
        userId: z.string().describe("The user ID to look up"),
        period: z.enum(["7d", "30d", "90d"]).describe("Time period for the stats"),
      }),
    },
    async ({ userId, period }) =&gt; {
      const result = await fetchUserStats(userId, period);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    }
  );

  // Tool 2: List recent events
  server.registerTool(
    "list_recent_events",
    {
      description: "List recent system events like signups, upgrades, cancellations, and errors. Returns the most recent events sorted by timestamp.",
      inputSchema: z.object({
        eventType: z
          .enum(["signup", "upgrade", "cancellation", "error", "all"])
          .optional()
          .describe("Filter by event type. Defaults to all."),
        limit: z.number().min(1).max(50).optional().describe("Number of events to return. Defaults to 10."),
      }),
    },
    async ({ eventType, limit }) =&gt; {
      const result = await fetchRecentEvents(eventType || "all", limit || 10);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    }
  );

  // Tool 3: Query documents (RAG)
  server.registerTool(
    "query_documents",
    {
      description: "Search the knowledge base using natural language. Uses semantic search to find relevant documents and returns matching content with source references.",
      inputSchema: z.object({
        question: z.string().describe("The natural language question to search for"),
      }),
    },
    async ({ question }) =&gt; {
      const result = await queryRagPipeline(question);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    }
  );

  return server;
}
</code></pre>
<p>A few things to notice about this code.</p>
<p>The tool descriptions matter a lot. The AI reads them to decide which tool to call. If your description is vague, the AI won't know when to use the tool. I spent a couple of hours refining these descriptions after watching Claude pick the wrong tool during testing. Be specific about what the tool does and what it returns.</p>
<p>The Zod schemas define the input parameters. The SDK converts them to JSON Schema automatically, which the AI uses to construct valid inputs. Adding <code>.describe()</code> to each parameter helps the AI understand what values to pass.</p>
<p>Each tool function returns a <code>content</code> array with text items. This is MCP's response format. You can also return images and other content types, but for most API tools, text with JSON is what you want.</p>
<p>The <code>fetchUserStats</code>, <code>fetchRecentEvents</code>, and <code>queryRagPipeline</code> functions are your actual business logic. They can call your database, hit other APIs, or do whatever your SaaS needs. I kept them out of this example to focus on the MCP wiring, but they're just regular async functions.</p>
<p><img src="https://images.pexels.com/photos/574077/pexels-photo-574077.jpeg?auto=compress&amp;cs=tinysrgb&amp;h=650&amp;w=940" alt="Code editor with JavaScript terminal" />
<sub>Photo by <a href="https://www.pexels.com/@goumbik">Lukas Blazek</a> on <a href="https://www.pexels.com/photo/person-using-macbook-pro-574077/">Pexels</a></sub></p>
<h2>Lambda Handler and HTTP Transport</h2>
<p>Now here's the part that took the most figuring out. You need to adapt the MCP server to run inside a Lambda function, handling HTTP requests from API Gateway.</p>
<p>MCP's Streamable HTTP transport works over regular HTTP POST requests. The client sends a JSON-RPC message in the request body, and the server answers in the response. The SDK's <code>createMcpHandler</code> takes a web-standard <code>Request</code> and returns a <code>Response</code>. API Gateway hands Lambda its own event shape, so the handler converts both ways.</p>
<pre><code class="language-javascript">import { createMcpHandler } from "@modelcontextprotocol/server";
import { createServer } from "./server.js";

const mcp = createMcpHandler(createServer);

function toRequest(event) {
  const query = event.rawQueryString ? `?${event.rawQueryString}` : "";

  return new Request(`https://${event.requestContext.domainName}${event.rawPath}${query}`, {
    method: event.requestContext.http.method,
    headers: event.headers,
    body: event.isBase64Encoded ? Buffer.from(event.body, "base64") : event.body,
  });
}

export const handler = async (event) =&gt; {
  // validateApiKey is in the next section
  const auth = validateApiKey(event);
  if (!auth.valid) {
    return {
      statusCode: 401,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: auth.error }),
    };
  }

  const response = await mcp.fetch(toRequest(event));

  return {
    statusCode: response.status,
    headers: Object.fromEntries(response.headers),
    body: await response.text(),
  };
};
</code></pre>
<p>There's an important detail here. <code>createMcpHandler</code> takes a factory, not a server, and calls it for every request. There's no session tracking, which is what you want on Lambda: there's no guarantee the same instance will handle consecutive requests.</p>
<p>This means your MCP server won't support features that require state, like subscriptions or resource change notifications. But for tool calls, which is the main use case for a SaaS backend, stateless is perfect. The client sends a request, your tool runs, and the result comes back. No state needed.</p>
<p>One thing I learned the hard way with version 1 of the SDK: you need a new transport instance for every invocation. I tried to optimize by caching it outside the handler, and requests started silently failing. Spent two hours on that one. Version 2 handles that for you.</p>
<p>Building the server and registering tools is lightweight, so doing it per request costs very little. Put anything expensive, like database clients, at module level, where Lambda keeps it alive between warm invocations.</p>
<h2>Authentication</h2>
<p>Your MCP server exposes your SaaS's internal tools. You absolutely need authentication. Without it, anyone who finds your API Gateway URL can query your user data, trigger actions, and poke around your backend.</p>
<p>I went with API key authentication. It's simple, it works well for MCP, and Claude Desktop supports it natively through header configuration.</p>
<p>Here's how I validate the key in the Lambda handler, before the request ever reaches the MCP SDK:</p>
<pre><code class="language-javascript">function validateApiKey(event) {
  const authHeader = event.headers?.["authorization"] || "";
  const apiKey = authHeader.replace("Bearer ", "");

  if (!apiKey) {
    return { valid: false, error: "Missing API key" };
  }

  // Compare against the stored key
  // In production, use a hashed comparison or AWS Secrets Manager
  const expectedKey = process.env.HRR_MCP_API_KEY;

  if (apiKey !== expectedKey) {
    return { valid: false, error: "Invalid API key" };
  }

  return { valid: true };
}
</code></pre>
<p>The API key gets stored as a Lambda environment variable. For better security, you could pull it from AWS Secrets Manager or Systems Manager Parameter Store. But for my use case, an environment variable encrypted with the default Lambda service key works fine.</p>
<p>When you set up Claude Desktop later, you'll put this key in the config file. The client sends it as a Bearer token in the Authorization header on every request. Simple and effective.</p>
<p>One more thing. If you want to support multiple users with different access levels, you can extend this to look up the API key in a database and attach permissions. Some of my tools should only be accessible to admin users, not regular team members. I added a simple role check after key validation:</p>
<pre><code class="language-javascript">async function validateApiKeyWithRole(event) {
  const authHeader = event.headers?.["authorization"] || "";
  const apiKey = authHeader.replace("Bearer ", "");

  if (!apiKey) {
    return { valid: false, error: "Missing API key" };
  }

  // Look up the key and its associated role
  const keyRecord = await getApiKeyFromDatabase(apiKey);

  if (!keyRecord) {
    return { valid: false, error: "Invalid API key" };
  }

  return { valid: true, role: keyRecord.role, userId: keyRecord.userId };
}
</code></pre>
<p>Then in your tool functions, you can check the role before executing sensitive operations. This keeps your private SaaS tools locked down while still letting you give different team members different levels of access.</p>
<h2>CloudFormation and Deployment</h2>
<p>The infrastructure is minimal. One Lambda function, one API Gateway HTTP API, one IAM role. If your tools need database access, add a VPC configuration. Otherwise, keep it simple.</p>
<p>Here's the CloudFormation template:</p>
<pre><code class="language-yaml">AWSTemplateFormatVersion: "2010-09-09"
Transform: AWS::Serverless-2016-10-31

Parameters:
  McpApiKey:
    Type: String
    NoEcho: true
    Description: API key for MCP server authentication

Resources:
  McpFunction:
    Type: AWS::Serverless::Function
    Properties:
      FunctionName: hrr-mcp-server
      Handler: index.handler
      Runtime: nodejs24.x
      MemorySize: 512
      Timeout: 30
      CodeUri: ./dist
      Environment:
        Variables:
          HRR_MCP_API_KEY: !Ref McpApiKey
          NODE_OPTIONS: "--enable-source-maps"
      Events:
        McpEndpoint:
          Type: HttpApi
          Properties:
            ApiId: !Ref McpHttpApi
            Path: /mcp
            Method: POST

  McpHttpApi:
    Type: AWS::Serverless::HttpApi
    Properties:
      StageName: prod
      CorsConfiguration:
        AllowOrigins:
          - "*"
        AllowMethods:
          - POST
          - OPTIONS
        AllowHeaders:
          - Authorization
          - Content-Type
          - MCP-Protocol-Version

Outputs:
  McpEndpoint:
    Description: MCP server endpoint URL
    Value: !Sub "https://${McpHttpApi}.execute-api.${AWS::Region}.amazonaws.com/prod/mcp"
</code></pre>
<p>That's the whole thing. No VPC, no NAT gateway, no load balancer. If your tools only call external APIs or other AWS services, you don't need VPC access. My user stats and events tools call DynamoDB and my existing API, so they work fine without a VPC. The RAG tool calls RDS through RDS Proxy, which does need VPC access. I added that tool to a separate Lambda in the same VPC as my main application.</p>
<p>If your MCP server has to stay private inside a VPC with AgentCore Gateway in front of it, I wrote up how to <a href="/blog/agentcore-gateway-private-ca-without-the-alb">make the gateway trust a private CA without adding an ALB</a>.</p>
<p>For deployment, I use the same GitHub Actions workflow from my first post. OIDC authentication with AWS, no stored credentials:</p>
<pre><code class="language-yaml">name: Deploy MCP Server

on:
  push:
    branches: [main]
    paths:
      - "mcp-server/**"

permissions:
  id-token: write
  contents: read

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: "24"

      - name: Install and build
        working-directory: mcp-server
        run: |
          npm ci
          npm run build

      - name: Configure AWS credentials
        uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::123456789012:role/hrr-github-deploy-role
          aws-region: us-east-1

      - uses: aws-actions/setup-sam@v2

      - name: Deploy
        working-directory: mcp-server
        run: |
          sam deploy \
            --resolve-s3 \
            --no-confirm-changeset \
            --no-fail-on-empty-changeset \
            --stack-name hrr-mcp-server \
            --capabilities CAPABILITY_IAM \
            --parameter-overrides McpApiKey=${{ secrets.MCP_API_KEY }}
</code></pre>
<p>Here <code>npm run build</code> bundles the code into <code>dist/</code>, and <code>sam deploy</code> uploads it. Push to main, the workflow builds, deploys, and your MCP server is live. The API key comes from GitHub Secrets so it never touches your code. The OIDC role setup is covered in detail in my first post if you need to set that up from scratch.</p>
<p><img src="https://images.pexels.com/photos/26051347/pexels-photo-26051347.jpeg?auto=compress&amp;cs=tinysrgb&amp;h=650&amp;w=940" alt="Software deployment and release" />
<sub>Photo by <a href="https://www.pexels.com/@eclipse-chasers-716719984">Eclipse Chasers</a> on <a href="https://www.pexels.com/photo/rocket-launch-over-abandoned-pool-26051347/">Pexels</a></sub></p>
<h2>Connecting Claude Desktop</h2>
<p>This is the payoff moment. You've built the server, deployed it, and now you want Claude to actually use it.</p>
<p>Claude Desktop's config file only starts local servers, so for a server that checks an API key I bridge to it with <a href="https://www.npmjs.com/package/mcp-remote">mcp-remote</a>. (The other route is Settings, then Connectors, then a custom connector, which suits servers that use OAuth.) On macOS the config file is at <code>~/Library/Application Support/Claude/claude_desktop_config.json</code>. Open it up and add your server:</p>
<pre><code class="language-json">{
  "mcpServers": {
    "hrr-saas": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "https://abc123.execute-api.us-east-1.amazonaws.com/prod/mcp",
        "--header",
        "Authorization:${AUTH_HEADER}"
      ],
      "env": {
        "AUTH_HEADER": "Bearer hrr_mcp_live_a1b2c3d4e5f6"
      }
    }
  }
}
</code></pre>
<p>That's it. Restart Claude Desktop, and it will connect to your MCP server, discover your tools, and make them available during conversations.</p>
<p>To check it's working, open the <strong>+</strong> menu under the message box and look under Connectors. You should see your server and its three tools: <code>get_user_stats</code>, <code>list_recent_events</code>, and <code>query_documents</code>. If they show up, your server is connected.</p>
<p>Now try asking Claude something like:</p>
<blockquote>
<p>"Show me user u_8812's activity for the last 30 days."</p>
</blockquote>
<p>Claude will recognize that it needs the <code>get_user_stats</code> tool, construct the right parameters, call your Lambda function through API Gateway, and present the results in the conversation. The first time I saw this happen with my own data, I just sat there grinning.</p>
<p>You can also test with more complex queries that chain tools together. Try: "Do any recent errors involve users who signed up recently?" Claude will call <code>list_recent_events</code> for the errors, then cross-reference with signup events. It figures out the multi-step plan on its own.</p>
<p>For Cursor and other MCP-compatible tools, the configuration is similar. Cursor uses a <code>.cursor/mcp.json</code> file in your project root:</p>
<pre><code class="language-json">{
  "mcpServers": {
    "hrr-saas": {
      "url": "https://abc123.execute-api.us-east-1.amazonaws.com/prod/mcp",
      "headers": {
        "Authorization": "Bearer hrr_mcp_live_a1b2c3d4e5f6"
      }
    }
  }
}
</code></pre>
<p>Cursor connects to the URL directly. Same URL, same auth. Your MCP server works with any client that supports the Streamable HTTP transport.</p>
<h2>Lessons Learned</h2>
<p>I've been running this MCP server in production for a few weeks now. Here's what I've learned along the way.</p>
<h3>1. HTTP Transport Is the Right Choice for Lambda, Not SSE or Stdio</h3>
<p>This one seems obvious now, but I actually tried SSE first. Server-Sent Events keep a connection open and stream responses back. That's great for a long-running server process. It's terrible for Lambda. Lambda has a maximum response timeout, and API Gateway will cut the connection after 29 seconds. SSE connections are meant to stay open indefinitely.</p>
<p>Streamable HTTP works differently. One POST request, one response. The MCP SDK handles the protocol framing within that single request-response cycle. On Lambda, each invocation processes exactly one MCP message and returns. Clean, simple, and fits Lambda's execution model perfectly.</p>
<p>Stdio transport isn't even an option for remote deployment. It requires the MCP client to spawn the server as a child process on the same machine. That's localhost only.</p>
<p>So if you're deploying MCP to any cloud environment, not just Lambda, Streamable HTTP is almost certainly what you want.</p>
<h3>2. Keep Tool Schemas Tight and Well-Described</h3>
<p>The AI uses your tool descriptions to decide which tool to call. If your description says "gets data," the AI has no idea when to use it. If your description says "Get activity statistics for a specific user including login count, API calls, and last active date," the AI knows exactly when this tool is relevant.</p>
<p>I tested this directly. My first version of <code>list_recent_events</code> had the description "List events from the system." Claude would call it for almost every question, even ones that had nothing to do with events. I rewrote the description to be specific about what kinds of events it returns, and the tool selection accuracy went way up.</p>
<p>Same goes for parameter descriptions. The <code>.describe()</code> calls on your Zod schemas aren't just documentation. They're instructions for the AI. "The user ID to look up" tells the AI to extract a user ID from the conversation. Without that description, the AI sometimes guesses at the parameter format.</p>
<p>Spend time on your descriptions. They're the interface between the AI and your tools.</p>
<h3>3. Structured Logging Is a Must for Debugging MCP on Lambda</h3>
<p>When something goes wrong with an MCP tool call, you need to figure out what happened. Was it a bad request from the AI? A timeout calling your database? An error in your tool function? Without good logging, you're guessing.</p>
<p>I log three things for every MCP request:</p>
<pre><code class="language-javascript">function logMcpRequest(toolName, params, result, duration) {
  console.log(JSON.stringify({
    type: "mcp_tool_call",
    tool: toolName,
    params,
    resultSize: JSON.stringify(result).length,
    durationMs: duration,
    timestamp: new Date().toISOString(),
  }));
}
</code></pre>
<p>This gives me structured JSON logs in CloudWatch that I can query with Logs Insights. I can find all calls to a specific tool, see average response times, and track error rates. When a user reported that Claude was giving wrong answers from the <code>query_documents</code> tool, I pulled the logs and saw that the RAG retrieval was returning low-similarity chunks. The fix was tuning the similarity threshold, not changing anything in the MCP layer.</p>
<h3>4. Cold Starts Matter More Than You Think</h3>
<p>MCP tool calls feel synchronous to the user. They ask Claude a question, Claude calls your tool, and the user waits for the response. If your Lambda has a cold start, that adds 1-2 seconds to the response time. On top of the time Claude takes to think, that's noticeable.</p>
<p>I use provisioned concurrency for my MCP Lambda. One instance stays warm at all times. It costs about $5/month for a 512MB function and eliminates cold starts for the first concurrent request. If you're getting more than one simultaneous MCP call, you might want two provisioned instances. But for most single-user setups, one is enough.</p>
<p>If you don't want to pay for provisioned concurrency, at least keep the function warm with a EventBridge scheduled rule that pings it every 5 minutes. It's not as reliable as provisioned concurrency, but it helps.</p>
<h2>Conclusion</h2>
<p>Claude can now query my SaaS's data without me copy-pasting anything. I ask a question in the chat window, it calls my tools on Lambda, and I get real answers from my own database. No context switching. No manual lookups. It just works.</p>
<p>The whole setup costs me about $7/month on top of what I was already paying. That's the Lambda invocations, the API Gateway requests, and one provisioned concurrency instance. The infrastructure is three resources in a CloudFormation template. Deployment is a git push.</p>
<p>Looking back, the hardest part wasn't the code. It was figuring out which MCP transport to use and how to handle the stateless nature of Lambda. Once I landed on Streamable HTTP with a fresh transport per invocation, everything fell into place. The MCP SDK does most of the heavy lifting. Your job is to write good tool descriptions and solid business logic behind them.</p>
<p>I think every SaaS should have an MCP server. Not today, maybe. But soon. The way we interact with our own products is changing. Instead of clicking through dashboards, you'll ask your AI assistant. And the SaaS products that make this easy, the ones that expose their data through MCP, will have a real advantage.</p>
<p>If you already have a Lambda stack running, you're closer than you think. A few hundred lines of code and you've got a production MCP server.</p>
<p>Now go give your AI assistant something useful to do.</p>
<h2>FAQ</h2>
<h3>Which MCP transport works on AWS Lambda?</h3>
<p>Streamable HTTP. One POST carries the MCP message and the result comes back in the same response, which matches Lambda's request-response model. Stdio only works when the client spawns the server on the same machine, and SSE wants a long-lived connection that API Gateway cuts after 29 seconds.</p>
<h3>Can I reuse the MCP transport across Lambda invocations?</h3>
<p>With version 2 of the SDK you don't manage transports at all: <code>createMcpHandler</code> builds a fresh server for each request. On version 1, create a new transport per invocation. I tried caching it outside the handler and requests started failing silently.</p>
<h3>What tools does an MCP server on Lambda expose?</h3>
<p>Whatever you register with <code>server.registerTool()</code>. Mine exposes <code>get_user_stats</code>, <code>list_recent_events</code>, and <code>query_documents</code>. The client discovers them on connect, and in Claude Desktop they show up under Connectors in the + menu. Specific tool descriptions matter, because the model uses them to pick which tool to call.</p>
<h3>How do I connect Claude Desktop to an MCP server on Lambda?</h3>
<p>In <code>claude_desktop_config.json</code>, run <code>mcp-remote</code> with the API Gateway URL and an <code>Authorization: Bearer</code> header, then restart Claude Desktop. Cursor takes the URL and header directly in <code>.cursor/mcp.json</code>.</p>
<p>Hope you enjoyed this walkthrough. If you're building an MCP server on AWS or have questions about any of the pieces, I'd love to hear about it.</p>
<hr />
<p><em>Follow me on <a href="https://x.com/harundotdev" target="_blank" rel="noopener noreferrer">Twitter/X</a> for more posts about AWS, serverless, and building AI-powered products. I share the stuff that actually works in production. Grab every other link from my bio at <a href="https://harun.dev/bio" target="_blank" rel="noopener noreferrer">https://harun.dev/bio</a>.</em></p>
<p><img src="https://images.pexels.com/photos/6153351/pexels-photo-6153351.jpeg?auto=compress&amp;cs=tinysrgb&amp;h=650&amp;w=940" alt="Human and robot collaboration in technology" />
<sub>Photo by <a href="https://www.pexels.com/@cottonbro">cottonbro studio</a> on <a href="https://www.pexels.com/photo/close-up-shot-of-fist-bump-6153351/">Pexels</a></sub></p>
