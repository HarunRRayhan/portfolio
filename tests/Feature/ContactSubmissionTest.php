<?php

namespace Tests\Feature;

use App\Mail\ContactFormMail;
use App\Mail\SubscribeConfirmationMail;
use App\Models\ContactSubmission;
use App\Models\Subscriber;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Foundation\Testing\WithFaker;
use Illuminate\Routing\Middleware\ThrottleRequests;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia as Assert;
use PHPUnit\Framework\Attributes\Test;
use Tests\TestCase;

class ContactSubmissionTest extends TestCase
{
    use RefreshDatabase, WithFaker;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
    }

    #[Test]
    public function it_can_submit_contact_form_with_valid_data()
    {
        $data = [
            'name' => 'John Doe',
            'email' => 'john@example.com',
            'subject' => 'Test Subject',
            'message' => 'Test Message',
            'services' => ['Cloud Architecture', 'DevOps'],
            'referrer' => 'direct',
        ];

        $response = $this->post('/contact', $data);

        $response->assertRedirect();
        $response->assertSessionHas('flash.type', 'success');

        $this->assertDatabaseHas('contact_submissions', [
            'name' => 'John Doe',
            'email' => 'john@example.com',
            'subject' => 'Test Subject',
            'message' => 'Test Message',
        ]);

        $submission = ContactSubmission::first();
        $this->assertEquals(['Cloud Architecture', 'DevOps'], $submission->services);
        $this->assertEquals('sent', $submission->status);

        // The mailable sends synchronously (no queue worker runs in this app),
        // so it lands in the "sent" bucket rather than the "queued" bucket.
        Mail::assertSent(ContactFormMail::class);
    }

    #[Test]
    public function it_shares_an_error_instead_of_success_when_contact_mail_fails(): void
    {
        Mail::shouldReceive('to')->once()->andReturnSelf();
        Mail::shouldReceive('send')->once()->andThrow(new \RuntimeException('Mail delivery unavailable'));

        $response = $this->from('/contact')->post('/contact', [
            'name' => 'Contact Failure Test',
            'email' => 'contact-failure@example.com',
            'subject' => 'Infrastructure help',
            'message' => 'Keep this inquiry available if delivery fails.',
            'services' => ['Infrastructure as Code'],
        ]);

        $response->assertRedirect('/contact');
        $response->assertSessionHasNoErrors();
        $response->assertSessionHas('flash.type', 'error');

        $this->get('/contact')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('Contact')
            ->where('flash.type', 'error')
            ->where('flash.message', 'Sorry, something went wrong. Please try again later.')
        );

        $this->assertDatabaseHas('contact_submissions', [
            'email' => 'contact-failure@example.com',
            'message' => 'Keep this inquiry available if delivery fails.',
            'status' => 'pending',
        ]);
    }

    #[Test]
    public function it_validates_required_fields()
    {
        $response = $this->post('/contact', []);

        $response->assertSessionHasErrors(['name', 'email', 'subject', 'message']);
        $this->assertDatabaseCount('contact_submissions', 0);
        Mail::assertNothingSent();
    }

    #[Test]
    public function it_validates_email_format()
    {
        $data = [
            'name' => 'John Doe',
            'email' => 'invalid-email',
            'subject' => 'Test Subject',
            'message' => 'Test Message',
        ];

        $response = $this->post('/contact', $data);

        $response->assertSessionHasErrors(['email']);
        $this->assertDatabaseCount('contact_submissions', 0);
        Mail::assertNothingSent();
    }

    #[Test]
    public function it_handles_submission_with_no_services()
    {
        $data = [
            'name' => 'John Doe',
            'email' => 'john@example.com',
            'subject' => 'Test Subject',
            'message' => 'Test Message',
            'services' => [],
            'referrer' => 'direct',
        ];

        $response = $this->post('/contact', $data);

        $response->assertRedirect();
        $response->assertSessionHas('flash.type', 'success');

        $submission = ContactSubmission::first();
        $this->assertEquals('John Doe', $submission->name);
        $this->assertEquals('john@example.com', $submission->email);
        $this->assertEquals([], $submission->services);
    }

    #[Test]
    public function it_handles_submission_with_custom_services()
    {
        $data = [
            'name' => 'John Doe',
            'email' => 'john@example.com',
            'subject' => 'Test Subject',
            'message' => 'Test Message',
            'services' => ['Custom Service 1', 'Custom Service 2'],
            'referrer' => 'direct',
        ];

        $response = $this->post('/contact', $data);

        $response->assertRedirect();
        $submission = ContactSubmission::first();
        $this->assertEquals(['Custom Service 1', 'Custom Service 2'], $submission->services);
    }

    #[Test]
    public function it_handles_long_messages()
    {
        $longMessage = str_repeat('a', 10000);
        $data = [
            'name' => 'John Doe',
            'email' => 'john@example.com',
            'subject' => 'Test Subject',
            'message' => $longMessage,
            'services' => ['Cloud Architecture'],
            'referrer' => 'direct',
        ];

        $response = $this->post('/contact', $data);

        $response->assertRedirect();
        $submission = ContactSubmission::first();
        $this->assertEquals($longMessage, $submission->message);
    }

    #[Test]
    public function it_handles_special_characters_in_input()
    {
        $data = [
            'name' => 'John <script>alert("xss")</script> Doe',
            'email' => 'john@example.com',
            'subject' => 'Test & Subject < > " \'',
            'message' => 'Test Message with émojis 🚀 and symbols &<>"\'"',
            'services' => ['Cloud & Architecture'],
            'referrer' => 'direct',
        ];

        $response = $this->post('/contact', $data);

        $response->assertRedirect();
        $submission = ContactSubmission::first();
        $this->assertEquals('John <script>alert("xss")</script> Doe', $submission->name);
        $this->assertEquals('Test & Subject < > " \'', $submission->subject);
    }

    #[Test]
    public function it_handles_concurrent_submissions()
    {
        $data1 = [
            'name' => 'User 1',
            'email' => 'user1@example.com',
            'subject' => 'Subject 1',
            'message' => 'Message 1',
            'services' => ['Service 1'],
            'referrer' => 'direct',
        ];

        $data2 = [
            'name' => 'User 2',
            'email' => 'user2@example.com',
            'subject' => 'Subject 2',
            'message' => 'Message 2',
            'services' => ['Service 2'],
            'referrer' => 'direct',
        ];

        $response1 = $this->post('/contact', $data1);
        $response2 = $this->post('/contact', $data2);

        $response1->assertRedirect();
        $response2->assertRedirect();

        $this->assertDatabaseCount('contact_submissions', 2);
        Mail::assertSent(ContactFormMail::class, 2);
    }

    #[Test]
    public function it_handles_empty_referrer()
    {
        $data = [
            'name' => 'John Doe',
            'email' => 'john@example.com',
            'subject' => 'Test Subject',
            'message' => 'Test Message',
            'services' => ['Service 1'],
            // referrer is intentionally omitted
        ];

        $response = $this->post('/contact', $data);

        $response->assertRedirect();
        $submission = ContactSubmission::first();
        $this->assertNull($submission->referrer);
    }

    #[Test]
    public function it_handles_maximum_length_inputs()
    {
        $maxLengthString = str_repeat('a', 255);
        $data = [
            'name' => $maxLengthString,
            'email' => str_repeat('a', 245).'@test.com', // 255 chars total
            'subject' => $maxLengthString,
            'message' => str_repeat('a', 65535), // Text column max
            'services' => ['Service 1'],
            'referrer' => $maxLengthString,
        ];

        $response = $this->post('/contact', $data);

        $response->assertRedirect();
        $this->assertDatabaseHas('contact_submissions', [
            'name' => $maxLengthString,
            'subject' => $maxLengthString,
        ]);
    }

    #[Test]
    public function it_validates_maximum_length_exceeded()
    {
        $tooLongString = str_repeat('a', 256);
        $data = [
            'name' => $tooLongString,
            'email' => 'test@example.com',
            'subject' => $tooLongString,
            'message' => 'Test message',
        ];

        $response = $this->post('/contact', $data);

        $response->assertSessionHasErrors(['name', 'subject']);
        $this->assertDatabaseCount('contact_submissions', 0);
    }

    #[Test]
    public function it_handles_html_injection_in_services()
    {
        $data = [
            'name' => 'John Doe',
            'email' => 'john@example.com',
            'subject' => 'Test Subject',
            'message' => 'Test Message',
            'services' => ['<script>alert("xss")</script>', '<img src="x" onerror="alert(1)">'],
            'referrer' => 'direct',
        ];

        $response = $this->post('/contact', $data);

        $response->assertRedirect();
        $submission = ContactSubmission::first();
        $this->assertEquals(
            ['<script>alert("xss")</script>', '<img src="x" onerror="alert(1)">'],
            $submission->services
        );
    }

    #[Test]
    public function it_validates_email_with_various_formats()
    {
        // This case fires well over a dozen submissions to exercise validation;
        // the /contact rate limiter is not what's under test here, so skip it.
        $this->withoutMiddleware(ThrottleRequests::class);

        $validEmails = [
            'test@example.com',
            'test+label@example.com',
            'test.name@example.co.uk',
            'test.name-with-dash@example.com',
            '123@example.com',
        ];

        $invalidEmails = [
            'invalid-email',
            'test@',
            '@example.com',
            'test@.com',
            'test@example.',
            'test@exam ple.com',
            'test@example..com',
        ];

        foreach ($validEmails as $email) {
            $data = [
                'name' => 'John Doe',
                'email' => $email,
                'subject' => 'Test Subject',
                'message' => 'Test Message',
            ];

            $response = $this->post('/contact', $data);
            $response->assertSessionDoesntHaveErrors('email');
        }

        foreach ($invalidEmails as $email) {
            $data = [
                'name' => 'John Doe',
                'email' => $email,
                'subject' => 'Test Subject',
                'message' => 'Test Message',
            ];

            $response = $this->post('/contact', $data);
            $response->assertSessionHasErrors('email');
        }
    }

    #[Test]
    public function it_validates_services_array()
    {
        // Test invalid service format (not an array)
        $data = [
            'name' => 'John Doe',
            'email' => 'john@example.com',
            'subject' => 'Test Subject',
            'message' => 'Test Message',
            'services' => 'Not an array',
        ];

        $response = $this->post('/contact', $data);
        $response->assertSessionHasErrors('services');

        // Test invalid service items (non-string values)
        $data['services'] = [123, true, ['nested']];
        $response = $this->post('/contact', $data);
        $response->assertSessionHasErrors('services.*');

        // Test empty array (should be valid as it's nullable)
        $data['services'] = [];
        $response = $this->post('/contact', $data);
        $response->assertSessionDoesntHaveErrors('services');

        // Test array with valid strings
        $data['services'] = ['Service 1', 'Service 2'];
        $response = $this->post('/contact', $data);
        $response->assertSessionDoesntHaveErrors('services');
    }

    #[Test]
    public function it_validates_string_fields()
    {
        // Test non-string values
        $data = [
            'name' => ['array instead of string'],
            'email' => 'john@example.com',
            'subject' => 123,
            'message' => true,
        ];

        $response = $this->post('/contact', $data);
        $response->assertSessionHasErrors(['name', 'subject', 'message']);

        // Test with valid UTF-8 characters
        $data = [
            'name' => 'John Doe 高橋',
            'email' => 'john@example.com',
            'subject' => 'Test Subject ✨',
            'message' => 'Hello こんにちは 👋',
        ];

        $response = $this->post('/contact', $data);
        $response->assertSessionDoesntHaveErrors(['name', 'subject', 'message']);
    }

    #[Test]
    public function it_validates_required_fields_are_not_empty()
    {
        $data = [
            'name' => '',
            'email' => '',
            'subject' => '',
            'message' => '',
        ];

        $response = $this->post('/contact', $data);
        $response->assertSessionHasErrors(['name', 'email', 'subject', 'message']);
    }

    #[Test]
    public function it_validates_name_length()
    {
        $data = [
            'name' => str_repeat('a', 256),
            'email' => 'test@example.com',
            'subject' => 'Test Subject',
            'message' => 'Test Message',
        ];

        $response = $this->post('/contact', $data);
        $response->assertSessionHasErrors('name');

        $data['name'] = str_repeat('a', 255);
        $response = $this->post('/contact', $data);
        $response->assertSessionDoesntHaveErrors('name');
    }

    #[Test]
    public function it_validates_email_length()
    {
        $data = [
            'name' => 'John Doe',
            'email' => str_repeat('a', 247).'@test.com', // 256 chars
            'subject' => 'Test Subject',
            'message' => 'Test Message',
        ];

        $response = $this->post('/contact', $data);
        $response->assertSessionHasErrors('email');

        $data['email'] = str_repeat('a', 246).'@test.com'; // 255 chars
        $response = $this->post('/contact', $data);
        $response->assertSessionDoesntHaveErrors('email');
    }

    #[Test]
    public function it_validates_subject_length()
    {
        $data = [
            'name' => 'John Doe',
            'email' => 'test@example.com',
            'subject' => str_repeat('a', 256),
            'message' => 'Test Message',
        ];

        $response = $this->post('/contact', $data);
        $response->assertSessionHasErrors('subject');

        $data['subject'] = str_repeat('a', 255);
        $response = $this->post('/contact', $data);
        $response->assertSessionDoesntHaveErrors('subject');
    }

    #[Test]
    public function it_allows_long_messages()
    {
        $data = [
            'name' => 'John Doe',
            'email' => 'test@example.com',
            'subject' => 'Test Subject',
            'message' => str_repeat('a', 65535),
        ];

        $response = $this->post('/contact', $data);
        $response->assertSessionDoesntHaveErrors('message');
    }

    #[Test]
    public function it_validates_referrer_field()
    {
        // Test with valid referrer
        $data = [
            'name' => 'John Doe',
            'email' => 'john@example.com',
            'subject' => 'Test Subject',
            'message' => 'Test Message',
            'referrer' => 'https://example.com',
        ];

        $response = $this->post('/contact', $data);
        $response->assertSessionDoesntHaveErrors('referrer');

        // Test with too long referrer
        $data['referrer'] = str_repeat('a', 256);
        $response = $this->post('/contact', $data);
        $response->assertSessionHasErrors('referrer');

        // Test with null referrer (should be valid as it's nullable)
        $data['referrer'] = null;
        $response = $this->post('/contact', $data);
        $response->assertSessionDoesntHaveErrors('referrer');

        // Test with empty string referrer (should be valid as it's nullable)
        $data['referrer'] = '';
        $response = $this->post('/contact', $data);
        $response->assertSessionDoesntHaveErrors('referrer');
    }

    #[Test]
    public function it_preserves_whitespace_in_message()
    {
        $data = [
            'name' => 'John Doe',
            'email' => 'john@example.com',
            'subject' => 'Test Subject',
            'message' => "First line\nSecond line\n\nThird line with    spaces",
            'services' => ['Service 1', 'Service 2'],
            'referrer' => 'direct',
        ];

        $response = $this->post('/contact', $data);
        $response->assertSessionDoesntHaveErrors();

        $submission = ContactSubmission::first();
        $this->assertEquals("First line\nSecond line\n\nThird line with    spaces", $submission->message);
    }

    #[Test]
    public function it_subscribes_to_the_newsletter_when_the_box_is_ticked(): void
    {
        $this->post('/contact', [
            'name' => 'Jane', 'email' => 'jane@example.com', 'subject' => 'Hi', 'message' => 'Hello', 'subscribe' => true,
        ])->assertSessionHas('flash.type', 'success');

        $this->assertDatabaseHas('subscribers', ['email' => 'jane@example.com', 'source' => 'contact_form', 'status' => 'pending']);
        Mail::assertSent(SubscribeConfirmationMail::class, fn ($mail) => $mail->hasTo('jane@example.com') && str_contains($mail->url, 'signature='));
    }

    #[Test]
    public function a_failed_newsletter_confirmation_mail_still_reports_the_contact_as_sent(): void
    {
        Exceptions::fake();
        $pending = \Mockery::mock();
        Mail::shouldReceive('to')->twice()->andReturn($pending);
        $pending->shouldReceive('send')->once()->with(\Mockery::type(ContactFormMail::class));
        $pending->shouldReceive('send')->once()->with(\Mockery::type(SubscribeConfirmationMail::class))
            ->andThrow(new \RuntimeException('SMTP down'));

        $this->post('/contact', [
            'name' => 'Jane', 'email' => 'jane@example.com', 'subject' => 'Hi', 'message' => 'Hello', 'subscribe' => true,
        ])->assertSessionHas('flash.type', 'success');

        $this->assertSame('sent', ContactSubmission::firstOrFail()->status);
        Exceptions::assertReported(fn (\RuntimeException $e) => $e->getMessage() === 'SMTP down');
    }

    #[Test]
    public function it_skips_the_newsletter_when_unticked_and_never_resubscribes(): void
    {
        $this->post('/contact', ['name' => 'A', 'email' => 'a@example.com', 'subject' => 'Hi', 'message' => 'Hello', 'subscribe' => false]);
        $this->assertDatabaseMissing('subscribers', ['email' => 'a@example.com']);

        Subscriber::create(['email' => 'b@example.com', 'status' => 'unsubscribed']);
        $this->post('/contact', ['name' => 'B', 'email' => 'b@example.com', 'subject' => 'Hi', 'message' => 'Hello', 'subscribe' => true]);
        $this->assertDatabaseHas('subscribers', ['email' => 'b@example.com', 'status' => 'unsubscribed']);
    }

    #[Test]
    public function it_rejects_a_failed_turnstile_check_when_enabled(): void
    {
        config(['services.turnstile.secret_key' => 'secret']);
        Http::fake(['challenges.cloudflare.com/*' => Http::response(['success' => false])]);

        $this->post('/contact', [
            'name' => 'Bot', 'email' => 'bot@example.com', 'subject' => 'Spam', 'message' => 'Spam', 'cf-turnstile-response' => 'bad',
        ])->assertSessionHasErrors('cf-turnstile-response');

        $this->assertDatabaseCount('contact_submissions', 0);
        Mail::assertNothingSent();
    }

    #[Test]
    public function admins_can_list_update_and_delete_contact_messages(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'terms_accepted_at' => now()]);
        $submission = ContactSubmission::create([
            'name' => 'Jane', 'email' => 'jane@example.com', 'subject' => 'Hi', 'message' => 'Hello', 'status' => 'sent',
        ]);

        $this->actingAs($admin)->get('/admin/contacts')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Contacts/Index')
            ->where('submissions.data.0.email', 'jane@example.com'));

        $this->actingAs($admin)->patch("/admin/contacts/{$submission->id}", ['status' => 'replied'])->assertRedirect();
        $this->assertSame('replied', $submission->fresh()->status);

        $this->actingAs($admin)->patch("/admin/contacts/{$submission->id}", ['status' => 'bogus'])->assertSessionHasErrors('status');

        $this->actingAs($admin)->delete("/admin/contacts/{$submission->id}")->assertRedirect();
        $this->assertDatabaseCount('contact_submissions', 0);
    }

    #[Test]
    public function admins_can_update_or_delete_several_contact_messages_at_once(): void
    {
        $admin = \App\Models\User::factory()->create(['role' => 'admin', 'terms_accepted_at' => now()]);
        [$first, $second, $untouched] = collect(['a', 'b', 'c'])->map(fn (string $name) => ContactSubmission::create([
            'name' => $name, 'email' => "{$name}@example.com", 'subject' => 'Hi', 'message' => 'Hello', 'status' => 'sent',
        ]))->all();
        $ids = [$first->id, $second->id];

        $this->actingAs($admin)->post('/admin/contacts/bulk', ['ids' => $ids, 'action' => 'status', 'status' => 'spam'])
            ->assertRedirect()
            ->assertSessionHas('flash.message', 'Marked 2 messages as spam.');
        $this->assertSame(['spam', 'spam', 'sent'], [$first->fresh()->status, $second->fresh()->status, $untouched->fresh()->status]);

        $this->actingAs($admin)->post('/admin/contacts/bulk', ['ids' => $ids, 'action' => 'status'])->assertSessionHasErrors('status');
        $this->actingAs($admin)->post('/admin/contacts/bulk', ['ids' => $ids, 'action' => 'status', 'status' => 'bogus'])->assertSessionHasErrors('status');
        $this->actingAs($admin)->post('/admin/contacts/bulk', ['ids' => [], 'action' => 'delete'])->assertSessionHasErrors('ids');
        $this->actingAs($admin)->post('/admin/contacts/bulk', ['ids' => $ids, 'action' => 'purge'])->assertSessionHasErrors('action');
        $this->actingAs($admin)->post('/admin/contacts/bulk', ['ids' => range(1, 101), 'action' => 'delete'])->assertSessionHasErrors('ids');
        $this->assertDatabaseCount('contact_submissions', 3);

        $this->actingAs($admin)->post('/admin/contacts/bulk', ['ids' => [$first->id], 'action' => 'delete'])
            ->assertRedirect()
            ->assertSessionHas('flash.message', 'Deleted 1 message.');
        $this->assertSame([$second->id, $untouched->id], ContactSubmission::query()->orderBy('id')->pluck('id')->all());
    }

    #[Test]
    public function non_admins_cannot_see_contact_messages(): void
    {
        $user = User::factory()->create(['terms_accepted_at' => now()]);

        $this->post('/admin/contacts/bulk', ['ids' => [1], 'action' => 'delete'])->assertRedirect('/login');
        $this->actingAs($user)->post('/admin/contacts/bulk', ['ids' => [1], 'action' => 'delete'])->assertForbidden();
        auth()->logout();

        $this->get('/admin/contacts')->assertRedirect('/login');
        $this->actingAs($user)->get('/admin/contacts')->assertForbidden();
    }
}
