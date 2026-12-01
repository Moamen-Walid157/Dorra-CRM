<?php

namespace App\Http\Controllers;

use App\Models\PublicFormSubmission;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class PublicFormSubmissionController extends Controller
{
    /**
     * Display a listing of form submissions (for admin).
     */
    public function index(Request $request)
    {
        $query = PublicFormSubmission::with(['user', 'user.employees', 'reviewer'])
            ->orderBy('created_at', 'desc');

        // Filter by status
        if ($request->has('status')) {
            $query->where('status', $request->status);
        }

        // Filter by form type
        if ($request->has('form_type')) {
            $query->where('form_type', $request->form_type);
        }

        // Filter by user
        if ($request->has('user_id')) {
            $query->where('user_id', $request->user_id);
        }

        $submissions = $query->paginate(50);

        return response()->json([
            'success' => true,
            'data' => $submissions->items(),
            'pagination' => [
                'current_page' => $submissions->currentPage(),
                'last_page' => $submissions->lastPage(),
                'per_page' => $submissions->perPage(),
                'total' => $submissions->total(),
            ],
        ]);
    }

    /**
     * Get submissions for the authenticated user.
     */
    public function mySubmissions(Request $request)
    {
        $user = $request->user();
        
        $query = PublicFormSubmission::with(['user', 'user.employees'])
            ->where('user_id', $user->id)
            ->orderBy('created_at', 'desc');

        // Filter by status
        if ($request->has('status')) {
            $query->where('status', $request->status);
        }

        $submissions = $query->get();

        return response()->json([
            'success' => true,
            'data' => $submissions,
        ]);
    }

    /**
     * Store a newly created form submission.
     */
    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'form_type' => 'required|string|max:255',
            'form_title' => 'required|string|max:255',
            'form_data' => 'required|array',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $user = $request->user();

        $submission = PublicFormSubmission::create([
            'user_id' => $user->id,
            'form_type' => $request->form_type,
            'form_title' => $request->form_title,
            'form_data' => $request->form_data,
            'status' => 'pending',
        ]);

        $submission->load('user');

        // Create notification for admins (users with employees.create permission)
        $admins = \App\Models\User::whereHas('permissions', function($q) {
            $q->where('permission', 'employees.create');
        })->get();

        foreach ($admins as $admin) {
            \App\Models\Notification::create([
                'user_id' => $admin->id,
                'type' => 'info',
                'title' => 'طلب جديد',
                'message' => "تم إرسال {$submission->form_title} من {$user->name}",
                'link' => '/employees/pending-submissions',
            ]);
        }

        return response()->json([
            'success' => true,
            'message' => 'تم إرسال الطلب بنجاح',
            'data' => $submission,
        ], 201);
    }

    /**
     * Update submission status (approve/reject).
     */
    public function updateStatus(Request $request, $id)
    {
        $submission = PublicFormSubmission::find($id);

        if (!$submission) {
            return response()->json([
                'success' => false,
                'message' => 'الطلب غير موجود',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'status' => 'required|in:approved,rejected',
            'admin_notes' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $submission->update([
            'status' => $request->status,
            'admin_notes' => $request->admin_notes,
            'reviewed_by' => auth()->id(),
            'reviewed_at' => now(),
        ]);

        $submission->load(['user', 'user.employees', 'reviewer']);

        // Create notification for the user
        if ($submission->user_id) {
            \App\Models\Notification::create([
                'user_id' => $submission->user_id,
                'type' => $request->status === 'approved' ? 'success' : 'warning',
                'title' => $request->status === 'approved' ? 'تم قبول الطلب' : 'تم رفض الطلب',
                'message' => "تم {$submission->status_label} طلبك: {$submission->form_title}",
                'link' => '/employees/my-submissions',
            ]);
        }

        return response()->json([
            'success' => true,
            'message' => $request->status === 'approved' ? 'تم قبول الطلب بنجاح' : 'تم رفض الطلب بنجاح',
            'data' => $submission,
        ]);
    }

    /**
     * Display the specified submission.
     */
    public function show($id)
    {
        $submission = PublicFormSubmission::with(['user', 'reviewer'])->find($id);

        if (!$submission) {
            return response()->json([
                'success' => false,
                'message' => 'الطلب غير موجود',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $submission,
        ]);
    }

    /**
     * Remove the specified submission.
     */
    public function destroy($id)
    {
        $submission = PublicFormSubmission::find($id);

        if (!$submission) {
            return response()->json([
                'success' => false,
                'message' => 'الطلب غير موجود',
            ], 404);
        }

        $submission->delete();

        return response()->json([
            'success' => true,
            'message' => 'تم حذف الطلب بنجاح',
        ]);
    }

    /**
     * Get pending submissions count.
     */
    public function pendingCount()
    {
        $count = PublicFormSubmission::where('status', 'pending')->count();

        return response()->json([
            'success' => true,
            'data' => ['count' => $count],
        ]);
    }
}

