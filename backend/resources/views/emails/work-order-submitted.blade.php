@extends('emails.layout')
@section('title', 'تم استلام فاتورتك — دره')
@section('bg', '#F4F0FB')
@section('card_border', '#E0D9F7')
@section('footer_border', '#EDE6FC')

@section('hero')
<tr>
  <td style="background:#5534A5;padding:28px 36px;text-align:center">
    <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
      <p style="margin:0 0 8px;font-size:18px;color:#ffffff;font-weight:bold;line-height:1.4">تم حفظ الفاتورة</p>
      <p style="margin:0;font-size:13px;color:rgba(255,255,255,0.85);line-height:1.55">شكراً لثقتكم بدره</p>
    </td></tr></table>
  </td>
</tr>
@endsection

@section('body')
<p style="color:#888888;font-size:13px;margin:0 0 6px;line-height:1.5">عزيزي العميل،</p>
<p style="color:#1a1a2e;font-size:17px;font-weight:bold;margin:0 0 14px;line-height:1.4">{{ optional($workOrder->client)->name ?? 'العميل الكريم' }}</p>
<p style="color:#555555;font-size:14px;line-height:1.75;margin:0 0 18px">
  تم تسجيل طلبكم لدينا بنجاح. رقم الفاتورة:
  <strong style="color:{{ config('company.color') }}">{{ $workOrder->invoice_number }}</strong>
</p>

@if($hasPdfAttachment)
<table width="100%" cellpadding="0" cellspacing="0" style="background:#EDFBF3;border:1px solid #A7F3D0;border-radius:10px;margin:0 0 18px">
  <tr><td style="padding:14px 16px">
    <p style="margin:0;font-size:13px;color:#065F46;line-height:1.65;text-align:center;font-weight:bold">
      نُرفِق مع هذا البريد ملف PDF للفاتورة كما تم استلامه.
    </p>
  </td></tr>
</table>
@else
<table width="100%" cellpadding="0" cellspacing="0" style="background:#F9F7FF;border:1px solid #EDE6FC;border-radius:10px;margin:0 0 18px">
  <tr><td style="padding:14px 16px">
    <p style="margin:0;font-size:12px;color:#666666;line-height:1.65;text-align:center">
      لم يُرفَع ملف PDF مع هذا الطلب؛ يمكنكم مراجعة التفاصيل لدينا أو طلب نسخة عبر التواصل معنا.
    </p>
  </td></tr>
</table>
@endif

<table width="100%" cellpadding="0" cellspacing="0"
       style="background:#F5F0FE;border:1px solid #DDD0FB;border-radius:10px;margin:0">
  <tr><td style="padding:16px 18px">
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="font-size:12px;color:#7B5EA7;padding:5px 0;line-height:1.45">إجمالي الفاتورة</td>
        <td style="font-size:14px;color:{{ config('company.color') }};font-weight:bold;text-align:left;padding:5px 0;line-height:1.45">{{ number_format((float) ($workOrder->total ?? 0), 2) }}</td>
      </tr>
      @if($workOrder->delivery_date)
      <tr>
        <td style="font-size:12px;color:#7B5EA7;padding:5px 0;border-top:1px solid #EDE6FC;line-height:1.45">موعد التسليم</td>
        <td style="font-size:13px;color:{{ config('company.color') }};font-weight:bold;text-align:left;padding:5px 0;border-top:1px solid #EDE6FC;line-height:1.45">{{ $workOrder->delivery_date->format('d/m/Y') }}</td>
      </tr>
      @endif
    </table>
  </td></tr>
</table>
@endsection
