<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="utf-8">
    <style>
        body { font-family: DejaVu Sans, sans-serif; font-size: 11px; }
        h1 { color: #4e2775; font-size: 16px; }
        pre { white-space: pre-wrap; font-family: DejaVu Sans, sans-serif; }
    </style>
</head>
<body>
    <h1>{{ $title }}</h1>
    <pre>{{ json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT) }}</pre>
</body>
</html>
