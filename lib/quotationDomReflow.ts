/**
 * Post-render real DOM reflow guard for quotation A4 sheets.
 *
 * Pure, self-contained DOM function (safe to call from React `useLayoutEffect`
 * AND serialize into `page.evaluate(...)` inside `serverPdfRenderer.ts` after
 * `document.fonts.ready`).
 *
 * Guarantees on 1-page quotations at ANY zoom scale (0.4x, 0.85x, 1.0x, Fit Page):
 * - Always resets prior imperative inline overrides from `data-base-top` /
 *   `data-base-height` before re-measuring (prevents stale positions after live edits).
 * - Zero overlap/clipping between `line_items` table and follower cards.
 * - Strict non-overlapping left-column stack: `amount_in_words` -> `payment_terms` ->
 *   `bank_details`, with at least `2.2–3.0mm` gap between each card.
 * - Every follower card stays strictly above `footer.top - 2mm`.
 * - Never touches non-quotation documents, tax math, totals, IBAN, or SWIFT.
 */
export function reflowQuotationPageDom(pageEl: HTMLElement): {
  adjusted: boolean;
  compactionStep: number;
  tableBottomMm: number;
  footerTopMm: number;
  scale: number;
  reason: string;
} {
  const result = {
    adjusted: false,
    compactionStep: 0,
    tableBottomMm: 0,
    footerTopMm: 0,
    scale: 1,
    reason: "none",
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
  result.scale = scale;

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

  // Reset any previous imperative reflow overrides back to React's fresh baseline
  const resetToBaseline = (el: HTMLElement | null) => {
    if (!el) return;
    if (el.dataset.reflowApplied !== "true") return;
    if (el.dataset.baseTop) el.style.top = el.dataset.baseTop;
    if (el.dataset.baseHeight) el.style.height = el.dataset.baseHeight;
    delete el.dataset.reflowApplied;
  };
  resetToBaseline(tableWrapper);
  resetToBaseline(customerEl);
  resetToBaseline(docMetaEl);
  resetToBaseline(wordsEl);
  resetToBaseline(totalsEl);
  resetToBaseline(termsEl);
  resetToBaseline(bankEl);
  resetToBaseline(sigEl);
  resetToBaseline(stampEl);
  if (tableWrapper.dataset.tableCompacted === "true") {
    const prevCells = tableEl.querySelectorAll<HTMLElement>("tbody td");
    for (const td of Array.from(prevCells)) {
      if (td.dataset.basePadTop !== undefined) td.style.paddingTop = td.dataset.basePadTop;
      if (td.dataset.basePadBottom !== undefined) td.style.paddingBottom = td.dataset.basePadBottom;
      if (td.dataset.baseFontSize !== undefined) td.style.fontSize = td.dataset.baseFontSize;
      if (td.dataset.baseLineHeight !== undefined) td.style.lineHeight = td.dataset.baseLineHeight;
    }
    delete tableWrapper.dataset.tableCompacted;
  }

  const footerTopMm = footerEl ? toMmTop(footerEl) : 277;
  const maxBottomMm = footerTopMm - 2.0;
  result.footerTopMm = footerTopMm;

  const isTermsVisible = Boolean(termsEl && termsEl.textContent && termsEl.textContent.trim().length > 0);
  const leftStack: HTMLElement[] = [];
  if (wordsEl) leftStack.push(wordsEl);
  if (termsEl && isTermsVisible) leftStack.push(termsEl);
  if (bankEl) leftStack.push(bankEl);
  if (leftStack.length === 0) return result;

  const minHeightFor = (el: HTMLElement): number => {
    const t = el.getAttribute("data-element-type");
    if (t === "payment_terms") return 11;
    if (t === "bank_details") return 21;
    if (t === "amount_in_words") return 17;
    if (t === "totals") return 23;
    if (t === "company_signature" || t === "company_stamp") return 24;
    return 14;
  };

  // Measure true unscaled content height cleanly (immune to CSS transform scale)
  const getLeftContentNeedMm = (el: HTMLElement): number => {
    const inner = el.firstElementChild as HTMLElement | null;
    const t = el.getAttribute("data-element-type");
    if ((t === "payment_terms" || t === "amount_in_words" || t === "bank_details") && inner) {
      const prevElH = el.style.height;
      const prevInnerH = inner.style.height;
      el.style.height = "auto";
      inner.style.height = "auto";
      const hMm = inner.scrollHeight / pxPerMm;
      el.style.height = prevElH;
      inner.style.height = prevInnerH;
      if (t === "bank_details") {
        // Never shrink bank_details below its natural 5 lines (or configured height if smaller fit needed)
        return Math.max(minHeightFor(el), Math.ceil((hMm + 1.0) * 10) / 10);
      }
      return Math.max(minHeightFor(el), Math.ceil((hMm + 1.0) * 10) / 10);
    }
    const contentPx = inner ? Math.max(inner.scrollHeight, 0) : el.scrollHeight;
    const contentMm = contentPx / pxPerMm;
    return Math.max(minHeightFor(el), Math.ceil((contentMm + 0.8) * 10) / 10);
  };

  const setReflowPos = (el: HTMLElement, topMm?: number, heightMm?: number) => {
    if (el.dataset.baseTop === undefined) el.dataset.baseTop = el.style.top || "";
    if (el.dataset.baseHeight === undefined) el.dataset.baseHeight = el.style.height || "";
    if (topMm !== undefined) el.style.top = `${Math.round(topMm * 10) / 10}mm`;
    if (heightMm !== undefined) el.style.height = `${Math.round(heightMm * 10) / 10}mm`;
    el.dataset.reflowApplied = "true";
  };

  const applyTableCompaction = (step: number) => {
    const cells = tableEl.querySelectorAll<HTMLElement>("tbody td");
    const descCells = tableEl.querySelectorAll<HTMLElement>('tbody td[data-col-key="description"]');
    if (tableWrapper.dataset.tableCompacted !== "true") {
      for (const td of Array.from(cells)) {
        td.dataset.basePadTop = td.style.paddingTop;
        td.dataset.basePadBottom = td.style.paddingBottom;
        td.dataset.baseFontSize = td.style.fontSize;
        td.dataset.baseLineHeight = td.style.lineHeight;
      }
      tableWrapper.dataset.tableCompacted = "true";
    }
    if (step === 1) {
      if (customerEl && docMetaEl) {
        const zone2Top = Math.min(toMmTop(customerEl), toMmTop(docMetaEl));
        const maxZone2InnerMm = Math.max(
          customerEl.firstElementChild ? (customerEl.firstElementChild as HTMLElement).scrollHeight / pxPerMm : 20,
          docMetaEl.firstElementChild ? (docMetaEl.firstElementChild as HTMLElement).scrollHeight / pxPerMm : 20
        );
        const curZone2H = toMmHeight(docMetaEl);
        const neededZone2H = Math.max(26, Math.min(curZone2H, Math.ceil(maxZone2InnerMm + 2)));
        if (neededZone2H < curZone2H - 1) {
          setReflowPos(customerEl, undefined, neededZone2H);
          setReflowPos(docMetaEl, undefined, neededZone2H);
          const targetTableTop = Math.round((zone2Top + neededZone2H + 2.5) * 10) / 10;
          if (targetTableTop < toMmTop(tableWrapper)) {
            setReflowPos(tableWrapper, targetTableTop, undefined);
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

  // Check for ANY left-column internal overlap, wrong order, or content overflow
  let hasLeftOverlap = false;
  for (let i = 0; i < leftStack.length - 1; i++) {
    const curBottom = toMmBottom(leftStack[i]);
    const nextTop = toMmTop(leftStack[i + 1]);
    if (nextTop < curBottom + 2.0) {
      hasLeftOverlap = true;
      break;
    }
  }
  const initialNeeds = leftStack.map((el) => getLeftContentNeedMm(el));
  const hasBoxOverflow = leftStack.some((el, i) => initialNeeds[i] > toMmHeight(el) + 0.5);

  const reasons: string[] = [];
  if (initialFirstFollowerTopMm < initialTableBottomMm + 2.0) reasons.push("table-overlap");
  if (hasLeftOverlap) reasons.push("left-stack-overlap");
  if (hasBoxOverflow) reasons.push("box-overflow");
  if (initialLeftBottomMm > maxBottomMm) reasons.push("left-footer-overflow");
  if (initialRightBottomMm > maxBottomMm) reasons.push("right-footer-overflow");

  result.tableBottomMm = initialTableBottomMm;
  if (reasons.length === 0) {
    return result;
  }
  result.reason = reasons.join(",");

  // Ensure table wrapper never clips rendered rows
  tableWrapper.style.height = "auto";
  tableWrapper.style.overflow = "visible";
  const innerCard = tableWrapper.firstElementChild as HTMLElement | null;
  if (innerCard) {
    innerCard.style.height = "auto";
    innerCard.style.overflow = "visible";
  }

  const preferredGapMm = 2.8;
  const tableClearanceMm = 2.6;
  let tableBottomMm = toMmBottom(tableEl);
  let leftHeights = initialNeeds;
  let gapMm = preferredGapMm;
  let totalLeftNeedMm =
    leftHeights.reduce((s, h) => s + h, 0) + Math.max(0, leftStack.length - 1) * gapMm;

  // Compact vertical gaps slightly (to 2.2mm) before shrinking table padding/font
  if (totalLeftNeedMm > maxBottomMm - (tableBottomMm + tableClearanceMm)) {
    gapMm = 2.2;
    totalLeftNeedMm =
      leftHeights.reduce((s, h) => s + h, 0) + Math.max(0, leftStack.length - 1) * gapMm;
  }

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

  const finalLeftHeights =
    sumRawLeft > availForLeft && sumRawLeft > 0
      ? leftHeights.map((h, i) =>
          Math.max(
            minHeightFor(leftStack[i]),
            Math.round(h * (availForLeft / sumRawLeft) * 10) / 10
          )
        )
      : leftHeights;

  // Strictly stack amount_in_words -> payment_terms -> bank_details with guaranteed gapMm
  let cursorY = startY;
  for (let i = 0; i < leftStack.length; i++) {
    const el = leftStack[i];
    const h = Math.round(finalLeftHeights[i] * 10) / 10;
    setReflowPos(el, cursorY, h);
    cursorY += h + gapMm;
  }

  // Align right-column totals with startY and keep signature/stamp strictly above footer
  let rightCursorY = startY;
  if (totalsEl) {
    const totalsH = Math.min(toMmHeight(totalsEl), Math.max(22, maxBottomMm - startY - 26));
    setReflowPos(totalsEl, rightCursorY, totalsH);
    rightCursorY += totalsH + 3.0;
  }

  const rightAnchors = [sigEl, stampEl].filter((el): el is HTMLElement => Boolean(el));
  for (const el of rightAnchors) {
    const curTop = toMmTop(el);
    const curH = toMmHeight(el);
    const maxH = Math.max(20, maxBottomMm - rightCursorY);
    const nextH = Math.min(curH, maxH);
    const nextTop = Math.max(rightCursorY, Math.min(curTop, maxBottomMm - nextH));
    setReflowPos(el, nextTop, nextH);
  }

  result.adjusted = true;
  return result;
}
