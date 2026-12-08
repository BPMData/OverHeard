// Layout checks for translated UI text, run inside the page with page.evaluate(layoutProbe, …).
//
// The probe can swap every piece of visible text for a "pseudo-locale" version in place, measure
// what that does to the layout, and put the English back. That lets the test try the teacher page
// in a longer or shorter language before any of its words are translatable. Everything lives in
// this one function because page.evaluate sends only the function's own source to the browser.
//
// Passes:
//   en     the page as it is; records each element's size and line count to compare against
//   long   every word stretched by about as much as Spanish and Portuguese stretch the student
//          page's own words at the 90th percentile (measured in pageText.es/pt.ts, Dec 2026):
//          +70% for text up to 10 letters, +60% to 20, +40% to 40, +35% beyond. Accented letters
//          show untranslated text at a glance in screenshots.
//   short  every piece of text replaced by CJK characters, one per three letters, like Chinese
//          or Japanese labels (wide glyphs, very few of them)
//   (any other name) a real language the page itself switched to, measured against the en pass

export type ProbeAction = 'baseline' | 'measure' | 'pseudo-long' | 'pseudo-short' | 'restore' | 'unflag';

export interface LayoutFinding {
  /** clipped, truncated, spills, wraps, offscreen, page-scrolls-sideways, overlap, too-small, scrolls-sideways, grows */
  kind: string;
  /** Errors fail the test unless they are listed in e2e/i18n-layout-known.txt; warnings are only reported */
  severity: 'error' | 'warn';
  /** The element in English words, e.g. button "Settings" */
  label: string;
  detail: string;
  count: number;
}

