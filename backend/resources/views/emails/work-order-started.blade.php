@php
    $items = $workOrder->relationLoaded('workOrderItems')
        ? $workOrder->workOrderItems
        : collect();
    $primaryItem = $items->where('is_collector', false)->sortBy('sort_order')->first();
    $productLabel = $primaryItem->item_name ?? '—';
    $steps = $workOrder->relationLoaded('productionSteps')
        ? $workOrder->productionSteps->sortBy('step_order')->values()
        : collect();
    $stepLabels = [];
    foreach ($steps->take(3) as $s) {
        $stepLabels[] = (string) ($s->step_name ?? '');
    }
    while (count($stepLabels) < 3) {
        $defaults = ['مرحلة الطباعة', 'مرحلة التغليف', 'مرحلة التجميع النهائي'];
        $stepLabels[] = $defaults[count($stepLabels)] ?? 'خطوة إنتاج';
    }
@endphp
@extends('emails.layout')
@section('title', 'طلبك في الإنتاج الآن')
@section('bg', '#EAF0FB')
@section('card_border', '#D0E2F7')
@section('footer_border', '#E5EEF9')

@section('hero')
<tr>
  <td style="background:#0F4FA3;padding:32px 36px">
    <table width="100%" cellpadding="0" cellspacing="0"><tr>
      <td width="80" valign="middle">
        <table cellpadding="0" cellspacing="0"><tr><td align="center"
          style="width:64px;height:64px;border-radius:50%;background:rgba(255,255,255,0.13);border:1.5px solid rgba(255,255,255,0.28);line-height:64px;text-align:center;font-size:28px;color:#ffffff">
          ▶
        </td></tr></table>
      </td>
      <td valign="middle" style="padding-right:16px">
        <p style="color:rgba(255,255,255,0.7);font-size:11px;margin:0 0 5px;
                  text-transform:uppercase;letter-spacing:0.7px;line-height:1.4">بدأ التنفيذ</p>
        <p style="color:#ffffff;font-size:20px;font-weight:bold;margin:0 0 5px;line-height:1.35">
          طلبك في الإنتاج الآن
        </p>
        <p style="color:rgba(255,255,255,0.75);font-size:13px;margin:0;line-height:1.5">
          فريقنا يعمل على إنجازه بأعلى جودة
        </p>
      </td>
    </tr></table>
  </td>
</tr>
@endsection

@section('body')
<p style="color:#888888;font-size:13px;margin:0 0 4px;line-height:1.5">عزيزي العميل،</p>
<p style="color:#1a1a2e;font-size:18px;font-weight:bold;margin:0 0 14px;line-height:1.4">{{ optional($workOrder->client)->name ?? 'العميل الكريم' }}</p>
<p style="color:#666666;font-size:14px;line-height:1.75;margin:0 0 20px">
  نود إبلاغك أننا بدأنا العمل على طلبك، وسنوافيك بالتحديثات عند اكتمال مراحل الإنتاج.
</p>

