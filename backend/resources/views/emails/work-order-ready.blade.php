@php
    $items = $workOrder->relationLoaded('workOrderItems')
        ? $workOrder->workOrderItems
        : collect();
    $primaryItem = $items->where('is_collector', false)->sortBy('sort_order')->first();
    $productLabel = $primaryItem->item_name ?? '—';
    $readyDate = now()->format('d/m/Y');
@endphp
@extends('emails.layout')
@section('title', 'طلبك جاهز للاستلام')
@section('bg', '#EBF7F0')
@section('card_border', '#C3E8D4')
@section('footer_border', '#E5F5EC')

@section('hero')
<tr>
  <td style="background:#0A7A4B;padding:36px 36px 32px;text-align:center">
    <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
      <table cellpadding="0" cellspacing="0" align="center" style="margin:0 auto"><tr><td align="center"
        style="width:88px;height:88px;border-radius:50%;background:rgba(255,255,255,0.14);border:2px solid rgba(255,255,255,0.35);line-height:88px;text-align:center;font-size:34px">
        📦
      </td></tr></table>
      <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:18px"><tr><td align="center">
        <p style="color:#ffffff;font-size:21px;font-weight:bold;margin:0 0 8px;line-height:1.35">طلبك جاهز للاستلام</p>
        <p style="color:rgba(255,255,255,0.85);font-size:13px;margin:0;line-height:1.55">يمكنك زيارتنا لاستلام طلبك في أقرب وقت مناسب لك</p>
      </td></tr></table>
    </td></tr></table>
  </td>
</tr>
@endsection

@section('body')
<p style="color:#888888;font-size:13px;margin:0 0 4px;line-height:1.5">عزيزي العميل،</p>
<p style="color:#1a1a2e;font-size:18px;font-weight:bold;margin:0 0 14px;line-height:1.4">{{ optional($workOrder->client)->name ?? 'العميل الكريم' }}</p>
<p style="color:#666666;font-size:14px;line-height:1.75;margin:0 0 22px">
  تم الانتهاء من إعداد طلبك وهو الآن متاح للاستلام من مقرنا. يسعدنا خدمتك في أي وقت خلال ساعات العمل.
</p>

<table width="100%" cellpadding="0" cellspacing="0" style="background:#EDFBF3;border:1px solid #A7F3D0;border-radius:12px;margin:0 0 22px">
  <tr>
    <td style="padding:0">
      <table width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td style="padding:12px 18px;background:rgba(16,185,129,0.12);border-bottom:1px solid #A7F3D0">
            <table width="100%" cellpadding="0" cellspacing="0"><tr>
              <td style="font-size:14px;color:#047857;font-weight:bold;line-height:1.45;text-align:right">✓ جاهز للاستلام</td>
            </tr></table>
          </td>
        </tr>
      </table>
      <table width="100%" cellpadding="0" cellspacing="0" style="padding:16px 18px 18px">
        <tr>
          <td style="font-size:12px;color:#6B7280;padding:6px 0;border-bottom:1px solid #D1FAE5;line-height:1.45;width:44%">رقم الأمر</td>
          <td style="font-size:13px;color:#064E3B;font-weight:bold;text-align:left;padding:6px 0;border-bottom:1px solid #D1FAE5;line-height:1.45">{{ $workOrder->invoice_number }}</td>
        </tr>
        <tr>
          <td style="font-size:12px;color:#6B7280;padding:6px 0;border-bottom:1px solid #D1FAE5;line-height:1.45;vertical-align:top">المنتج</td>
          <td style="font-size:13px;color:#064E3B;font-weight:bold;text-align:left;padding:6px 0;border-bottom:1px solid #D1FAE5;line-height:1.45">{{ $productLabel }}</td>
        </tr>
        <tr>
          <td style="font-size:12px;color:#6B7280;padding:6px 0;line-height:1.45">تاريخ الجاهزية</td>
          <td style="font-size:13px;color:#064E3B;font-weight:bold;text-align:left;padding:6px 0;line-height:1.45">{{ $readyDate }}</td>
        </tr>
      </table>
    </td>
  </tr>
</table>

<table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px">
  <tr>
    <td width="49%" valign="top" style="background:#F8FFFB;border:1px solid #BBF7D0;border-radius:10px;padding:16px">
      <p style="margin:0 0 10px;font-size:11px;color:#047857;font-weight:bold;letter-spacing:0.5px;line-height:1.4;text-transform:uppercase">موقع الاستلام</p>
      <p style="margin:0;font-size:13px;color:#374151;line-height:1.65">{{ config('company.address') }}</p>
    </td>
    <td width="2%" style="font-size:1px;line-height:1px">&nbsp;</td>
    <td width="49%" valign="top" style="background:#F8FFFB;border:1px solid #BBF7D0;border-radius:10px;padding:16px">
      <p style="margin:0 0 10px;font-size:11px;color:#047857;font-weight:bold;letter-spacing:0.5px;line-height:1.4;text-transform:uppercase">ساعات العمل</p>
      <p style="margin:0;font-size:13px;color:#374151;line-height:1.65">من السبت إلى الخميس<br/>٩ صباحاً – ٦ مساءً</p>
    </td>
  </tr>
</table>

<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:0 0 18px">
  <a href="{{ rtrim(config('app.url'), '/') }}"
     style="display:inline-block;background:#0A7A4B;color:#ffffff;text-decoration:none;padding:13px 36px;border-radius:8px;font-size:14px;font-weight:bold;line-height:1.4">
    تأكيد زيارتنا
  </a>
</td></tr></table>

<table width="100%" cellpadding="0" cellspacing="0" style="background:#FFF7ED;border:1px solid #FED7AA;border-radius:10px;margin:0">
  <tr><td style="padding:14px 16px">
    <p style="margin:0;font-size:13px;color:#C2410C;line-height:1.65;font-weight:bold;text-align:center">
      يُرجى إحضار رقم الأمر أو هذا الإيميل عند الاستلام
    </p>
  </td></tr>
</table>
@endsection
