<?php

namespace App\Http\Controllers;

use App\Mail\TelegramLinkOtpMail;
use App\Models\Client;
use App\Models\ClientBalanceLog;
use App\Models\Product;
use App\Models\TelegramSetting;
use App\Models\WorkOrder;
use App\Services\TelegramService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Symfony\Component\HttpFoundation\Response;

class TelegramController extends Controller
{
    private const BTN_BOT_SETTINGS = '⚙️ الإعدادات';

    /** Sub-keyboard while choosing notification behaviour */
    private const BTN_NOTIFY_DETAILED = '🔔 تتبع الطلب تفصيليا';

    private const BTN_NOTIFY_START_END = '⏳ تتبع بداية ونهاية فقط';

    private const BTN_NOTIFY_OFF = '🔕 إيقاف التنبيهات';

    private const BTN_NOTIFY_BACK = '↩️ رجوع للقائمة';

    private const BTN_LOGOUT = '🚪 تسجيل الخروج';

    public function __construct(private TelegramService $telegram) {}

    public function webhook(Request $request): Response
    {
        if (isset($request->all()['callback_query'])) {
            return response('ok', 200);
        }

        $update  = $request->all();
        $message = $update['message'] ?? null;

        if (! $message || ! is_array($message)) {
            return response('ok', 200);
        }

        $chatId = (string) ($message['chat']['id'] ?? '');
        $text   = trim((string) ($message['text'] ?? ''));

        if ($chatId === '') {
            return response('ok', 200);
        }

        $client = Client::query()->where('telegram_chat_id', $chatId)->first();

        if (! $client) {
            return $this->handleUnlinkedUser($chatId, $text);
        }

        if ($this->isTelegramLogoutRequest($text)) {
            return $this->unlinkTelegramClientSession($chatId, $client);
        }

        if ($text === self::BTN_BOT_SETTINGS || strtolower($text) === '/settings') {
            Cache::forget("telegram_awaiting_order_{$chatId}");

            return $this->handleTelegramNotifySettingsPrompt($chatId, $client);
        }

        if ($text === self::BTN_NOTIFY_BACK) {
            Cache::forget("telegram_awaiting_order_{$chatId}");
            $this->sendMainMenu($chatId);

            return response('ok', 200);
        }

        $notifyMode = $this->mapNotifySettingsButton($text);

        if ($notifyMode !== null) {
            Cache::forget("telegram_awaiting_order_{$chatId}");

            return $this->handleTelegramNotifyModeSave($chatId, $client, $notifyMode);
        }

        if (str_starts_with($text, '/start')
            || $text === 'القائمة'
            || strtolower($text) === '/menu'
        ) {
            Cache::forget("telegram_awaiting_order_{$chatId}");
            $this->telegram->sendMessage($chatId, "مرحباً <b>{$client->name}</b> 👋");
            $this->sendMainMenu($chatId);

            return response('ok', 200);
        }

        if ($text === '📦 تتبع طلب' || strtolower($text) === '/order') {
            return $this->handleTrackOrderPrompt($chatId);
        }

        if (Cache::has("telegram_awaiting_order_{$chatId}")) {
            return $this->handleWorkOrderLookup($chatId, $text, $client);
        }

        if ($text === '💰 رصيدي' || strtolower($text) === '/balance') {
            Cache::forget("telegram_awaiting_order_{$chatId}");

            return $this->handleBalance($chatId, $client);
        }

        if ($text === '📋 سجل المعاملات' || strtolower($text) === '/history') {
            Cache::forget("telegram_awaiting_order_{$chatId}");

            return $this->handlePaymentHistory($chatId, $client);
        }

        if ($text === '🎁 العروض' || strtolower($text) === '/offers') {
            Cache::forget("telegram_awaiting_order_{$chatId}");

            return $this->handleOffers($chatId);
        }

        if ($text === '🛍️ المنتجات' || strtolower($text) === '/products') {
            Cache::forget("telegram_awaiting_order_{$chatId}");

            return $this->handleProducts($chatId);
        }

        Cache::forget("telegram_awaiting_order_{$chatId}");
        $this->telegram->sendMessage($chatId, 'اختر من القائمة أدناه:');
        $this->sendMainMenu($chatId);

        return response('ok', 200);
    }

