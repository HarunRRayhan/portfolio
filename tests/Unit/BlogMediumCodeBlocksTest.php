<?php

namespace Tests\Unit;

use App\Http\Middleware\CacheablePublicPage;
use App\Support\BlogRepository;
use Illuminate\Foundation\Testing\RefreshDatabase;
use ReflectionMethod;
use Tests\TestCase;

/**
 * Medium's importer flattens <pre><code> to one line and collapses indentation. It keeps a bare <pre>
 * with <br> per line, figure spaces for indentation and a lone &nbsp; for an empty line.
 */
class BlogMediumCodeBlocksTest extends TestCase
{
    use RefreshDatabase;

    private const FS = "\u{2007}";

    private const WJ = "\u{2060}";

    private function forMedium(string $html): string
    {
        $method = new ReflectionMethod(BlogRepository::class, 'forMediumImport');

        return $method->invoke(new BlogRepository, $html);
    }

    public function test_code_becomes_a_bare_pre_with_br_lines_and_figure_space_indentation(): void
    {
        $html = "<p>Before</p>\n<pre><code class=\"language-php\">&lt;?php\n\nfunction hrr_f()\n{\n    if (\$a &gt; 1) {\n\treturn &quot;x&quot;;  # note\n    }\n}\n</code></pre>\n<p>After</p>";

        $out = $this->forMedium($html);

        $expected = '<pre>&lt;?php<br>&nbsp;<br>function hrr_f()<br>{<br>'
            .str_repeat(self::FS, 4).'if ($a &gt; 1) {<br>'
            .self::WJ.str_repeat(self::FS, 4).'return &quot;x&quot;;'.str_repeat(self::FS, 2).'# note<br>'
            .str_repeat(self::FS, 4).'}<br>}</pre>';

        $this->assertSame("<p>Before</p>\n".$expected.'<p>After</p>', $out);
    }

    public function test_no_code_element_trailing_break_or_space_after_the_block_survives(): void
    {
        $out = $this->forMedium("<pre class=\"x\"><code class=\"language-bash\">a\nb\n</code></pre>\n\n<p>Next</p>");

        $this->assertSame('<pre>a<br>b</pre><p>Next</p>', $out);
        $this->assertStringNotContainsString('<code', $out);
        $this->assertStringNotContainsString('<br></pre>', $out);
    }

    public function test_highlighter_spans_are_dropped_and_single_spaces_stay(): void
    {
        $out = $this->forMedium('<pre><code><span class="hljs-keyword">const</span> a = 1</code></pre>');

        $this->assertSame('<pre>const a = 1</pre>', $out);
    }

    public function test_readers_keep_the_normal_code_markup(): void
    {
        $blog = new BlogRepository;
        $html = $blog->toPostPagePayload($blog->find('block-scanner-traffic-cloudflare-waf-rules'))['contentHtml'];

        $this->assertStringContainsString('<pre><code', $html);
        $this->assertStringNotContainsString(self::FS, $html);
    }

    public function test_the_importer_variant_is_marked_so_the_edge_never_stores_it(): void
    {
        $blog = new BlogRepository;
        $post = $blog->find('block-scanner-traffic-cloudflare-waf-rules');

        $blog->toPostPagePayload($post);
        $this->assertNull(request()->attributes->get(CacheablePublicPage::VARIES));

        request()->headers->set('User-Agent', 'Mozilla/5.0 (compatible; Embedly/0.2; +http://support.embed.ly/)');
        $html = $blog->toPostPagePayload($post)['contentHtml'];

        $this->assertStringContainsString(self::FS, $html);
        $this->assertTrue(request()->attributes->get(CacheablePublicPage::VARIES));
    }
}
