<?php

namespace App\Http\Controllers\Admin\Concerns;

use Closure;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Turn on, turn off or delete several rows of an admin list in one request.
 */
trait HandlesBulkActions
{
    /**
     * Rows are saved and deleted one by one so model events run exactly as
     * they do for the single-row toggle and delete.
     *
     * @param  class-string<Model>  $model
     * @param  (Closure(Model): void)|null  $beforeDelete
     */
    protected function runBulkAction(Request $request, string $model, string $singular, string $plural, ?Closure $beforeDelete = null): RedirectResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1', 'max:500'],
            'ids.*' => ['integer', 'min:1'],
            'action' => ['required', Rule::in(['activate', 'deactivate', 'delete'])],
        ]);

        $records = $model::query()->whereIn('id', $data['ids'])->get();

        foreach ($records as $record) {
            if ($data['action'] === 'delete') {
                $beforeDelete?->__invoke($record);
                $record->delete();
            } else {
                $record->update(['is_active' => $data['action'] === 'activate']);
            }
        }

        $count = $records->count();
        $verb = ['activate' => 'Turned on', 'deactivate' => 'Turned off', 'delete' => 'Deleted'][$data['action']];

        return back()->with('flash', [
            'type' => 'success',
            'message' => sprintf('%s %d %s.', $verb, $count, $count === 1 ? $singular : $plural),
        ]);
    }
}