    private function handleTrackOrderPrompt(string $chatId): Response
    {
        if (! TelegramSetting::isEnabled('work_order_check')) {
            $this->telegram->sendMessage($chatId, '⛔ هذه الخدمة غير متاحة حالياً.');

            return response('ok', 200);
        }

        Cache::forget("telegram_awaiting_order_{$chatId}");
        $this->telegram->sendMessage(
            $chatId,
            '📦 أرسل رقم الطلب للاستعلام عنه.'."\n".'مثال: <code>WO-2026-0001</code>'
        );
        Cache::put("telegram_awaiting_order_{$chatId}", true, now()->addMinutes(5));

        return response('ok', 200);
    }

    private function handleWorkOrderLookup(string $chatId, string $text, Client $client): Response
    {
        Cache::forget("telegram_awaiting_order_{$chatId}");

        if (! TelegramSetting::isEnabled('work_order_check')) {
            return response('ok', 200);
        }

        $invoiceNumber = strtoupper(trim($text));

        /** @var WorkOrder|null $order */
        $order = WorkOrder::query()
            ->where('client_id', $client->id)
            ->where('invoice_number', $invoiceNumber)
            ->first();

        if (! $order) {
            $this->telegram->sendMessage(
                $chatId,
                "❌ لم يُعثر على طلب برقم <b>{$invoiceNumber}</b> في حسابك."
            );

            return response('ok', 200);
        }

        $statusMap = [
            'draft'     => '📝 مسودة',
            'pending'   => '⏳ في الانتظار',
            'confirmed' => '✅ مؤكد',
            'completed' => '🎉 مكتمل',
            'cancelled' => '❌ ملغى',
        ];

        $execMap = [
            'not_started' => 'لم يبدأ التنفيذ',
            'in_progress' => '⚙️ جارٍ التنفيذ',
            'completed'   => '✅ اكتمل التنفيذ',
        ];

        $status = $statusMap[$order->status] ?? $order->status;
        $exec   = $execMap[(string) ($order->execution_status ?? 'not_started')] ?? '';

        $date = Carbon::parse($order->created_at)->format('d/m/Y');

        $msg = "📦 <b>تفاصيل الطلب</b>\n\n"
            ."رقم الطلب: <b>{$order->invoice_number}</b>\n"
            ."التاريخ: {$date}\n"
            ."الحالة: {$status}\n"
            ."التنفيذ: {$exec}";

        if ($order->delivery_date) {
            $msg .= "\nموعد التسليم: ".$order->delivery_date->format('Y-m-d');
        }

        $this->telegram->sendMessage($chatId, $msg);

        return response('ok', 200);
    }

    private function handleOffers(string $chatId): Response
    {
        if (! TelegramSetting::isEnabled('offers')) {
            $this->telegram->sendMessage($chatId, '⛔ هذه الخدمة غير متاحة حالياً.');

            return response('ok', 200);
        }

        $offerContent = TelegramSetting::query()->where('key', 'offers')->value('offer_content');
        $offerContent = $offerContent ? trim((string) $offerContent) : '';

        if ($offerContent !== '') {
            $this->telegram->sendMessage($chatId, "🎁 <b>العروض الحالية</b>\n\n".$offerContent);
        } else {
            $this->telegram->sendMessage(
                $chatId,
                "🎁 <b>العروض الحالية</b>\n\n"
                ."لا توجد عروض متاحة في الوقت الحالي.\n"
                .'تابعنا للاطلاع على أحدث العروض! 🌟'
            );
        }

        return response('ok', 200);
    }

