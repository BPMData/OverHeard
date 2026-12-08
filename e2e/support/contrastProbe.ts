// Readability check for text colors, run inside the page with page.evaluate(contrastProbe, …).
//
// It finds text whose color is too close to the color behind it: the "black text on a black
// background" kind of bug, where one style sets a text color and another style (a page-wide rule,
// a toolbar's rule, the dark theme) sets the background, and nobody sees the two together.
//
// What it checks:
//   text         every piece of visible text, against the backgrounds of the boxes it sits in
//   field        the text inside inputs, text boxes and closed dropdowns
//   placeholder  the hint text in empty inputs and text boxes
//   option       each choice in every dropdown, as Chrome draws the open list on Windows and Linux:
//                the choice's own background if it has one, else the dropdown's background, else
//                the browser's plain white list (or its dark list when the page is in dark mode)
//
// Disabled controls are left out (they are meant to look faded), and so is text over a picture.
// Everything lives in this one function because page.evaluate sends only its own source.

export interface ContrastFinding {
  kind: 'text' | 'field' | 'placeholder' | 'option';
  /** The element in words, e.g. option "Default microphone" in dropdown "Microphone" */
  label: string;
  /** Contrast ratio, 1 (same color) to 21 (black on white) */
  ratio: number;
  detail: string;
}

