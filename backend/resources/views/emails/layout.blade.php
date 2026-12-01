@php
    $emailLogoSrc = null;
    $logoUrl = trim((string) config('company.logo_url', ''));
    if ($logoUrl !== '' && filter_var($logoUrl, FILTER_VALIDATE_URL)) {
        $emailLogoSrc = $logoUrl;
    } else {
        $candidates = array_values(array_unique(array_filter([
            config('company.logo'),
            'images/dorra-logo.svg',
            'images/dorra-logo.png',
            'logo.png',
            'logo.svg',
            'images/logo.png',
            'images/logo.svg',
            'dorra-logo.png',
            'dorra-logo.svg',
            'brand.png',
            'brand.svg',
        ], fn ($p) => is_string($p) && $p !== '')));

        foreach ($candidates as $candidate) {
            $candidate = str_replace('\\', '/', $candidate);
            if (file_exists(public_path($candidate))) {
                $emailLogoSrc = asset($candidate);
                break;
            }
        }
    }
@endphp
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>@yield('title', 'دره')</title>
</head>
<body style="margin:0;padding:0;background:#F4F0FB;font-family:Arial,Helvetica,sans-serif;direction:rtl">
<table width="100%" cellpadding="0" cellspacing="0" style="background:@yield('bg','#F4F0FB');padding:24px 0">
<tr><td align="center">
<table width="560" cellpadding="0" cellspacing="0"
       style="max-width:560px;width:100%;background:#ffffff;border-radius:16px;
              overflow:hidden;border:1px solid @yield('card_border','#E0D9F7')">

  {{-- Logo bar --}}
  <tr>
    <td style="background:{{ config('company.logo_bar_bg') }};padding:28px 36px 24px;text-align:center;border-bottom:1px solid #EDE6FC">
      @if ($emailLogoSrc !== null)
        <img src="{{ $emailLogoSrc }}" alt="{{ config('company.name') }}"
             width="120" height="44"
             style="display:block;margin:0 auto;border:0;outline:none;text-decoration:none"/>
      @else
        {{-- Fallback when no `company.logo_url` and no file under `public/` matches --}}
        <svg width="120" height="44" viewBox="0 0 120 44"
             xmlns="http://www.w3.org/2000/svg" style="display:inline-block">
          <text x="4" y="36" font-family="Arial,Helvetica,sans-serif"
                font-size="38" font-weight="900" fill="{{ config('company.color') }}"
                letter-spacing="-2">{{ config('company.name') }}</text>
        </svg>
      @endif
    </td>
  </tr>

  {{-- Hero band (color per email) --}}
  @yield('hero')

  {{-- Body --}}
  <tr>
    <td style="padding:32px 36px">
      @yield('body')
    </td>
  </tr>

  {{-- Footer --}}
  <tr>
    <td style="border-top:1px solid @yield('footer_border','#EDE6FC');padding:20px 36px;text-align:center">
      <p style="margin:0 0 4px;font-size:12px;color:#aaaaaa">
        {{ config('company.phone') }}&nbsp;&nbsp;·&nbsp;&nbsp;{{ config('company.email') }}
      </p>
      <p style="margin:0;font-size:12px;color:#aaaaaa">{{ config('company.address') }}</p>
    </td>
  </tr>

</table>
</td></tr>
</table>
</body>
</html>
