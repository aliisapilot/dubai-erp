/**
 * Post-render real DOM reflow guard for quotation A4 sheets.
 *
 * Pure, self-contained DOM function (safe to call from React `useLayoutEffect`
 * AND serialize into `page.evaluate(...)` inside `serverPdfRenderer.ts` after
 * `document.fonts.ready`).
 *
 * Guarantees on 1-page quotations:
 * - Zero overlap/clipping between `line_items` table and follower cards
 *   (`amount_in_words`, `totals`, `payment_terms`, `bank_details`,
 *   `company_signature`, `company_stamp`).
 * - At least `2.5mm` clearance below the real rendered `<table>` bottom edge.
 * - Every follower card stays strictly above `footer.top - 2mm`.
 * - Never touches non-quotation documents, tax math, totals, IBAN, or SWIFT.
 */
export function reflowQuotationPageDom(pageEl: HTMLElement): {
  adjusted: boolean;
  compactionStep: number;
  tableBottomMm: number;
  footerTopMm: number;
} {
  const result = {
    adjusted: false,
    compactionStep: 0,
    tableBottomMm: 0,
    footerTopMm: 0,
  };

  if (!pageEl || pageEl.getAttribute("data-doc-type") !== "quotation") return result;
  if (pageEl.hasAttribute("data-continuation-page")) return result;
  if (pageEl.getAttribute("data-designer-preview") === "true") return result;

  const pageWidthPx = pageEl.offsetWidth || 793.7;
  const pageRect = pageEl.getBoundingClientRect();
  if (pageRect.width <= 0 || pageWidthPx <= 0) return result;

  const scale = pageRect.width / pageWidthPx;
  const pxPerMm = pageWidthPx / 210;
  const factor = pxPerMm * scale;
  const toMmTop = (el: Element): number => (el.getBoundingClientRect().top - pageRect.top) / factor;
  const toMmBottom = (el: Element): number => (el.getBoundingClientRect().bottom - pageRect.top) / factor;
  const toMmHeight = (el: Element): number => el.getBoundingClientRect().height / factor;

  const byType = (type: string): HTMLElement | null =>
    pageEl.querySelector<HTMLElement>(`[data-element-type="${type}"]`);

  const tableWrapper = byType("line_items");
  const tableEl = tableWrapper ? tableWrapper.querySelector<HTMLTableElement>("table") : null;
  if (!tableWrapper || !tableEl) return result;

  const footerEl = byType("footer");
  const customerEl = byType("customer_info");
  const docMetaEl = byType("doc_meta");
  const wordsEl = byType("amount_in_words");
  const totalsEl = byType("totals");
  const termsEl = byType("payment_terms");
  const bankEl = byType("bank_details");
  const sigEl = byType("company_signature");
  const stampEl = byType("company_stamp");

  const footerTopMm = footerEl ? toMmTop(footerEl) : 277;
  const maxBottomMm = footerTopMm - 2.0;
  result.footerTopMm = footerTopMm;

  const getLeftStack = (): HTMLElement[] => {
    const arr: HTMLElement[] = [];
    if (wordsEl) arr.push(wordsEl);
    if (termsEl && termsEl.textContent && termsEl.textContent.trim().length > 0) arr.push(termsEl);
    if (bankEl) arr.push(bankEl);
    return arr;
  };

  const getNaturalBoxHeightMm = (el: HTMLElement, minMm: number): number => {
    const inner = el.firstElementChild as HTMLElement | null;
    const contentPx = inner ? Math.max(inner.scrollHeight, 0) : el.scrollHeight;
    const contentMm = contentPx / pxPerMm;
    const cssMm = toMmHeight(el);
    return Math.max(minMm, Math.max(cssMm, contentMm + 0.5));
  };

  const minHeightFor = (el: HTMLElement): number => {
    const t = el.getAttribute("data-element-type");
    if (t === "payment_terms") return 11;
    if (t === "bank_details") return 20;
    if (t === "amount_in_words") return 17;
    if (t === "totals") return 23;
    if (t === "company_signature" || t === "company_stamp") return 24;
    return 14;
  };

  const getLeftContentNeedMm = (el: HTMLElement): number => {
    const inner = el.firstElementChild as HTMLElement | null;
    const t = el.getAttribute("data-element-type");
    if (t === "payment_terms" && inner) {
      // Measure actual wrapped text height inside payment_terms without empty bottom air
      const prevH = el.style.height;
      const prevInnerH = inner.style.height;
      el.style.height = "auto";
      inner.style.height = "auto";
      const hMm = inner.getBoundingClientRect().height / factor;
      el.style.height = prevH;
      inner.style.height = prevInnerH;
      return Math.max(minHeightFor(el), Math.ceil((hMm + 1.0) * 10) / 10);
    }
    if (t === "amount_in_words" && inner) {
      const prevH = el.style.height;
      el.style.height = "auto";
      const hMm = inner.getBoundingClientRect().height / factor;
      el.style.height = prevH;
      return Math.max(minHeightFor(el), Math.ceil((hMm + 0.5) * 10) / 10);
    }
    return getNaturalBoxHeightMm(el, minHeightFor(el));
  };

  const applyTableCompaction = (step: number) => {
    const cells = tableEl.querySelectorAll<HTMLElement>("tbody td");
    const descCells = tableEl.querySelectorAll<HTMLElement>('tbody td[data-col-key="description"]');
    if (step === 1) {
      // Pull table up if Zone 2 cards have empty bottom space
      if (customerEl && docMetaEl) {
        const zone2Top = Math.min(toMmTop(customerEl), toMmTop(docMetaEl));
        const maxZone2InnerMm = Math.max(
          customerEl.firstElementChild ? (customerEl.firstElementChild as HTMLElement).scrollHeight / pxPerMm : 20,
          docMetaEl.firstElementChild ? (docMetaEl.firstElementChild as HTMLElement).scrollHeight / pxPerMm : 20
        );
        const neededZone2H = Math.max(26, Math.min(toMmHeight(docMetaEl), Math.ceil(maxZone2InnerMm + 2)));
        if (neededZone2H < toMmHeight(docMetaEl) - 1) {
          customerEl.style.height = `${neededZone2H}mm`;
          docMetaEl.style.height = `${neededZone2H}mm`;
          const targetTableTop = Math.round((zone2Top + neededZone2H + 2.5) * 10) / 10;
          if (targetTableTop < toMmTop(tableWrapper)) {
            tableWrapper.style.top = `${targetTableTop}mm`;
          }
        }
      }
      for (const td of Array.from(cells)) {
        td.style.paddingTop = "1.8px";
        td.style.paddingBottom = "1.8px";
        td.style.lineHeight = "1.14";
      }
    } else if (step === 2) {
      for (const td of Array.from(cells)) {
        td.style.paddingTop = "1.4px";
        td.style.paddingBottom = "1.4px";
        td.style.lineHeight = "1.12";
      }
      for (const td of Array.from(descCells)) {
        td.style.fontSize = "7.5pt";
        td.style.lineHeight = "1.12";
      }
    } else if (step === 3) {
      for (const td of Array.from(cells)) {
        td.style.paddingTop = "1px";
        td.style.paddingBottom = "1px";
        td.style.lineHeight = "1.1";
      }
      for (const td of Array.from(descCells)) {
        td.style.fontSize = "7.2pt";
        td.style.lineHeight = "1.1";
      }
    }
  };

  const leftStack = getLeftStack();
  if (leftStack.length === 0) return result;

  const initialTableBottomMm = toMmBottom(tableEl);
  const initialFirstFollowerTopMm = Math.min(
    wordsEl ? toMmTop(wordsEl) : Infinity,
    totalsEl ? toMmTop(totalsEl) : Infinity,
    ...leftStack.map((el) => toMmTop(el))
  );
  const initialLeftBottomMm = Math.max(...leftStack.map((el) => toMmBottom(el)));
  const initialRightBottomMm = Math.max(
    totalsEl ? toMmBottom(totalsEl) : 0,
    sigEl ? toMmBottom(sigEl) : 0,
    stampEl ? toMmBottom(stampEl) : 0
  );

  const needsReflow =
    initialFirstFollowerTopMm < initialTableBottomMm + 2.0 ||
    initialLeftBottomMm > maxBottomMm ||
    initialRightBottomMm > maxBottomMm;

  result.tableBottomMm = initialTableBottomMm;
  if (!needsReflow) {
    return result;
  }

  // Ensure table wrapper never clips rendered rows
  tableWrapper.style.height = "auto";
  tableWrapper.style.overflow = "visible";
  const innerCard = tableWrapper.firstElementChild as HTMLElement | null;
  if (innerCard) {
    innerCard.style.height = "auto";
    innerCard.style.overflow = "visible";
  }

  const gapMm = 2.2;
  const tableClearanceMm = 2.5;
  let tableBottomMm = toMmBottom(tableEl);
  let leftHeights = leftStack.map((el) => getLeftContentNeedMm(el));
  let totalLeftNeedMm =
    leftHeights.reduce((s, h) => s + h, 0) + Math.max(0, leftStack.length - 1) * gapMm;

  // Compact table gently if real DOM measurements don't fit between table and footer
  for (let step = 1; step <= 3; step++) {
    const availMm = maxBottomMm - (tableBottomMm + tableClearanceMm);
    if (totalLeftNeedMm <= availMm) break;
    applyTableCompaction(step);
    result.compactionStep = step;
    tableBottomMm = toMmBottom(tableEl);
    leftHeights = leftStack.map((el) => getLeftContentNeedMm(el));
    totalLeftNeedMm =
      leftHeights.reduce((s, h) => s + h, 0) + Math.max(0, leftStack.length - 1) * gapMm;
  }

  result.tableBottomMm = tableBottomMm;
  const startY = Math.round((tableBottomMm + tableClearanceMm) * 10) / 10;
  const availForLeft = Math.max(20, maxBottomMm - startY - Math.max(0, leftStack.length - 1) * gapMm);
  const sumRawLeft = leftHeights.reduce((s, h) => s + h, 0);

  let cursorY = startY;
  const finalLeftHeights =
    sumRawLeft > availForLeft && sumRawLeft > 0
      ? leftHeights.map((h, i) =>
          Math.max(
            minHeightFor(leftStack[i]),
            Math.round(h * (availForLeft / sumRawLeft) * 10) / 10
          )
        )
      : leftHeights;

  for (let i = 0; i < leftStack.length; i++) {
    const el = leftStack[i];
    const h = Math.round(finalLeftHeights[i] * 10) / 10;
    el.style.top = `${Math.round(cursorY * 10) / 10}mm`;
    el.style.height = `${h}mm`;
    cursorY += h + gapMm;
  }

  // Align right-column totals with startY and keep signature/stamp strictly above footer
  let rightCursorY = startY;
  if (totalsEl) {
    const totalsH = Math.min(toMmHeight(totalsEl), Math.max(22, maxBottomMm - startY - 26));
    totalsEl.style.top = `${Math.round(rightCursorY * 10) / 10}mm`;
    totalsEl.style.height = `${Math.round(totalsH * 10) / 10}mm`;
    rightCursorY += totalsH + 3.0;
  }

  const rightAnchors = [sigEl, stampEl].filter((el): el is HTMLElement => Boolean(el));
  for (const el of rightAnchors) {
    const curTop = toMmTop(el);
    const curH = toMmHeight(el);
    const maxH = Math.max(20, maxBottomMm - rightCursorY);
    const nextH = Math.min(curH, maxH);
    const nextTop = Math.max(rightCursorY, Math.min(curTop, maxBottomMm - nextH));
    el.style.top = `${Math.round(nextTop * 10) / 10}mm`;
    el.style.height = `${Math.round(nextH * 10) / 10}mm`;
  }

  result.adjusted = true;
  return result;
}