export function contrastProbe(minRatio: number): ContrastFinding[] {
  type RGBA = [number, number, number, number];

  // Any CSS color (hex, rgb, oklch, color-mix…) to sRGB, by letting a canvas paint it
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  const cache = new Map<string, RGBA | null>();
  const parse = (css: string): RGBA | null => {
    if (cache.has(css)) return cache.get(css)!;
    let out: RGBA | null = null;
    if (css && css !== 'none') {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = '#010203';
      ctx.fillStyle = css;
      // A string the canvas rejects leaves the marker color in place
      if (ctx.fillStyle !== '#010203' || /^#010203$/i.test(css)) {
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
        out = [r, g, b, a / 255];
      }
    }
    cache.set(css, out);
    return out;
  };
  const over = (top: RGBA, below: RGBA): RGBA => {
    const a = top[3];
    return [top[0] * a + below[0] * (1 - a), top[1] * a + below[1] * (1 - a), top[2] * a + below[2] * (1 - a), 1];
  };
  const luminance = ([r, g, b]: RGBA) => {
    const lin = (v: number) => {
      const c = v / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  };
  const ratioOf = (a: RGBA, b: RGBA) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const hex = (c: RGBA) =>
    '#' +
    c
      .slice(0, 3)
      .map((v) => Math.round(v).toString(16).padStart(2, '0'))
      .join('');

  const isDarkScheme = (el: Element) =>
    /\bdark\b/.test(getComputedStyle(el).colorScheme) && !/\blight\b/.test(getComputedStyle(el).colorScheme);
  const canvasColor = (el: Element): RGBA => (isDarkScheme(el) ? [18, 18, 18, 1] : [255, 255, 255, 1]);

  const GRADIENT_COLOR =
    /(?:rgba?|hsla?|oklch|oklab|lab|lch|color|color-mix)\((?:[^()]|\([^()]*\))*\)|#[0-9a-f]{3,8}\b|\btransparent\b/gi;

  /**
   * The colors that can be behind an element, from its own box outwards until something solid.
   * A gradient gives one color per stop. Null when a picture is behind it (can't tell).
   */
  const backdrops = (start: Element): RGBA[] | null => {
    const layers: { color: RGBA | null; stops: RGBA[] }[] = [];
    let solid = false;
    for (let el: Element | null = start; el; el = el.parentElement) {
      const cs = getComputedStyle(el);
      if (cs.backgroundImage.includes('url(')) return null;
      const stops = cs.backgroundImage.includes('gradient')
        ? (cs.backgroundImage.match(GRADIENT_COLOR) ?? []).map(parse).filter((c): c is RGBA => !!c)
        : [];
      const color = parse(cs.backgroundColor);
      layers.push({ color: color && color[3] > 0 ? color : null, stops });
      if ((color && color[3] >= 0.99) || (stops.length && stops.every((s) => s[3] >= 0.99))) {
        solid = true;
        break;
      }
    }
    let colors: RGBA[] = [solid ? [255, 255, 255, 1] : canvasColor(document.documentElement)];
    for (const layer of layers.reverse()) {
      if (layer.color) colors = colors.map((c) => over(layer.color!, c));
      if (layer.stops.length) colors = layer.stops.flatMap((s) => colors.map((c) => over(s, c))).slice(0, 24);
    }
    return colors;
  };

  /** Faded boxes fade their text too */
  const opacityOf = (el: Element) => {
    let o = 1;
    for (let n: Element | null = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity) || 0;
    return o;
  };
  /** Blend modes and filters change colors in ways this check can't follow */
  const unpredictable = (el: Element) => {
    for (let n: Element | null = el; n; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (
        cs.mixBlendMode !== 'normal' ||
        (cs.filter !== 'none' && /invert|hue-rotate|contrast|brightness/.test(cs.filter))
      )
        return true;
    }
    return false;
  };
  const DISABLED =
    'button:disabled,input:disabled,select:disabled,textarea:disabled,fieldset:disabled,option:disabled,optgroup:disabled,[aria-disabled="true"]';
  const SKIP = 'script,style,noscript,template,svg,[data-contrast-skip]';

  const words = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim().slice(0, 50);
  const nameOf = (el: Element) => {
    const labelled = el.getAttribute('aria-labelledby');
    const byId = labelled ? document.getElementById(labelled.split(' ')[0]) : null;
    const id = el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
    return words(
      el.getAttribute('aria-label') ||
        byId?.textContent ||
        (id as HTMLElement | null)?.textContent ||
        el.closest('label')?.textContent ||
        el.getAttribute('placeholder') ||
        el.getAttribute('title') ||
        el.tagName.toLowerCase()
    );
  };

  const findings = new Map<string, ContrastFinding>();
  const report = (kind: ContrastFinding['kind'], label: string, fg: RGBA, bgs: RGBA[]) => {
    let worst = Infinity;
    let worstBg = bgs[0];
    for (const bg of bgs) {
      const r = ratioOf(over(fg, bg), bg);
      if (r < worst) [worst, worstBg] = [r, bg];
    }
    if (worst >= minRatio) return;
    const key = `${kind} | ${label}`;
    const prev = findings.get(key);
    if (prev && prev.ratio <= worst) return;
    findings.set(key, {
      kind,
      label,
      ratio: Math.round(worst * 100) / 100,
      detail: `${hex(over(fg, worstBg))} on ${hex(worstBg)}`,
    });
  };
  const visible = (el: Element) =>
    el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && el.getClientRects().length > 0;

  // ---- Text ----
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set<Element>();
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    const el = node.parentElement;
    if (!el || !node.nodeValue?.trim() || seen.has(el)) continue;
    if (el.closest(SKIP) || el.closest(DISABLED) || el.closest('select,textarea,option')) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
    if (!rects.length || !visible(el) || unpredictable(el)) continue;
    seen.add(el);
    const cs = getComputedStyle(el);
    const fill = parse(cs.webkitTextFillColor);
    const color = fill && fill[3] > 0 ? fill : parse(cs.color);
    if (!color || color[3] === 0 || cs.backgroundClip === 'text') continue;
    const bgs = backdrops(el);
    if (!bgs) continue;
    const fg: RGBA = [color[0], color[1], color[2], color[3] * opacityOf(el)];
    const tag = el.closest('button,a,[role="button"],[role="menuitem"],[role="tab"],label,h1,h2,h3,summary');
    const what = tag ? (tag.getAttribute('role') ?? tag.tagName.toLowerCase()) : el.tagName.toLowerCase();
    report('text', `${what} "${words(node.nodeValue)}"`, fg, bgs);
  }

  // ---- Inputs, text boxes and closed dropdowns ----
  const FIELD =
    'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="file"]):not([type="hidden"]):not([type="button"]):not([type="submit"]),textarea,select';
  for (const field of document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(FIELD)) {
    if (field.closest(DISABLED) || field.closest(SKIP) || !visible(field) || unpredictable(field)) continue;
    const bgs = backdrops(field);
    if (!bgs) continue;
    const cs = getComputedStyle(field);
    const color = parse(cs.color);
    const name = nameOf(field);
    const kindWord = field.tagName === 'SELECT' ? 'dropdown' : 'box';
    if (color && (field.tagName === 'SELECT' || field.value)) {
      report('field', `${kindWord} "${name}"`, [color[0], color[1], color[2], color[3] * opacityOf(field)], bgs);
    }
    if (field.tagName !== 'SELECT' && !field.value && field.getAttribute('placeholder')) {
      const ph = parse(getComputedStyle(field, '::placeholder').color);
      if (ph) report('placeholder', `${kindWord} "${name}"`, [ph[0], ph[1], ph[2], ph[3] * opacityOf(field)], bgs);
    }
  }

  // ---- Choices in open dropdowns ----
  for (const select of document.querySelectorAll('select')) {
    if (select.closest(DISABLED) || select.closest(SKIP) || !visible(select)) continue;
    const sel = parse(getComputedStyle(select).backgroundColor);
    const list: RGBA =
      sel && sel[3] >= 0.99 ? sel : sel && sel[3] > 0 ? over(sel, canvasColor(select)) : canvasColor(select);
    for (const option of select.querySelectorAll('option')) {
      if (option.disabled) continue;
      const cs = getComputedStyle(option);
      const own = parse(cs.backgroundColor);
      const bg = own && own[3] > 0 ? over(own, list) : list;
      const color = parse(cs.color);
      if (!color) continue;
      report('option', `option "${words(option.textContent)}" in dropdown "${nameOf(select)}"`, color, [bg]);
    }
  }

  return [...findings.values()];
}