export function layoutProbe(action: ProbeAction): LayoutFinding[] | null {
  type Box = { w: number; h: number; lines: number; text: string };
  type State = {
    written: Map<Node, { original: string; written: string }>;
    placeholders: Map<HTMLInputElement | HTMLTextAreaElement, { original: string; written: string }>;
    base: WeakMap<Element, Box>;
    ids: WeakMap<Element, number>;
    nextId: number;
    baseOverlaps: Set<string>;
    baseGroups: WeakMap<Element, number>;
    flagged: Element[];
  };
  const win = window as unknown as { __ohLayout?: State };
  const S: State = (win.__ohLayout ??= {
    written: new Map(),
    placeholders: new Map(),
    base: new WeakMap(),
    ids: new WeakMap(),
    nextId: 1,
    baseOverlaps: new Set(),
    baseGroups: new WeakMap(),
    flagged: [],
  });

  const SKIP = 'script,style,noscript,textarea,[contenteditable="true"],[data-layout-skip]';
  // Controls whose label is meant to stay on one line, like a pill or a tab
  const PILL =
    'button,[role="button"],[role="tab"],[role="menuitem"],[role="menuitemradio"],[role="menuitemcheckbox"],select,summary';
  const CONTROL = `${PILL},a[href],input:not([type="hidden"])`;
  const GROUPS = 'header,nav,[role="toolbar"],[role="tablist"],[role="group"]';
  const LAYER = '[role="dialog"],dialog,[role="menu"],[role="listbox"],[aria-modal="true"],[popover]';

  const textNodes = (root: Node): Text[] => {
    const out: Text[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      if (node.nodeValue?.trim() && !node.parentElement?.closest(SKIP)) out.push(node);
    }
    return out;
  };
  /** The English text, even while a pseudo pass has replaced it */
  const englishOf = (node: Text) => {
    const entry = S.written.get(node);
    return entry && node.nodeValue === entry.written ? entry.original : (node.nodeValue ?? '');
  };
  const englishText = (el: Element) => textNodes(el).map(englishOf).join(' ').replace(/\s+/g, ' ').trim();

  if (action === 'pseudo-long' || action === 'pseudo-short') {
    const ACCENTS: Record<string, string> = {
      a: 'á',
      b: 'ƀ',
      c: 'ç',
      d: 'ď',
      e: 'é',
      f: 'ƒ',
      g: 'ğ',
      h: 'ĥ',
      i: 'í',
      j: 'ĵ',
      k: 'ķ',
      l: 'ľ',
      m: 'ḿ',
      n: 'ñ',
      o: 'ö',
      p: 'ṕ',
      q: 'ʠ',
      r: 'ř',
      s: 'š',
      t: 'ť',
      u: 'ü',
      v: 'ṽ',
      w: 'ŵ',
      x: 'ẍ',
      y: 'ý',
      z: 'ž',
      A: 'Á',
      B: 'Ɓ',
      C: 'Ç',
      D: 'Ď',
      E: 'É',
      F: 'Ƒ',
      G: 'Ğ',
      H: 'Ĥ',
      I: 'Í',
      J: 'Ĵ',
      K: 'Ķ',
      L: 'Ľ',
      M: 'Ḿ',
      N: 'Ñ',
      O: 'Ö',
      P: 'Ṕ',
      Q: 'Ǫ',
      R: 'Ř',
      S: 'Š',
      T: 'Ť',
      U: 'Ü',
      V: 'Ṽ',
      W: 'Ŵ',
      X: 'Ẍ',
      Y: 'Ý',
      Z: 'Ž',
    };
    const FILL = 'ēōāūī';
    const CJK = '设置语言翻译开始停止讲课字幕学生链接';
    const growth = (n: number) => (n <= 10 ? 0.7 : n <= 20 ? 0.6 : n <= 40 ? 0.4 : 0.35);
    const long = (text: string) => {
      const letters = text.replace(/\s+/g, '').length;
      let extra = Math.ceil(letters * growth(letters));
      const parts = text.split(/(\s+)/);
      const words = parts.filter((p) => /[A-Za-z]/.test(p));
      return parts
        .map((part) => {
          if (!/[A-Za-z]/.test(part)) return part;
          const share = words.length === 1 ? extra : Math.min(extra, Math.ceil((extra * part.length) / letters) || 0);
          extra -= share;
          const accented = [...part].map((ch) => ACCENTS[ch] ?? ch).join('');
          let pad = '';
          for (let i = 0; i < share; i++) pad += FILL[i % FILL.length];
          return accented + pad;
        })
        .join('');
    };
    const short = (text: string) => {
      const letters = text.replace(/\s+/g, '').length;
      const n = Math.max(1, Math.round(letters / 3));
      let out = '';
      for (let i = 0; i < n; i++) out += CJK[i % CJK.length];
      return (text.match(/^\s*/)?.[0] ?? '') + out + (text.match(/\s*$/)?.[0] ?? '');
    };
    const change = action === 'pseudo-long' ? long : short;
    // Language names in their own language (lang="pt") and translate="no" text stay as they are
    const keep = (node: Text) => {
      const own = node.parentElement?.closest('[lang]')?.getAttribute('lang') ?? 'en';
      return !own.toLowerCase().startsWith('en') || !!node.parentElement?.closest('[translate="no"]');
    };
    for (const node of textNodes(document.body)) {
      const original = englishOf(node);
      if (!/[A-Za-z]/.test(original) || keep(node)) continue;
      const written = change(original);
      S.written.set(node, { original, written });
      node.nodeValue = written;
    }
    for (const field of document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      'input[placeholder],textarea[placeholder]'
    )) {
      const entry = S.placeholders.get(field);
      const original = entry && field.placeholder === entry.written ? entry.original : field.placeholder;
      if (!/[A-Za-z]/.test(original)) continue;
      const written = change(original);
      S.placeholders.set(field, { original, written });
      field.placeholder = written;
    }
    return null;
  }

  if (action === 'restore') {
    for (const [node, { original, written }] of S.written) if (node.nodeValue === written) node.nodeValue = original;
    for (const [field, { original, written }] of S.placeholders)
      if (field.placeholder === written) field.placeholder = original;
    S.written.clear();
    S.placeholders.clear();
    return null;
  }

  if (action === 'unflag') {
    for (const el of S.flagged) el.removeAttribute('data-oh-layout-flag');
    S.flagged = [];
    return null;
  }

  // ---- Measuring. 'measure' also marks each element with an error, for the screenshot ----
  const isBaseline = action === 'baseline';
  const vw = document.documentElement.clientWidth;
  const shown = (el: Element) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    return el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  };
  const idOf = (el: Element) => {
    let id = S.ids.get(el);
    if (!id) S.ids.set(el, (id = S.nextId++));
    return id;
  };
  const describe = (el: Element) => {
    const role = el.getAttribute('role') || el.tagName.toLowerCase();
    const name = (
      el.getAttribute('aria-label') ||
      englishText(el) ||
      (el as HTMLInputElement).placeholder ||
      el.getAttribute('title') ||
      ''
    )
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 50);
    return name ? `${role} "${name}"` : role;
  };
  const rectsOf = (el: Element, include: (node: Text) => boolean = () => true) => {
    const rects: DOMRect[] = [];
    const range = document.createRange();
    for (const node of textNodes(el)) {
      if (!include(node)) continue;
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) if (r.width > 0.5 && r.height > 0.5) rects.push(r);
    }
    return rects;
  };
  const lineCount = (rects: DOMRect[]) => {
    const lines: { top: number; bottom: number }[] = [];
    for (const r of [...rects].sort((a, b) => a.top - b.top)) {
      const mid = (r.top + r.bottom) / 2;
      const line = lines.find((l) => mid >= l.top && mid <= l.bottom);
      if (line) {
        line.top = Math.min(line.top, r.top);
        line.bottom = Math.max(line.bottom, r.bottom);
      } else lines.push({ top: r.top, bottom: r.bottom });
    }
    return lines.length;
  };
  const scrollsSideways = (el: Element) => {
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const ox = getComputedStyle(a).overflowX;
      if (ox === 'auto' || ox === 'scroll') return true;
    }
    return false;
  };

  const found = new Map<string, LayoutFinding>();
  const flag = (el: Element, kind: string, severity: 'error' | 'warn', detail: string, label = describe(el)) => {
    const key = `${kind} ${label}`;
    const existing = found.get(key);
    if (existing) existing.count++;
    else found.set(key, { kind, severity, label, detail, count: 1 });
    if (!isBaseline && severity === 'error') {
      el.setAttribute('data-oh-layout-flag', kind);
      S.flagged.push(el);
    }
  };

  // The page itself scrolls sideways
  const pageOverflow = document.documentElement.scrollWidth - vw;
  if (pageOverflow > 1)
    found.set('page-scrolls-sideways page', {
      kind: 'page-scrolls-sideways',
      severity: 'error',
      label: 'page',
      detail: `${pageOverflow}px wider than the screen`,
      count: 1,
    });

  // Text cut off by a box that hides overflow (or shortened with …)
  const seenText = new Set<Element>();
  const range = document.createRange();
  for (const node of textNodes(document.body)) {
    const owner = node.parentElement!;
    if (!shown(owner)) continue;
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()].filter((r) => r.width > 0.5 && r.height > 0.5);
    if (rects.length === 0) continue;
    const left = Math.min(...rects.map((r) => r.left));
    const right = Math.max(...rects.map((r) => r.right));
    const top = Math.min(...rects.map((r) => r.top));
    const bottom = Math.max(...rects.map((r) => r.bottom));
    const pill = owner.closest(PILL);
    for (let a: Element | null = owner; a && a !== document.documentElement; a = a.parentElement) {
      const style = getComputedStyle(a);
      if (style.overflowX === 'visible' && style.overflowY === 'visible') continue;
      const box = a.getBoundingClientRect();
      if (box.width <= 2 || box.height <= 2) break; // visually hidden text for screen readers
      const scrollX = style.overflowX === 'auto' || style.overflowX === 'scroll';
      const cutX = !scrollX && style.overflowX !== 'visible' && (right > box.right + 1 || left < box.left - 1);
      // Only a control's own box counts for height: caption areas hide old lines on purpose
      const cutY =
        !!pill &&
        (a === pill || pill.contains(a)) &&
        style.overflowY !== 'visible' &&
        style.overflowY !== 'auto' &&
        style.overflowY !== 'scroll' &&
        (bottom > box.bottom + 1 || top < box.top - 1);
      if ((cutX || cutY) && !seenText.has(owner)) {
        seenText.add(owner);
        const ellipsis = getComputedStyle(owner).textOverflow === 'ellipsis' || style.textOverflow === 'ellipsis';
        const by = cutX ? Math.round(Math.max(right - box.right, box.left - left)) : Math.round(bottom - box.bottom);
        flag(pill ?? owner, ellipsis ? 'truncated' : 'clipped', ellipsis ? 'warn' : 'error', `${by}px of text hidden`);
      }
    }
  }

  // Sideways scroll strips that need scrolling now but didn't in English
  for (const el of document.querySelectorAll<HTMLElement>('body *')) {
    const ox = getComputedStyle(el).overflowX;
    if ((ox !== 'auto' && ox !== 'scroll') || el.scrollWidth <= el.clientWidth + 1 || !shown(el)) continue;
    if (isBaseline) el.dataset.ohLayoutScrolled = '1';
    else if (el.dataset.ohLayoutScrolled !== '1') {
      flag(el, 'scrolls-sideways', 'warn', `${el.scrollWidth - el.clientWidth}px to scroll`);
    }
  }

  // Controls: text sticking out, labels wrapping, off the screen, too small to tap
  const controls = [...document.querySelectorAll(CONTROL)].filter(shown);
  for (const el of controls) {
    const r = el.getBoundingClientRect();
    const rects = rectsOf(el);
    const lines = lineCount(rects);
    // Text a box inside the control cuts off is reported as clipped or truncated, not as spilling
    const unclipped = rectsOf(el, (node) => {
      for (let a = node.parentElement; a; a = a.parentElement) {
        const style = getComputedStyle(a);
        if (style.overflowX !== 'visible' || style.overflowY !== 'visible') return false;
        if (a === el) break;
      }
      return true;
    });
    const text = englishText(el);
    const base = S.base.get(el);
    if (isBaseline) S.base.set(el, { w: r.width, h: r.height, lines, text });

    if ((r.right > vw + 1 || r.left < -1) && !scrollsSideways(el)) {
      flag(el, 'offscreen', 'error', `${Math.round(Math.max(r.right - vw, -r.left))}px off the screen`);
    }
    if (el.matches(PILL) && unclipped.length > 0) {
      const tl = Math.min(...unclipped.map((x) => x.left));
      const tr = Math.max(...unclipped.map((x) => x.right));
      const tt = Math.min(...unclipped.map((x) => x.top));
      const tb = Math.max(...unclipped.map((x) => x.bottom));
      const out = Math.max(tr - r.right, r.left - tl, tb - r.bottom, r.top - tt);
      if (out > 1) flag(el, 'spills', 'error', `text sticks out ${Math.round(out)}px`);
    }
    if (
      !isBaseline &&
      base &&
      el.matches(PILL) &&
      !el.closest('[data-layout-wrap-ok]') &&
      base.text.length > 0 &&
      base.text.length <= 40 &&
      lines > base.lines
    ) {
      flag(el, 'wraps', 'error', `${base.lines} line → ${lines} lines`);
    }
    if (!isBaseline && base && text && base.w >= 24 && base.h >= 24 && (r.width < 24 || r.height < 24)) {
      flag(
        el,
        'too-small',
        'error',
        `${Math.round(r.width)}x${Math.round(r.height)}px, was ${Math.round(base.w)}x${Math.round(base.h)}`
      );
    }
  }

  // Controls on top of each other that weren't in English
  // A popup, sheet, sticky bar or anything else drawn on its own layer may cover the page on purpose
  const layerOf = (el: Element) => {
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      if (a.matches(LAYER)) return a;
      const style = getComputedStyle(a);
      if (style.position === 'fixed' || style.position === 'sticky') return a;
      if (style.position === 'absolute' && style.zIndex !== 'auto') return a;
    }
    return null;
  };
  // The part of a control its scrolling or clipping boxes let through: a row scrolled under a
  // dialog's footer is hidden, not overlapping it
  const visibleRect = (el: Element) => {
    const r = el.getBoundingClientRect();
    let { left, top, right, bottom } = r;
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const style = getComputedStyle(a);
      if (style.overflowX === 'visible' && style.overflowY === 'visible') continue;
      const box = a.getBoundingClientRect();
      left = Math.max(left, box.left);
      top = Math.max(top, box.top);
      right = Math.min(right, box.right);
      bottom = Math.min(bottom, box.bottom);
    }
    return right - left > 0 && bottom - top > 0 ? { left, top, right, bottom } : null;
  };
  // Inline links in a paragraph wrap across lines, so their boxes cross their neighbours'
  const boxed = controls.filter((el) => getComputedStyle(el).display !== 'inline');
  for (let i = 0; i < boxed.length; i++) {
    for (let j = i + 1; j < boxed.length; j++) {
      const a = boxed[i];
      const b = boxed[j];
      if (a.contains(b) || b.contains(a) || layerOf(a) !== layerOf(b)) continue;
      const ra = visibleRect(a);
      const rb = visibleRect(b);
      if (!ra || !rb) continue;
      const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
      const h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (w <= 2 || h <= 2) continue;
      const key = `${idOf(a)}:${idOf(b)}`;
      if (isBaseline) S.baseOverlaps.add(key);
      else if (!S.baseOverlaps.has(key)) {
        flag(
          a,
          'overlap',
          'error',
          `${Math.round(w)}x${Math.round(h)}px under another control`,
          `${describe(a)} and ${describe(b)}`
        );
      }
    }
  }

  // Toolbars that grew a row
  for (const el of document.querySelectorAll(GROUPS)) {
    if (!shown(el)) continue;
    const h = el.getBoundingClientRect().height;
    if (isBaseline) S.baseGroups.set(el, h);
    else {
      const was = S.baseGroups.get(el);
      if (was && h - was > 12 && h > was * 1.3)
        flag(el, 'grows', 'warn', `${Math.round(was)}px → ${Math.round(h)}px tall`);
    }
  }

  return [...found.values()];
}