    private function handleProducts(string $chatId): Response
    {
        if (! TelegramSetting::isEnabled('products_list')) {
            $this->telegram->sendMessage($chatId, '⛔ هذه الخدمة غير متاحة حالياً.');

            return response('ok', 200);
        }

        $products = Product::query()
            ->orderBy('name')
            ->limit(80)
            ->get(['name']);

        if ($products->isEmpty()) {
            $this->telegram->sendMessage($chatId, 'لا توجد منتجات مضافة حالياً.');

            return response('ok', 200);
        }

        $titles = [];
        /** @var array<string, bool> $seenLower */
        $seenLower = [];
        foreach ($products as $product) {
            $t = trim((string) $product->name);
            if ($t === '') {
                continue;
            }
            $k = mb_strtolower($t, 'UTF-8');
            if (isset($seenLower[$k])) {
                continue;
            }
            $seenLower[$k] = true;
            $titles[]      = $t;
        }

        if ($titles === []) {
            $this->telegram->sendMessage($chatId, 'لا توجد منتجات مضافة حالياً.');

            return response('ok', 200);
        }

        $maxBodyChars = 3500;
        /** @var array<int, array<int, string>> $titleChunks */
        $titleChunks  = [];
        $currentChunk = [];
        $chunkChars   = 0;

        foreach ($titles as $title) {
            // +4 for bullet, spaces, newline; RLM per line
            $lineEstimate = mb_strlen($title, 'UTF-8') + 6;
            if ($chunkChars + $lineEstimate > $maxBodyChars && $currentChunk !== []) {
                $titleChunks[] = $currentChunk;
                $currentChunk  = [];
                $chunkChars    = 0;
            }

            $currentChunk[] = $title;
            $chunkChars += $lineEstimate;
        }

        if ($currentChunk !== []) {
            $titleChunks[] = $currentChunk;
        }

        // RLM: default paragraph direction RTL so bullets and Arabic/English names align like a normal list
        $rlm = "\u{200F}";

        foreach ($titleChunks as $chunkIdx => $chunk) {
            $lines = [];
            foreach ($chunk as $title) {
                $safe = htmlspecialchars($title, ENT_QUOTES | ENT_HTML5, 'UTF-8');
                // Bullet + name on one line; RLM keeps list visually RTL (bullet on the right in Arabic UI)
                $lines[] = $rlm.'• '.$safe;
            }

            $head = $chunkIdx === 0
                ? $rlm."🛍️ <b>المنتجات</b>"
                : $rlm.'🛍️ <i>(تتمة)</i>';

            $this->telegram->sendMessage(
                $chatId,
                $head."\n\n".implode("\n", $lines)
            );
        }

        return response('ok', 200);
    }

    private function handleBalance(string $chatId, Client $client): Response
    {
        if (! TelegramSetting::isEnabled('balance_check')) {
            $this->telegram->sendMessage($chatId, '⛔ هذه الخدمة غير متاحة حالياً.');

            return response('ok', 200);
        }

        $balance = number_format((float) $client->balance, 2);

        $msg = "💰 <b>رصيدك الحالي</b>\n\n"
            ."الاسم: {$client->name}\n"
            ."الرصيد: <b>{$balance} ج.م</b>";

        if ($client->expire_balance_date) {
            $msg .= "\nصلاحية الرصيد حتى: "
                .$client->expire_balance_date->format('Y-m-d');
        }

        $this->telegram->sendMessage($chatId, $msg);

        return response('ok', 200);
    }

    private function handlePaymentHistory(string $chatId, Client $client): Response
    {
        if (! TelegramSetting::isEnabled('payment_history')) {
            $this->telegram->sendMessage($chatId, '⛔ هذه الخدمة غير متاحة حالياً.');

            return response('ok', 200);
        }

        $logs = ClientBalanceLog::query()
            ->where('client_id', $client->id)
            ->orderByDesc('created_at')
            ->limit(5)
            ->get();

        if ($logs->isEmpty()) {
            $this->telegram->sendMessage($chatId, 'لا توجد معاملات مسجّلة بعد.');

            return response('ok', 200);
        }

        $msg = "📋 <b>آخر 5 معاملات</b>\n\n";

        foreach ($logs as $log) {
            $sign = (float) $log->amount_delta < 0 ? '🔴 -' : '🟢 +';

            $amount = number_format(abs((float) $log->amount_delta), 2);
            $date   = Carbon::parse($log->created_at)->format('d/m/Y');
            $msg   .= "{$sign}{$amount} ج.م — {$date}\n";

            if ($log->notes) {
                $msg .= '   ↳ '.$log->notes."\n";
            }
        }

        $msg .= "\nالرصيد الحالي: <b>".number_format((float) $client->balance, 2).' ج.م</b>';

        $this->telegram->sendMessage($chatId, $msg);

        return response('ok', 200);
    }

