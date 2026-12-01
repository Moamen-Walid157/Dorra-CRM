<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="utf-8">
    <style>
        body { font-family: DejaVu Sans, sans-serif; font-size: 12px; color: #1e1a2e; }
        h1 { color: #4e2775; font-size: 20px; margin-bottom: 4px; }
        .muted { color: #666; }
        table { width: 100%; border-collapse: collapse; margin-top: 16px; }
        td { padding: 6px 0; }
        .line { border-top: 1px solid #ccc; margin-top: 28px; padding-top: 8px; }
        .sign { display: inline-block; width: 45%; margin-top: 36px; }
    </style>
</head>
<body>
    <h1>{{ $title }}</h1>
    <div class="muted">Dorra — طباعة وتغليف</div>
    <table>
        <tr><td>الرقم</td><td>{{ $number }}</td></tr>
        <tr><td>التاريخ</td><td>{{ $date }}</td></tr>
        <tr><td>المبلغ</td><td>{{ $amount }} {{ $currency }}</td></tr>
        <tr><td>المبلغ كتابة</td><td>{{ $words }}</td></tr>
        <tr><td>الطرف</td><td>{{ $party ?: '—' }}</td></tr>
        <tr><td>الخزينة</td><td>{{ $safe ?: '—' }}</td></tr>
        <tr><td>البيان</td><td>{{ $description ?: '—' }}</td></tr>
        <tr><td>المستخدم</td><td>{{ $user }}</td></tr>
    </table>
    <div class="line">
        <div class="sign">توقيع أمين الخزينة: ________</div>
        <div class="sign">توقيع المستلم: ________</div>
    </div>
</body>
</html>