<table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #E5EEF9;border-radius:10px;overflow:hidden;margin:0 0 22px">
  <tr>
    <td colspan="2" style="background:#F0F6FF;padding:12px 16px;font-size:12px;color:#0F4FA3;font-weight:bold;line-height:1.4;text-align:right">
      تفاصيل الطلب
    </td>
  </tr>
  <tr>
    <td style="font-size:13px;color:#64748B;padding:10px 16px;border-top:1px solid #E5EEF9;line-height:1.5;width:42%">رقم الفاتورة</td>
    <td style="font-size:13px;color:#0F172A;font-weight:bold;text-align:left;padding:10px 16px;border-top:1px solid #E5EEF9;line-height:1.5">{{ $workOrder->invoice_number }}</td>
  </tr>
  <tr>
    <td style="font-size:13px;color:#64748B;padding:10px 16px;border-top:1px solid #E5EEF9;line-height:1.5">تاريخ الإنشاء</td>
    <td style="font-size:13px;color:#0F172A;font-weight:bold;text-align:left;padding:10px 16px;border-top:1px solid #E5EEF9;line-height:1.5">{{ $workOrder->created_at->format('d/m/Y') }}</td>
  </tr>
  @if($workOrder->delivery_date)
  <tr>
    <td style="font-size:13px;color:#64748B;padding:10px 16px;border-top:1px solid #E5EEF9;line-height:1.5">موعد التسليم</td>
    <td style="font-size:13px;color:#0F172A;font-weight:bold;text-align:left;padding:10px 16px;border-top:1px solid #E5EEF9;line-height:1.5">{{ $workOrder->delivery_date->format('d/m/Y') }}</td>
  </tr>
  @endif
  <tr>
    <td style="font-size:13px;color:#64748B;padding:10px 16px;border-top:1px solid #E5EEF9;line-height:1.5;vertical-align:top">المنتج</td>
    <td style="font-size:13px;color:#0F172A;font-weight:bold;text-align:left;padding:10px 16px;border-top:1px solid #E5EEF9;line-height:1.5">{{ $productLabel }}</td>
  </tr>
  @if($workOrder->notes)
  <tr>
    <td style="font-size:13px;color:#64748B;padding:10px 16px;border-top:1px solid #E5EEF9;line-height:1.5;vertical-align:top">ملاحظات</td>
    <td style="font-size:13px;color:#0F172A;text-align:left;padding:10px 16px;border-top:1px solid #E5EEF9;line-height:1.6">{{ $workOrder->notes }}</td>
  </tr>
  @endif
</table>

<table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px">
  <tr>
    <td style="font-size:12px;color:#0F4FA3;font-weight:bold;margin:0;padding:0 0 10px;line-height:1.4">مسار الإنتاج</td>
  </tr>
  <tr>
    <td style="background:#F8FAFF;border:1px solid #BFDBFE;border-radius:10px;padding:14px 16px">
      <table width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td style="padding:8px 0;border-bottom:1px solid #E5EEF9">
            <table width="100%" cellpadding="0" cellspacing="0"><tr>
              <td width="36" valign="middle" style="font-size:18px;line-height:1">●</td>
              <td valign="middle" style="font-size:13px;color:#5534A5;font-weight:bold;line-height:1.5">{{ $stepLabels[0] }}</td>
              <td valign="middle" style="font-size:11px;color:#5534A5;text-align:left;line-height:1.4">قيد التنفيذ</td>
            </tr></table>
          </td>
        </tr>
        <tr>
          <td style="padding:8px 0;border-bottom:1px solid #E5EEF9">
            <table width="100%" cellpadding="0" cellspacing="0"><tr>
              <td width="36" valign="middle" style="font-size:16px;line-height:1;color:#CBD5E1">○</td>
              <td valign="middle" style="font-size:13px;color:#94A3B8;line-height:1.5">{{ $stepLabels[1] }}</td>
              <td valign="middle" style="font-size:11px;color:#94A3B8;text-align:left;line-height:1.4">بالانتظار</td>
            </tr></table>
          </td>
        </tr>
        <tr>
          <td style="padding:8px 0">
            <table width="100%" cellpadding="0" cellspacing="0"><tr>
              <td width="36" valign="middle" style="font-size:16px;line-height:1;color:#CBD5E1">○</td>
              <td valign="middle" style="font-size:13px;color:#94A3B8;line-height:1.5">{{ $stepLabels[2] }}</td>
              <td valign="middle" style="font-size:11px;color:#94A3B8;text-align:left;line-height:1.4">بالانتظار</td>
            </tr></table>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>

<table width="100%" cellpadding="0" cellspacing="0" style="background:#EBF4FF;border:1px solid #BFDBFE;border-radius:10px;margin:0">
  <tr><td style="padding:14px 16px">
    <p style="margin:0 0 6px;font-size:13px;color:#0F4FA3;font-weight:bold;line-height:1.45">تابع تنبيهات Telegram</p>
    <p style="margin:0;font-size:12px;color:#1E40AF;line-height:1.65">
      إذا كنت مشتركاً في تنبيهات الطلبات على تيليجرام، ستصلك رسائل تلقائية عند تحدُّث حالة طلبك.
    </p>
  </td></tr>
</table>
@endsection
