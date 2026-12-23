{{-- Plain Blade on purpose: scanners hit missing URLs all day, so this page needs no database, session or JS bundle. --}}
@php
    $links = [
        ['/blog', 'Blog', 'Guides on AWS, Laravel, AI and DevOps'],
        ['/roadmaps', 'Roadmaps', 'Step-by-step learning paths'],
        ['/services', 'Services', 'What I can help you build or fix'],
        ['/case-studies', 'Case studies', 'Real projects and what changed'],
        ['/products', 'Products', 'Tools I build and run'],
        ['/consultation', 'Consultation', 'Book a call with me'],
    ];
@endphp
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <title>Page not found | Harun R. Rayhan</title>
    <link rel="icon" href="/favicon.ico" sizes="any">
    <script>
        try {
            var t = localStorage.getItem('theme');
            if (t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches)) document.documentElement.classList.add('dark');
        } catch (e) {}
    </script>
    <style>
        :root { --bg: #fff; --fg: #0f172a; --muted: #475569; --line: #e2e8f0; --accent: #b45309; color-scheme: light; }
        .dark { --bg: #0f172a; --fg: #f8fafc; --muted: #cbd5e1; --line: #334155; --accent: #fbbf24; color-scheme: dark; }
        * { box-sizing: border-box; }
        body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 3rem 1.25rem; background: var(--bg); color: var(--fg); font: 1rem/1.6 Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; }
        main { width: 100%; max-width: 44rem; }
        a { color: inherit; }
        a:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
        .home { font-weight: 600; text-decoration: none; }
        .code { margin: 3rem 0 0; color: var(--accent); font-weight: 600; }
        h1 { margin: .25rem 0 .75rem; font: 600 clamp(2rem, 6vw, 3rem)/1.15 Fraunces, Georgia, serif; }
        p { margin: 0; color: var(--muted); }
        ul { list-style: none; margin: 2rem 0; padding: 0; display: grid; gap: .75rem; grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); }
        li a { display: block; height: 100%; padding: 1rem 1.25rem; border: 1px solid var(--line); border-radius: .5rem; text-decoration: none; }
        li a:hover { border-color: var(--accent); }
        li strong { display: block; }
        li span { color: var(--muted); font-size: .9375rem; }
    </style>
</head>
<body>
    <main>
        <a class="home" href="/">Harun R. Rayhan</a>
        <p class="code">404</p>
        <h1>This page doesn't exist</h1>
        <p>The link may be old or mistyped. Try one of these instead.</p>
        <nav aria-label="Popular pages">
            <ul>
                @foreach ($links as [$href, $label, $about])
                    <li><a href="{{ $href }}"><strong>{{ $label }}</strong><span>{{ $about }}</span></a></li>
                @endforeach
            </ul>
        </nav>
        <p>Followed a link on this site? <a href="/contact">Tell me</a> and I'll fix it.</p>
    </main>
</body>
</html>