    private function handleUnlinkedUser(string $chatId, string $text): Response
    {
        if (str_starts_with($text, '/start')) {
            Cache::forget("telegram_link_pending_{$chatId}");
            $this->telegram->sendMessage(
                $chatId,
                "👋 أهلاً بك في بوت <b>دره</b>!\n\n"
                ."لتفعيل الميزات، أرسل رقم هاتفك المسجّل لدينا.\n"
                .'سنرسل بعد ذلك رمز تحقق مكوّناً من <b>6 أرقام</b> إلى بريدك الإلكتروني المسجّل.'."\n\n"
                .'مثال للهاتف: <code>01012345678</code>'
            );

            return response('ok', 200);
        }

        $pending = Cache::get("telegram_link_pending_{$chatId}");
        $digitsOnly = preg_replace('/\D/', '', $text);

        if (is_array($pending) && isset($pending['client_id'], $pending['otp_hash'])) {
            if (strlen($digitsOnly) >= 10) {
                Cache::forget("telegram_link_pending_{$chatId}");
            } elseif (strlen($digitsOnly) === 6) {
                return $this->handleTelegramLinkOtpAttempt($chatId, $digitsOnly, $pending);
            } else {
                $this->telegram->sendMessage(
                    $chatId,
                    '⌛ في انتظار رمز التحقق.'."\n"
                    .'أدخل الرمز المكوّن من <b>6 أرقام</b> المرسل إلى بريدك الإلكتروني.'."\n\n"
                    .'ولبدء خطوة التحقق من جديد برقم هاتف مختلف، أرسل الرقم كاملاً (١٠ أو ١١ رقماً).'
                );

                return response('ok', 200);
            }
        }

        $phone = $digitsOnly;

        if (strlen($phone) >= 10) {
            $withZero    = str_starts_with($phone, '0') ? $phone : ('0'.ltrim($phone, '0'));
            $withoutZero = ltrim($phone, '0');

            $found = Client::query()
                ->where(function ($q) use ($phone, $withZero, $withoutZero) {
                    $q->where('phone', $phone)
                        ->orWhere('mobile', $phone)
                        ->orWhere('phone', $withZero)
                        ->orWhere('mobile', $withZero)
                        ->orWhere('phone', $withoutZero)
                        ->orWhere('mobile', $withoutZero);
                })
                ->first();

            if ($found) {
                return $this->beginTelegramEmailOtpFlow($chatId, $found);
            }

            $this->telegram->sendMessage(
                $chatId,
                '❌ لم نجد حساباً بهذا الرقم.'."\n"
                .'تواصل معنا للمساعدة.'
            );
        } else {
            $this->telegram->sendMessage(
                $chatId,
                'أرسل رقم هاتفك للبدء.'."\n".'مثال: <code>01012345678</code>'
            );
        }

        return response('ok', 200);
    }

    /**
     * Send OTP by email and wait for inline verification before linking telegram_chat_id.
     */
    private function beginTelegramEmailOtpFlow(string $chatId, Client $client): Response
    {
        $email = trim((string) $client->email);

        if ($email === '' || ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $this->telegram->sendMessage(
                $chatId,
                '❌ لا يوجد بريد إلكتروني صالح مسجّل على حسابكم.'."\n"
                .'يرجى تحديث بريدكم لدى دره ثم المحاولة مجدداً، أو التواصل معنا للمساعدة.'
            );

            return response('ok', 200);
        }

        if (Cache::has("telegram_otp_cooldown_{$client->id}")) {
            $this->telegram->sendMessage(
                $chatId,
                '⏳ تم إرسال رمز للتو. يُرجى الانتظار حتى دقيقة قبل طلب رمز جديد.'
            );

            return response('ok', 200);
        }

        $otp = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        Cache::put(
            "telegram_link_pending_{$chatId}",
            [
                'client_id' => $client->id,
                'otp_hash'  => hash('sha256', $otp),
                'attempts'  => 0,
            ],
            now()->addMinutes(15)
        );

        Cache::put("telegram_otp_cooldown_{$client->id}", true, now()->addMinute());

        try {
            Mail::to($email)->queue(new TelegramLinkOtpMail($client, $otp));
        } catch (\Throwable $e) {
            Cache::forget("telegram_link_pending_{$chatId}");
            Cache::forget("telegram_otp_cooldown_{$client->id}");
            Log::warning('Telegram link OTP email failed', [
                'client_id' => $client->id,
                'message'   => $e->getMessage(),
            ]);
            $this->telegram->sendMessage(
                $chatId,
                '⚠️ تعذّر إرسال البريد الإلكتروني الآن. حاول مرة أخرى بعد قليل أو تواصل معنا.'
            );

            return response('ok', 200);
        }

        $masked = htmlspecialchars($this->maskEmailForTelegramDisplay($email), ENT_QUOTES | ENT_HTML5, 'UTF-8');

        $this->telegram->sendMessage(
            $chatId,
            "📧 أرسلنا رمز تحقق إلى بريدكم:\n<code>{$masked}</code>\n\n"
            .'أدخل الرمز هنا في المحادثة (٦ أرقام) خلال <b>15 دقيقة</b>.'
        );

        return response('ok', 200);
    }

