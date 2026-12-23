<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\Test;
use Tests\TestCase;

class NotFoundPageTest extends TestCase
{
    use RefreshDatabase;

    #[Test]
    public function a_missing_page_links_to_live_pages_and_stays_uncached(): void
    {
        config(['app.debug' => false]);

        foreach (['/no-such-page', '/blog/no-such-post'] as $path) {
            $response = $this->get($path)->assertNotFound()->assertSee('Popular pages');
            $this->assertStringNotContainsString('public', (string) $response->headers->get('Cache-Control'));
        }

        preg_match_all('/<a [^>]*href="(\/[^"]*)"/', (string) $response->getContent(), $matches);
        $this->assertGreaterThanOrEqual(8, count($matches[1]));

        $this->withoutVite();
        foreach ($matches[1] as $href) {
            $this->get($href)->assertOk();
        }
    }
}
