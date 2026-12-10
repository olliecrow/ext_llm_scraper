export function extractPageContent(
  rootDocument = document,
  pageUrl = rootDocument.location?.href || ''
) {
  function absoluteHttpUrl(href, baseUrl) {
    if (!href) {
      return '';
    }
    try {
      const absolute = new URL(href, baseUrl || undefined);
      return ['http:', 'https:'].includes(absolute.protocol) ? absolute.href : '';
    } catch {
      return '';
    }
  }

  const response = {
    url: pageUrl,
    title: rootDocument.title || pageUrl,
    content: '',
    links: [],
  };

  try {
    const Reader = typeof window === 'undefined' ? undefined : window.Readability;
    if (Reader) {
      const parsed = new Reader(rootDocument.cloneNode(true)).parse();
      if (parsed?.textContent) {
        response.content = parsed.textContent.trim();
        response.title = parsed.title || response.title;
      }
    }
  } catch (error) {
    console.warn('Readability extraction failed:', error.message);
  }

  if (!response.content || response.content.length < 100) {
    const candidates = ['article', 'main', '[role="main"]', '.content', '.post'];
    for (const selector of candidates) {
      const element = rootDocument.querySelector(selector);
      const text = element?.innerText?.trim() || element?.textContent?.trim() || '';
      if (text.length > 200) {
        response.content = text;
        break;
      }
    }
  }

  if (!response.content) {
    response.content =
      rootDocument.body?.innerText?.trim() || rootDocument.body?.textContent?.trim() || '';
  }

  // Resolve links like the browser does: against the first <base href>,
  // which resolves against the page URL. A parsed copy has no page URL of
  // its own, so anchor.href would be wrong there.
  let baseUrl = pageUrl;
  const baseHref = rootDocument.querySelector('base[href]')?.getAttribute('href');
  if (baseHref) {
    try {
      baseUrl = new URL(baseHref, pageUrl || undefined).href;
    } catch {
      // An invalid base leaves the page URL in place.
    }
  }

  response.links = Array.from(rootDocument.querySelectorAll('a[href]'))
    .map((anchor) => absoluteHttpUrl(anchor.getAttribute('href'), baseUrl))
    .filter(Boolean);

  return response;
}
