<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ContactSubmission;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class ContactSubmissionController extends Controller
{
    /** 'pending' = owner mail failed, 'sent' = new and unhandled. */
    public const STATUSES = ['pending', 'sent', 'replied', 'archived', 'spam'];

    public function index(): Response
    {
        return Inertia::render('Admin/Contacts/Index', [
            'submissions' => ContactSubmission::query()
                ->orderByDesc('created_at')
                ->orderByDesc('id')
                ->paginate(25)
                ->through(fn (ContactSubmission $s) => [
                    'id' => $s->id,
                    'name' => $s->name,
                    'email' => $s->email,
                    'subject' => $s->subject,
                    'message' => $s->message,
                    'referrer' => $s->referrer,
                    'status' => $s->status,
                    'created_at' => $s->created_at?->toIso8601String(),
                ]),
            'statuses' => self::STATUSES,
        ]);
    }

    // Manual lookup, not route binding: binding would run before role:admin (see NewsletterController::reveal).
    public function update(Request $request, string $submission): RedirectResponse
    {
        ContactSubmission::findOrFail($submission)->update($request->validate(['status' => ['required', Rule::in(self::STATUSES)]]));

        return back();
    }

    /** Set one status on, or delete, every selected message. */
    public function bulk(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1', 'max:100'],
            'ids.*' => ['integer', 'min:1'],
            'action' => ['required', Rule::in(['status', 'delete'])],
            'status' => ['required_if:action,status', 'nullable', Rule::in(self::STATUSES)],
        ]);

        $selected = ContactSubmission::query()->whereIn('id', $data['ids']);
        $count = $data['action'] === 'delete'
            ? $selected->delete()
            : $selected->update(['status' => $data['status']]);

        return back()->with('flash', [
            'type' => 'success',
            'message' => $data['action'] === 'delete'
                ? trans_choice('{1} Deleted 1 message.|[2,*] Deleted :count messages.', $count)
                : trans_choice('{1} Marked 1 message as :status.|[2,*] Marked :count messages as :status.', $count, ['status' => $data['status']]),
        ]);
    }

    public function destroy(string $submission): RedirectResponse
    {
        ContactSubmission::findOrFail($submission)->delete();

        return back();
    }
}