    /**
     * @param  array{client_id:int, otp_hash:string, attempts?:int}  $pending
     */
    private function handleTelegramLinkOtpAttempt(string $chatId, string $otpDigits, array $pending): Response
    {
        $attempts = (int) ($pending['attempts'] ?? 0);

        if ($attempts >= 5) {
            Cache::forget("telegram_link_pending_{$chatId}");
            $this->telegram->sendMessage(
                $chatId,
                '⛔ تجاوزت عدد المحاولات المسموح به.'."\n"
                .'أعد إرسال رقم الهاتف للبدء من جديد.'
            );

            return response('ok', 200);
        }

        $actualHash = hash('sha256', $otpDigits);

        if (! hash_equals((string) $pending['otp_hash'], $actualHash)) {
            $pending['attempts'] = $attempts + 1;
            Cache::put(
                "telegram_link_pending_{$chatId}",
                $pending,
                now()->addMinutes(15)
            );

            $remaining = 5 - $pending['attempts'];
            $this->telegram->sendMessage(
                $chatId,
                "❌ الرمز غير صحيح.\nالمحاولات المتبقية: <b>{$remaining}</b>"
            );

            return response('ok', 200);
        }

        // Single-use: remove pending immediately so the same code cannot succeed twice (incl. double webhooks).
        $pulled = Cache::pull("telegram_link_pending_{$chatId}");
        if (! is_array($pulled)
            || (int) ($pulled['client_id'] ?? 0) !== (int) $pending['client_id']
            || ! hash_equals((string) $pulled['otp_hash'], $actualHash)
        ) {
            $this->telegram->sendMessage(
                $chatId,
                '⚠️ انتهت صلاحية هذا الرمز أو <b>تم استخدامه مسبقاً</b>.'."\n"
                .'أعد إرسال رقم الهاتف لطلب رمز جديد.'
            );

            return response('ok', 200);
        }

        /** @var Client|null $client */
        $client = Client::query()->find((int) $pending['client_id']);

        if (! $client) {
            $this->telegram->sendMessage(
                $chatId,
                '⚠️ تعذّر إتمام الربط. أعد إرسال رقم الهاتف لطلب رمز جديد.'
            );

            return response('ok', 200);
        }

        $client->update(['telegram_chat_id' => $chatId]);

        $safeName = htmlspecialchars((string) $client->name, ENT_QUOTES | ENT_HTML5, 'UTF-8');

        $this->telegram->sendMessage(
            $chatId,
            "✅ تم ربط حسابك بنجاح!\n"
            ."مرحباً <b>{$safeName}</b> 🎉\n\n"
            .'اختر من القائمة أدناه:'
        );
        $this->sendMainMenu($chatId);

        return response('ok', 200);
    }

    private function maskEmailForTelegramDisplay(string $email): string
    {
        $email = trim($email);
        $parts = explode('@', $email, 2);

        if (count($parts) !== 2 || $parts[1] === '') {
            return '***';
        }

        [$local, $domain] = $parts;

        $len = mb_strlen($local, 'UTF-8');

        if ($len <= 1) {
            $maskedLocal = '*';
        } elseif ($len <= 3) {
            $maskedLocal = mb_substr($local, 0, 1, 'UTF-8').str_repeat('*', max(1, $len - 1));
        } else {
            $maskedLocal = mb_substr($local, 0, 2, 'UTF-8')
                .str_repeat('*', max(2, $len - 4))
                .mb_substr($local, -2, null, 'UTF-8');
        }

        return $maskedLocal.'@'.$domain;
    }

    private function isTelegramLogoutRequest(string $text): bool
    {
        $lower = strtolower($text);

        return $lower === '/unlink'
            || $lower === '/logout'
            || $text === 'إلغاء الربط'
            || $text === self::BTN_LOGOUT;
    }

