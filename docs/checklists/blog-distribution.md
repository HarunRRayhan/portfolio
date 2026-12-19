# Blog distribution checklist

Automatic (no action): dev.to copy 3 days after publish, IndexNow + WebSub ping, Bluesky + Mastodon
announcement the minute the post is live. Details: `AGENTS.md` > Blog > Cross-posting.

Do these by hand for each post, after it is live on harun.dev.

## Medium (once the post is live; canonical link is set by the importer)
- [ ] Open the post while logged in as admin, click **Publish to Medium** (bottom right), then **Copy URL and open Medium import**.
- [ ] Paste the URL into Medium's importer, import, check formatting (code blocks, tables, figures), publish.
  - Code blocks reach Medium as bare `<pre>` with `<br>` per line, figure spaces (U+2007) for indentation and a lone `&nbsp;` for empty lines (`BlogRepository::mediumCodeBlocks`, only for Embedly). Confirmed on the first real import (2026-12-19, `what-to-cache-at-the-cloudflare-edge`): line breaks, indentation and blank lines survived, and the importer set the canonical link to the harun.dev post. The import also adds an empty code block after every code block and an empty heading after every heading: delete both by hand before publishing.
  - Known Medium limits: those empty blocks are manual to remove; copying code from Medium gives figure spaces, so indented code may not run when pasted; tables become paragraphs; figcaptions become italic paragraphs under the image; the language guess was wrong on non-code blocks (Caddyfile, header, prompt, output) so set those to Plain Text and the curl commands to Bash through the code block menu.
  - Medium caches an import per URL. Re-importing a post that was already imported can return the old copy.
  - **Cloudflare Cache Rule skips Embedly (dashboard only; added 2026-12-19).** The edge cache key has no user agent, so without this skip a cached post sends Medium's importer the reader HTML (raw tables, `<pre><code>`) and none of the Medium fixes apply. The app keeps the importer's variant out of the cache (`CacheablePublicPage::VARIES`), and the "Cache anonymous public HTML" rule now includes `and not http.user_agent contains "Embedly"`. Keep that condition. Check it after any cache-rule change with: `curl -s -A 'Mozilla/5.0 (compatible; Embedly/0.2)' -D- URL -o /dev/null | grep -i cf-cache-status` after a normal GET has cached the page. It must not say `HIT`. Verified on 2026-12-19 against the cached Cloudflare caching post: a reader got `HIT`, while Embedly got `DYNAMIC`, `cache-control: no-cache, private`, tables as paragraphs, bare `<pre>` code blocks and both GIF fallbacks.
- [ ] Back on the post, paste the Medium story URL and click **Mark published on Medium**.

## Once only (feed and sitemap)
- [ ] Google Search Console: submit `https://harun.dev/sitemap.xml`.
- [ ] Bing Webmaster Tools: submit the sitemap (IndexNow already covers new URLs).
- [ ] Flipboard: create a magazine and add `https://harun.dev/blog/feed.xml`.
- [ ] Feedspot: submit the blog to their directory.
- [ ] daily.dev: nothing to submit, it ingests the dev.to copy. Personal blogs are rejected.

## Per post, only when it fits
- [ ] Laravel News link submission (Laravel posts).
- [ ] Reddit (r/laravel, r/aws, r/devops): post by hand, follow each sub's self-promotion rules.
- [ ] Hacker News: submit by hand, only for posts with something new to say.
- [ ] LinkedIn: share the link with a short take.

## Backlinks (ongoing)
- [ ] Open a PR adding the post to a relevant GitHub "awesome" list.
- [ ] Answer questions on Stack Overflow or Reddit and link the post where it really helps.
- [ ] Guest posts that link back to a relevant article.
