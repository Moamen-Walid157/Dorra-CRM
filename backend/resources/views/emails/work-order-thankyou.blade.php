@php
    $items = $workOrder->relationLoaded('workOrderItems')
        ? $workOrder->workOrderItems
        : collect();
    $primaryItem = $items->where('is_collector', false)->sortBy('sort_order')->first();
    $productLabel = $primaryItem->item_name ?? '—';
    $deliveredDate = $workOrder->delivery_handoff_scanned_at
        ? $workOrder->delivery_handoff_scanned_at->format('d/m/Y')
        : ($workOrder->delivery_date ? $workOrder->delivery_date->format('d/m/Y') : now()->format('d/m/Y'));
    $totalFormatted = number_format((float) ($workOrder->total ?? 0), 2);
    $newOrderUrl = rtrim(config('app.url'), '/');
    $contactMailto = 'mailto:' . config('company.email');
@endphp
@extends('emails.layout')
@section('title', 'شكراً لثقتك بدره')
@section('bg', '#F4F0FB')
@section('card_border', '#E0D9F7')
@section('footer_border', '#EDE6FC')

@section('hero')
<tr>
  <td style="background:{{ config('company.color') }};padding:28px 36px 36px;text-align:center">
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid rgba(255,255,255,0.35)">
      <tr><td style="padding:26px 22px;text-align:center">
        <table cellpadding="0" cellspacing="0" align="center" style="margin:0 auto 12px"><tr><td align="center"
          style="width:52px;height:52px;border-radius:50%;background:#F5F0FE;line-height:52px;text-align:center;font-size:22px;color:{{ config('company.color') }};font-weight:bold">
          ★
        </td></tr></table>
        <p style="margin:0 0 8px;font-size:19px;color:#1a1a2e;font-weight:bold;line-height:1.35">شكراً لاختيارك دره</p>
        <p style="margin:0;font-size:13px;color:#64748B;line-height:1.55">نتمنى أن تكون تجربتك معنا على مستوى تطلعاتك</p>
      </td></tr>
    </table>
  </td>
</tr>
@endsection

@section('body')
<p style="color:#888888;font-size:13px;margin:0 0 4px;line-height:1.5">عزيزي العميل،</p>
<p style="color:#1a1a2e;font-size:18px;font-weight:bold;margin:0 0 14px;line-height:1.4">{{ optional($workOrder->client)->name ?? 'العميل الكريم' }}</p>
<p style="color:#666666;font-size:14px;line-height:1.75;margin:0 0 22px">
  تم تأكيد تسليم طلبك بنجاح. نقدّر ثقتك بنا، ونسعد بخدمتك في مشاريعك القادمة.
</p>

<table width="100%" cellpadding="0" cellspacing="0" style="background:#F5F0FE;border:1px solid #DDD0FB;border-radius:12px;margin:0 0 24px">
  <tr><td style="padding:18px 20px">
    <p style="font-size:11px;color:#7B5EA7;font-weight:bold;letter-spacing:0.55px;text-transform:uppercase;margin:0 0 14px;line-height:1.4">ملخص الطلب</p>
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="font-size:13px;color:#7B5EA7;padding:6px 0;border-bottom:1px solid #EDE6FC;line-height:1.45">رقم الفاتورة</td>
        <td style="font-size:13px;color:{{ config('company.color') }};font-weight:bold;text-align:left;padding:6px 0;border-bottom:1px solid #EDE6FC;line-height:1.45">{{ $workOrder->invoice_number }}</td>
      </tr>
      <tr>
        <td style="font-size:13px;color:#7B5EA7;padding:6px 0;border-bottom:1px solid #EDE6FC;line-height:1.45;vertical-align:top">المنتج</td>
        <td style="font-size:13px;color:{{ config('company.color') }};font-weight:bold;text-align:left;padding:6px 0;border-bottom:1px solid #EDE6FC;line-height:1.45">{{ $productLabel }}</td>
      </tr>
      <tr>
        <td style="font-size:13px;color:#7B5EA7;padding:6px 0;border-bottom:1px solid #EDE6FC;line-height:1.45">تاريخ التسليم</td>
        <td style="font-size:13px;color:{{ config('company.color') }};font-weight:bold;text-align:left;padding:6px 0;border-bottom:1px solid #EDE6FC;line-height:1.45">{{ $deliveredDate }}</td>
      </tr>
      <tr>
        <td style="font-size:13px;color:#7B5EA7;padding:8px 0 0;line-height:1.45">الإجمالي</td>
        <td style="font-size:15px;color:#5534A5;font-weight:bold;text-align:left;padding:8px 0 0;line-height:1.45">{{ $totalFormatted }}</td>
      </tr>
    </table>
  </td></tr>
</table>

<table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px"><tr><td style="height:1px;background:#F0E8FF;line-height:1px;font-size:1px">&nbsp;</td></tr></table>

<table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px"><tr><td align="center">
  <p style="margin:0 0 14px;font-size:15px;color:#312E81;font-weight:bold;line-height:1.45;text-align:center">كيف تقيّم تجربتك معنا؟</p>
  <table cellpadding="0" cellspacing="0" align="center" style="margin:0 auto"><tr>
    @foreach (range(1, 5) as $i)
    <td style="padding:0 5px">
      <table cellpadding="0" cellspacing="0"><tr><td align="center"
        style="width:34px;height:34px;border-radius:50%;border:1px solid #DDD0FB;background:#FAF8FF;line-height:34px;text-align:center;font-size:16px;color:#A78BFA">
        ★
      </td></tr></table>
    </td>
    @endforeach
  </tr></table>
</td></tr></table>

<table width="100%" cellpadding="0" cellspacing="0"><tr>
  <td width="49%" align="center" valign="middle">
    <a href="{{ $orderPublicUrl !== '' ? $orderPublicUrl : $newOrderUrl }}"
       style="display:inline-block;background:#5534A5;color:#ffffff;text-decoration:none;padding:12px 10px;border-radius:8px;font-size:13px;font-weight:bold;line-height:1.35;width:90%;max-width:220px;text-align:center">
      طلب جديد
    </a>
  </td>
  <td width="2%" style="font-size:1px;line-height:1px">&nbsp;</td>
  <td width="49%" align="center" valign="middle">
    <a href="{{ $contactMailto }}"
       style="display:inline-block;background:#ffffff;color:#5534A5;text-decoration:none;padding:11px 10px;border-radius:8px;font-size:13px;font-weight:bold;line-height:1.35;width:90%;max-width:220px;text-align:center;border:2px solid #5534A5">
      تواصل معنا
    </a>
  </td>
</tr></table>

<table width="100%" cellpadding="0" cellspacing="0" style="margin-top:26px"><tr><td align="center">
  <p style="margin:0;font-size:13px;color:#6B7280;line-height:1.75;text-align:center">
    نتمنى لك دوام التوفيق ونسعد بخدمتك دائماً
  </p>
</td></tr></table>
@endsection