    private function unlinkTelegramClientSession(string $chatId, Client $client): Response
    {
        $client->update(['telegram_chat_id' => null]);
        Cache::forget("telegram_awaiting_order_{$chatId}");
        Cache::forget("telegram_link_pending_{$chatId}");

        $safeName = htmlspecialchars((string) $client->name, ENT_QUOTES | ENT_HTML5, 'UTF-8');

        $this->telegram->sendMessageAndRemoveKeyboard(
            $chatId,
            "✅ تم <b>تسجيل الخروج</b> من البوت، {$safeName}.\n\n"
            .'لم يعد هذا الجهاز مرتبطاً بحسابكم لدى دره.'."\n"
            .'للربط مجدداً: أرسل رقم الهاتف ثم أدخل رمز التحقق المرسل إلى بريدكم الإلكتروني.'
        );

        return response('ok', 200);
    }

    private function sendMainMenu(string $chatId): void
    {
        $buttons = [];

        if (TelegramSetting::isEnabled('balance_check')) {
            $buttons[] = ['text' => '💰 رصيدي'];
        }
        if (TelegramSetting::isEnabled('payment_history')) {
            $buttons[] = ['text' => '📋 سجل المعاملات'];
        }
        if (TelegramSetting::isEnabled('work_order_check')) {
            $buttons[] = ['text' => '📦 تتبع طلب'];
        }
        if (TelegramSetting::isEnabled('offers')) {
            $buttons[] = ['text' => '🎁 العروض'];
        }
        if (TelegramSetting::isEnabled('products_list')) {
            $buttons[] = ['text' => '🛍️ المنتجات'];
        }

        $buttons[] = ['text' => self::BTN_BOT_SETTINGS];
        $buttons[] = ['text' => 'القائمة'];
        $buttons[] = ['text' => self::BTN_LOGOUT];

        $keyboard = array_chunk($buttons, 2);

        $this->telegram->sendMessageWithReplyKeyboard($chatId, 'اختر الخدمة المطلوبة:', $keyboard);
    }

    /**
     * Map reply-keyboard labels for notification prefs to persisted mode keys.
     */
    private function mapNotifySettingsButton(string $text): ?string
    {
        return match ($text) {
            self::BTN_NOTIFY_DETAILED => Client::TELEGRAM_NOTIFY_DETAILED,
            self::BTN_NOTIFY_START_END => Client::TELEGRAM_NOTIFY_START_END,
            self::BTN_NOTIFY_OFF => Client::TELEGRAM_NOTIFY_OFF,
            default => null,
        };
    }

    /**
     * Show second-level keyboard so the client chooses notification behaviour for work-order updates.
     */
    private function handleTelegramNotifySettingsPrompt(string $chatId, Client $client): Response
    {
        $current = match ($client->telegram_notify_mode ?? Client::TELEGRAM_NOTIFY_DETAILED) {
            Client::TELEGRAM_NOTIFY_START_END => 'وضعك الحالي: بداية ونهاية فقط (بدون تنبيه «جاري العمل»).',
            Client::TELEGRAM_NOTIFY_OFF => 'وضعك الحالي: إيقاف جميع تنبيهات الطلب.',
            default => 'وضعك الحالي: تتبّع تفصيلي لجميع المراحل.',
        };

        $text = "⚙️ <b>إعدادات التنبيهات</b>\n\n"
            .$current."\n\n"
            .'اضغط الخيار المناسب:';

        $keyboard = [
            [['text' => self::BTN_NOTIFY_DETAILED]],
            [['text' => self::BTN_NOTIFY_START_END]],
            [['text' => self::BTN_NOTIFY_OFF]],
            [['text' => self::BTN_NOTIFY_BACK]],
        ];

        $this->telegram->sendMessageWithReplyKeyboard($chatId, $text, $keyboard);

        return response('ok', 200);
    }

    private function handleTelegramNotifyModeSave(string $chatId, Client $client, string $mode): Response
    {
        $client->update(['telegram_notify_mode' => $mode]);

        $ack = match ($mode) {
            Client::TELEGRAM_NOTIFY_START_END => '✅ تم ضبط التنبيهات: <b>بداية ونهاية فقط</b> (بدون رسالة مرحلة «جاري العمل»).',
            Client::TELEGRAM_NOTIFY_OFF => '✅ تم <b>إيقاف</b> تنبيهات تتبع الطلب على Telegram.',
            default => '✅ تم ضبط التنبيهات: <b>تتبع تفصيلي</b> لجميع مراحل تنفيذ الطلب.',
        };

        $this->telegram->sendMessage($chatId, $ack);
        $this->sendMainMenu($chatId);

        return response('ok', 200);
    }
}
