@extends('emails.layout')
@section('title', 'أهلاً وسهلاً بك في دره')
@section('bg', '#F4F0FB')
@section('card_border', '#E0D9F7')
@section('footer_border', '#EDE6FC')

@section('hero')
<tr>
  <td style="background:#5534A5;padding:36px 36px 32px;text-align:center">
    <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
      <table cellpadding="0" cellspacing="0" align="center" style="margin:0 auto"><tr><td align="center"
        style="width:76px;height:76px;border-radius:50%;background:rgba(255,255,255,0.12);border:1.5px solid rgba(255,255,255,0.28);line-height:76px;text-align:center;font-size:32px">
        🎊
      </td></tr></table>
      <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px"><tr><td align="center">
        <p style="color:#ffffff;font-size:22px;font-weight:bold;margin:0 0 8px;line-height:1.3">أهلاً وسهلاً بك!</p>
        <p style="color:rgba(255,255,255,0.8);font-size:13px;margin:0;line-height:1.5">يسعدنا انضمامك إلى عائلة دره</p>
      </td></tr></table>
    </td></tr></table>
  </td>
</tr>
@endsection

@section('body')
<p style="color:#888888;font-size:13px;margin:0 0 4px">عزيزي العميل،</p>
<p style="color:#1a1a2e;font-size:18px;font-weight:bold;margin:0 0 16px;line-height:1.4">{{ $client->name }}</p>
<p style="color:#666666;font-size:14px;line-height:1.75;margin:0">
  تم إنشاء حسابك بنجاح لدى <strong style="color:{{ config('company.color') }}">دره</strong>.
  نحن هنا لنقدم لك أفضل خدمات الطباعة والإنتاج بجودة لا مثيل لها.
</p>

<table width="100%" cellpadding="0" cellspacing="0"
       style="background:#F5F0FE;border:1px solid #DDD0FB;border-radius:10px;margin:20px 0">
  <tr><td style="padding:20px">
    <p style="font-size:11px;color:#7B5EA7;font-weight:bold;letter-spacing:0.6px;
              text-transform:uppercase;margin:0 0 14px;line-height:1.4">بيانات حسابك</p>
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="font-size:13px;color:#7B5EA7;padding:5px 0;border-bottom:1px solid #EDE6FC;line-height:1.5">رقم العميل</td>
        <td style="font-size:13px;color:{{ config('company.color') }};font-weight:bold;text-align:left;
                   padding:5px 0;border-bottom:1px solid #EDE6FC;line-height:1.5">
          #CLT-{{ str_pad((string) $client->id, 4, '0', STR_PAD_LEFT) }}
        </td>
      </tr>
      <tr>
        <td style="font-size:13px;color:#7B5EA7;padding:5px 0;border-bottom:1px solid #EDE6FC;line-height:1.5">نوع الحساب</td>
        <td style="font-size:13px;color:#5534A5;font-weight:bold;text-align:left;
                   padding:5px 0;border-bottom:1px solid #EDE6FC;line-height:1.5">
          @if(($client->commerce_type ?? 'individual') === 'press') مطبعة
          @else فردي @endif
        </td>
      </tr>
      <tr>
        <td style="font-size:13px;color:#7B5EA7;padding:5px 0;line-height:1.5">تاريخ الإنشاء</td>
        <td style="font-size:13px;color:{{ config('company.color') }};font-weight:bold;text-align:left;padding:5px 0;line-height:1.5">
          {{ $client->created_at->format('d/m/Y') }}
        </td>
      </tr>
    </table>
  </td></tr>
</table>

<table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px">
  <tr>
    <td width="32%" style="text-align:center;background:#F9F7FF;border-radius:10px;
                            border:1px solid #EDE6FC;padding:16px 8px">
      <p style="font-size:22px;margin:0 0 8px;line-height:1">🖨️</p>
      <p style="font-size:12px;color:#666666;margin:0;line-height:1.4">طباعة احترافية</p>
    </td>
    <td width="2%" style="font-size:1px;line-height:1px">&nbsp;</td>
    <td width="32%" style="text-align:center;background:#F9F7FF;border-radius:10px;
                            border:1px solid #EDE6FC;padding:16px 8px">
      <p style="font-size:22px;margin:0 0 8px;line-height:1">⚡</p>
      <p style="font-size:12px;color:#666666;margin:0;line-height:1.4">تسليم سريع</p>
    </td>
    <td width="2%" style="font-size:1px;line-height:1px">&nbsp;</td>
    <td width="32%" style="text-align:center;background:#F9F7FF;border-radius:10px;
                            border:1px solid #EDE6FC;padding:16px 8px">
      <p style="font-size:22px;margin:0 0 8px;line-height:1">💬</p>
      <p style="font-size:12px;color:#666666;margin:0;line-height:1.4">دعم مستمر</p>
    </td>
  </tr>
</table>

<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
  <a href="{{ rtrim(config('app.url'), '/') }}"
     style="display:inline-block;background:#5534A5;color:#ffffff;
            text-decoration:none;padding:13px 32px;border-radius:8px;
            font-size:14px;font-weight:bold;line-height:1.4">
    ابدأ طلبك الأول
  </a>
</td></tr></table>
@endsection
