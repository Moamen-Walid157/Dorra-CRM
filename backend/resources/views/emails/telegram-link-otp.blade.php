@extends('emails.layout')
@section('title', 'رمز التحقق — دره')
@section('bg', '#F4F0FB')
@section('card_border', '#E0D9F7')
@section('footer_border', '#EDE6FC')

@section('hero')
<tr>
  <td style="background:#5534A5;padding:28px 36px;text-align:center">
    <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
      <p style="margin:0 0 8px;font-size:18px;color:#ffffff;font-weight:bold;line-height:1.4">رمز التحقق</p>
      <p style="margin:0;font-size:13px;color:rgba(255,255,255,0.85);line-height:1.55">ربط حساب Telegram بخدمات دره</p>
    </td></tr></table>
  </td>
</tr>
@endsection

@section('body')
<p style="color:#888888;font-size:13px;margin:0 0 6px;line-height:1.5">مرحباً {{ $client->name }}،</p>
<p style="color:#444444;font-size:14px;line-height:1.75;margin:0 0 22px">
  لقد طلب أحدهم ربط هذه المحادثة على Telegram بحسابكم لدينا. إذا كنت أنت من بدأ هذا الطلب، فاستخدم الرمز التالي في البوت خلال <strong style="color:{{ config('company.color') }}">15 دقيقة</strong>.
  يعمل كل رمز <strong style="color:{{ config('company.color') }}">مرة واحدة فقط</strong>؛ بعد نجاح الربط لن يُقبل نفس الرمز مجدداً.
</p>

<table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px">
  <tr><td align="center">
    <table cellpadding="0" cellspacing="0" align="center" style="margin:0 auto;background:#F5F0FE;border:2px dashed #DDD0FB;border-radius:12px">
      <tr><td style="padding:22px 36px;text-align:center">
        <p style="margin:0;font-size:34px;font-weight:bold;letter-spacing:10px;color:{{ config('company.color') }};font-family:Consolas,Menlo,Monaco,'Courier New',monospace;line-height:1.2;direction:ltr">{{ $otpCode }}</p>
      </td></tr>
    </table>
  </td></tr>
</table>

<table width="100%" cellpadding="0" cellspacing="0" style="background:#FFF7ED;border:1px solid #FED7AA;border-radius:10px;margin:0">
  <tr><td style="padding:14px 16px">
    <p style="margin:0;font-size:12px;color:#C2410C;line-height:1.65;text-align:center;font-weight:bold">
      لم تطلب هذا؟ تجاهل هذا البريد ولن يُربط أي حساب.
    </p>
  </td></tr>
</table>
@endsection
