const FORBIDDEN_TAGS =
  /<\/?(?:script|foreignObject|iframe|object|embed|link|meta|use)\b[^>]*>/gi;

/**
 * SPEC §14.2: strip scripts, event handlers, external references, and
 * foreignObject. Customer SVGs are never shown inline.
 */
export function sanitiseSvg(svg: string): string {
  let next = svg.replace(FORBIDDEN_TAGS, "");
  next = next.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  next = next.replace(
    /\s(?:xlink:)?href\s*=\s*("([^"]*)"|'([^']*)')/gi,
    (match, _quoted: string, dbl?: string, sgl?: string) => {
      const value = (dbl ?? sgl ?? "").trim();
      if (value.startsWith("#") || value.startsWith("data:image/")) {
        return match;
      }
      return "";
    },
  );
  next = next.replace(/javascript:/gi, "");
  next = next.replace(/<script[\s\S]*?<\/script>/gi, "");
  return next;
}

export function svgLooksSafe(svg: string): boolean {
  return (
    !/<script/i.test(svg) &&
    !/<foreignObject/i.test(svg) &&
    !/\son[a-z]+\s*=/i.test(svg)
  );
}
