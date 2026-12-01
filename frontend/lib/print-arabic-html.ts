/**
 * Shared HTML prep for print: UTF-8, RTL, Arabic-capable font stack (Cairo + system fonts).
 */

export function injectArabicPrintSupport(htmlDocument: string): string {
  let out = htmlDocument.trim()
  const hasHtml = /<html[\s>]/i.test(out)

  if (hasHtml) {
    out = out.replace(/<html(\s[^>]*)?>/i, (_m, attrs: string | undefined) => {
      let a = attrs ?? ""
      if (!/\blang\s*=/i.test(a)) a += ' lang="ar"'
      if (!/\bdir\s*=/i.test(a)) a += ' dir="rtl"'
      return `<html${a}>`
    })
  }

  const fontLink = `<link rel="preconnect" href="https://fonts.googleapis.com"/>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin/>
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700&display=swap" rel="stylesheet"/>`

  const arStyle = `<style data-dorra-ar="1">
    html { -webkit-text-size-adjust: 100%; margin: 0; padding: 0; border: 0; }
    body {
      font-family: "Cairo", "Segoe UI", Tahoma, "Arabic Typesetting", "Traditional Arabic",
        "Simplified Arabic", "Noto Naskh Arabic", Arial, sans-serif;
      text-rendering: optimizeLegibility;
      font-feature-settings: "liga" 1, "calt" 1, "kern" 1;
      -webkit-font-smoothing: antialiased;
      border: 0;
      outline: 0;
    }
    [dir="ltr"], .dir-ltr, .caption, .hri, .ltr, code, pre { direction: ltr; unicode-bidi: isolate; }
  </style>`

  const headInjection = `<meta http-equiv="Content-Type" content="text/html; charset=UTF-8"/>
${fontLink}
${arStyle}`

  if (/<\/head>/i.test(out)) {
    return out.replace(/<\/head>/i, `${headInjection}</head>`)
  }

  if (/<head[^>]*>/i.test(out)) {
    return out.replace(/<head[^>]*>/i, (h) => `${h}${headInjection}`)
  }

  if (hasHtml) {
    return out.replace(/<html[^>]*>/i, (h) => `${h}<head><meta charset="UTF-8"/>${headInjection}</head>`)
  }

  return `<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="UTF-8"/>${headInjection}</head><body>${out}</body></html>`
}
