import { supabase } from "./supabase";

export type ClauseBulletStyle = "diamond" | "disc" | "dash" | "check" | "number" | "none";
export type ClauseDensity = "compact" | "normal" | "comfortable";
export type ClausePlacement = "page1" | "page2";

export interface ClauseStyleConfig {
  headingBold?: boolean;
  headingUnderline?: boolean;
  headingVisible?: boolean;
  headingColor?: string;
  bulletStyle?: ClauseBulletStyle;
  density?: ClauseDensity;
}

export interface QuotationClauseItem {
  id: string;
  label?: string;
  text: string;
  checked: boolean;
  indent?: 0 | 1;
}

export interface QuotationClauseSection {
  id: string;
  title: string;
  placement: ClausePlacement;
  isPaymentTermsSync?: boolean;
  style?: ClauseStyleConfig;
  items: QuotationClauseItem[];
}

export interface QuotationClausesState {
  sections: QuotationClauseSection[];
  globalStyle: Required<ClauseStyleConfig>;
  page2Title?: string;
  includeTermsOnPage2?: boolean;
  includeNotesOnPage2?: boolean;
}

export interface SpecSnippet {
  id: string;
  category?: string;
  text: string;
}

export interface QuotationClausePreset {
  id: string;
  name: string;
  isDefault?: boolean;
  clauses: QuotationClausesState;
  updatedAt: string;
}

export interface CompanyQuotationLibrary {
  presets: QuotationClausePreset[];
  snippets: SpecSnippet[];
  defaultPresetId?: string | null;
  updatedAt: string;
}

export type LibraryStorageSource = "supabase" | "local";

export const DEFAULT_GLOBAL_CLAUSE_STYLE: Required<ClauseStyleConfig> = {
  headingBold: true,
  headingUnderline: true,
  headingVisible: true,
  headingColor: "",
  bulletStyle: "diamond",
  density: "normal",
};

export const BULLET_STYLE_OPTIONS: Array<{ value: ClauseBulletStyle; label: string; glyph: string }> = [
  { value: "diamond", label: "Diamond (❖)", glyph: "❖" },
  { value: "disc", label: "Bullet (•)", glyph: "•" },
  { value: "dash", label: "Dash (–)", glyph: "–" },
  { value: "check", label: "Check (✓)", glyph: "✓" },
  { value: "number", label: "Numbered (1.)", glyph: "1." },
  { value: "none", label: "None", glyph: "" },
];

export const DENSITY_OPTIONS: Array<{ value: ClauseDensity; label: string }> = [
  { value: "compact", label: "Compact" },
  { value: "normal", label: "Normal" },
  { value: "comfortable", label: "Comfortable" },
];

export function createClauseId(prefix = "cl"): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Factory starter sections — ALL items unticked by default so existing quotations
 * and blank new quotations never emit unexpected lines.
 */
export function createStarterClauseSections(): QuotationClauseSection[] {
  return [
    {
      id: "sec_operations_time",
      title: "Operations Time",
      placement: "page1",
      items: [
        { id: "op_supply_parent", label: "Supply Time:", text: "", checked: false, indent: 0 },
        {
          id: "op_supply_family",
          label: "Family Villa:",
          text: "After 15 working days after confirmation.",
          checked: false,
          indent: 1,
        },
        {
          id: "op_supply_majlis",
          label: "Majlis & Security Rooms:",
          text: "After 28 working days after advance payment.",
          checked: false,
          indent: 1,
        },
        {
          id: "op_supply_21_30",
          label: "",
          text: "21 to 30 working days from order confirmation and site handover.",
          checked: false,
          indent: 1,
        },
        {
          id: "op_delivery",
          label: "Delivery:",
          text: "Ajban, Abu Dhabi, UAE.",
          checked: false,
          indent: 0,
        },
      ],
    },
    {
      id: "sec_payment_terms",
      title: "Payment Terms",
      placement: "page1",
      isPaymentTermsSync: true,
      items: [
        {
          id: "pt_50_adv",
          text: "50% to be released with order & confirmation (Advance Payment).",
          checked: false,
          indent: 0,
        },
        {
          id: "pt_50_prog",
          text: "50% to be released based on progress on site.",
          checked: false,
          indent: 0,
        },
        {
          id: "pt_50_conf",
          text: "50% payment with order confirmation.",
          checked: false,
          indent: 0,
        },
        {
          id: "pt_30_del",
          text: "30% payment upon material delivery at site.",
          checked: false,
          indent: 0,
        },
        {
          id: "pt_20_bal",
          text: "20% balance payment after completion.",
          checked: false,
          indent: 0,
        },
        {
          id: "pt_bank_cheque",
          text: "Payments to be made via bank transfer or cheque to AL SAFWAH AL QABDHA TENTS IND L.L.C SP.",
          checked: false,
          indent: 0,
        },
      ],
    },
    {
      id: "sec_exclusions",
      title: "Exclusions",
      placement: "page1",
      items: [
        {
          id: "ex_other_scope",
          text: "Any work other than mentioned in scope of work.",
          checked: false,
          indent: 0,
        },
        { id: "ex_civil", text: "Any Civil Work.", checked: false, indent: 0 },
        { id: "ex_foundation", text: "Concrete foundation.", checked: false, indent: 0 },
      ],
    },
    {
      id: "sec_client_resp",
      title: "Client Responsibility",
      placement: "page1",
      items: [
        { id: "cr_access", text: "Access to site.", checked: false, indent: 0 },
        {
          id: "cr_storage",
          text: "Area for unloading and storage of material.",
          checked: false,
          indent: 0,
        },
        {
          id: "cr_civil",
          text: "Civil works including concrete foundation.",
          checked: false,
          indent: 0,
        },
        {
          id: "cr_crane",
          text: "Crane, boom loader, and any lifting equipment.",
          checked: false,
          indent: 0,
        },
      ],
    },
    {
      id: "sec_warranty",
      title: "Warranty",
      placement: "page1",
      items: [
        { id: "war_steel", text: "20 years for steel structure.", checked: false, indent: 0 },
        {
          id: "war_pvc",
          text: "10 years for PVC fabric from manufacturer.",
          checked: false,
          indent: 0,
        },
        { id: "war_workmanship", text: "1 year for workmanship.", checked: false, indent: 0 },
      ],
    },
    {
      id: "sec_validity",
      title: "Quotation Validity",
      placement: "page1",
      items: [
        { id: "val_2d", text: "2 Days.", checked: false, indent: 0 },
        { id: "val_30d", text: "30 Days from quotation date.", checked: false, indent: 0 },
      ],
    },
  ];
}

export function createStarterClausesState(): QuotationClausesState {
  return {
    sections: createStarterClauseSections(),
    globalStyle: { ...DEFAULT_GLOBAL_CLAUSE_STYLE },
    page2Title: "",
    includeTermsOnPage2: false,
    includeNotesOnPage2: false,
  };
}

export function createStarterSpecSnippets(): SpecSnippet[] {
  return [
    { id: "sn_steel_hollow", category: "Steel", text: "Steel Structure: Steel hollow sections" },
    { id: "sn_chs_8", category: "Steel", text: 'CHS pipe 8" Inch x 8mm.' },
    { id: "sn_chs_4", category: "Steel", text: 'CHS pipe 4" Inch x 4mm.' },
    {
      id: "sn_steel_tbd",
      category: "Steel",
      text: "Steel Hollow Section TBD after Engineer's Approval.",
    },
    { id: "sn_epoxy", category: "Paint", text: "3-coat epoxy paint system color RAL 1001." },
    {
      id: "sn_pvc_1150",
      category: "Fabric",
      text: "PVC fabric: SIOEN B6670 PVC fabric 1150GSM Belgian Made. 2-Side PVDF Glossy-SioFluo, FR, Anti-Bacterial, And UV treated. With 10 years warranty from manufacturer. Including all fixing accessories.",
    },
    {
      id: "sn_pvc_1400",
      category: "Fabric",
      text: "PVC fabric: SIOEN PVC fabric 1400GSM Belgian Made. 2-Side PVDF Glossy-SioFluo, FR, Anti-Bacterial, And UV treated. With 10 years warranty from manufacturer. Including all fixing accessories.",
    },
    {
      id: "sn_air_freight",
      category: "Delivery",
      text: "Fabric delivery: Express delivery Air Freight.",
    },
    {
      id: "sn_note_foundation",
      category: "Note",
      text: "Note: Concrete Foundation Not Included.",
    },
  ];
}

export function cloneClausesState(state: QuotationClausesState): QuotationClausesState {
  return {
    ...state,
    globalStyle: { ...DEFAULT_GLOBAL_CLAUSE_STYLE, ...(state.globalStyle || {}) },
    sections: (state.sections || []).map((sec) => ({
      ...sec,
      style: sec.style ? { ...sec.style } : undefined,
      items: (sec.items || []).map((it) => ({ ...it })),
    })),
  };
}

export function formatClauseItemText(item: Pick<QuotationClauseItem, "label" | "text">): string {
  const lbl = (item.label || "").trim();
  const body = (item.text || "").trim();
  if (lbl && body) return `${lbl} ${body}`;
  return lbl || body;
}

export function resolveEffectiveClauseStyle(
  globalStyle: ClauseStyleConfig | undefined,
  sectionStyle: ClauseStyleConfig | undefined
): Required<ClauseStyleConfig> {
  return {
    headingBold: sectionStyle?.headingBold ?? globalStyle?.headingBold ?? DEFAULT_GLOBAL_CLAUSE_STYLE.headingBold,
    headingUnderline:
      sectionStyle?.headingUnderline ?? globalStyle?.headingUnderline ?? DEFAULT_GLOBAL_CLAUSE_STYLE.headingUnderline,
    headingVisible:
      sectionStyle?.headingVisible ?? globalStyle?.headingVisible ?? DEFAULT_GLOBAL_CLAUSE_STYLE.headingVisible,
    headingColor:
      sectionStyle?.headingColor !== undefined
        ? sectionStyle.headingColor
        : globalStyle?.headingColor ?? DEFAULT_GLOBAL_CLAUSE_STYLE.headingColor,
    bulletStyle:
      sectionStyle?.bulletStyle ?? globalStyle?.bulletStyle ?? DEFAULT_GLOBAL_CLAUSE_STYLE.bulletStyle,
    density: sectionStyle?.density ?? globalStyle?.density ?? DEFAULT_GLOBAL_CLAUSE_STYLE.density,
  };
}

export function getBulletGlyph(style: ClauseBulletStyle, index: number): string {
  switch (style) {
    case "diamond":
      return "❖";
    case "disc":
      return "•";
    case "dash":
      return "–";
    case "check":
      return "✓";
    case "number":
      return `${index + 1}.`;
    case "none":
    default:
      return "";
  }
}

export function getClauseDensityMetrics(density: ClauseDensity, isPage2: boolean) {
  if (isPage2) {
    if (density === "compact") {
      return { fontPt: 8.2, headingPt: 9.0, lineHeight: 1.32, itemGapPx: 2, sectionGapPx: 10, padX: 12, padY: 8 };
    }
    if (density === "comfortable") {
      return { fontPt: 9.8, headingPt: 10.6, lineHeight: 1.56, itemGapPx: 5, sectionGapPx: 16, padX: 16, padY: 14 };
    }
    return { fontPt: 9.0, headingPt: 9.8, lineHeight: 1.44, itemGapPx: 3, sectionGapPx: 13, padX: 14, padY: 11 };
  }
  if (density === "compact") {
    return { fontPt: 6.6, headingPt: 7.0, lineHeight: 1.14, itemGapPx: 1, sectionGapPx: 3, padX: 6, padY: 3 };
  }
  if (density === "comfortable") {
    return { fontPt: 7.8, headingPt: 8.4, lineHeight: 1.32, itemGapPx: 2.5, sectionGapPx: 6, padX: 8, padY: 5 };
  }
  return { fontPt: 7.1, headingPt: 7.5, lineHeight: 1.2, itemGapPx: 1.5, sectionGapPx: 4, padX: 7, padY: 4 };
}

/**
 * Returns only sections matching placement that have at least one ticked non-empty item.
 * Empty / unticked sections are automatically hidden.
 */
export function getTickedSectionsByPlacement(
  clauses: QuotationClausesState | null | undefined,
  placement: ClausePlacement,
  options?: { excludePaymentTermsSync?: boolean }
): QuotationClauseSection[] {
  if (!clauses || !Array.isArray(clauses.sections)) return [];
  return clauses.sections
    .filter((sec) => {
      if (sec.placement !== placement) return false;
      if (options?.excludePaymentTermsSync && sec.isPaymentTermsSync) return false;
      return sec.items.some((it) => it.checked && formatClauseItemText(it).length > 0);
    })
    .map((sec) => ({
      ...sec,
      items: sec.items.filter((it) => it.checked && formatClauseItemText(it).length > 0),
    }));
}

export function hasAnyTickedClauses(
  clauses: QuotationClausesState | null | undefined,
  placement?: ClausePlacement
): boolean {
  if (!clauses || !Array.isArray(clauses.sections)) return false;
  return clauses.sections.some(
    (sec) =>
      (!placement || sec.placement === placement) &&
      sec.items.some((it) => it.checked && formatClauseItemText(it).length > 0)
  );
}

/**
 * Determines whether a quotation's clauses snapshot differs from the untouched factory
 * starter state — avoids bloating saved `notes` on quotations that don't use clauses.
 */
export function shouldPersistClausesSnapshot(
  clauses: QuotationClausesState | null | undefined
): boolean {
  if (!clauses) return false;
  if (hasAnyTickedClauses(clauses)) return true;
  if (clauses.page2Title?.trim()) return true;
  if (clauses.includeTermsOnPage2 || clauses.includeNotesOnPage2) return true;
  const starter = createStarterClausesState();
  if (JSON.stringify(clauses.globalStyle) !== JSON.stringify(starter.globalStyle)) return true;
  if (clauses.sections.length !== starter.sections.length) return true;
  for (let i = 0; i < clauses.sections.length; i++) {
    const a = clauses.sections[i];
    const b = starter.sections[i];
    if (a.id !== b.id || a.title !== b.title || a.placement !== b.placement) return true;
    if (a.style && Object.keys(a.style).length > 0) return true;
    if (a.items.length !== b.items.length) return true;
    for (let j = 0; j < a.items.length; j++) {
      if (
        (a.items[j].label || "") !== (b.items[j].label || "") ||
        a.items[j].text !== b.items[j].text ||
        (a.items[j].indent || 0) !== (b.items[j].indent || 0)
      ) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Splits multi-line pasted text cleanly into trimmed bullet strings.
 */
export function splitBulkClauseLines(raw: string): string[] {
  if (!raw) return [];
  return raw
    .split(/\r?\n/)
    .map((line) =>
      line
        .trim()
        .replace(/^(?:[-•*➢❖✓–—]|\d+[.)])\s+/, "")
        .trim()
    )
    .filter(Boolean);
}

/**
 * Checks whether a Payment Terms section is ticked and placed on Page 2.
 */
export function isPaymentTermsSectionOnPage2(
  clauses: QuotationClausesState | null | undefined
): boolean {
  if (!clauses?.sections) return false;
  return clauses.sections.some(
    (s) =>
      s.isPaymentTermsSync &&
      s.placement === "page2" &&
      s.items.some((it) => it.checked && formatClauseItemText(it).length > 0)
  );
}

/**
 * Normalizes a clause line for duplicate-free Payment Terms sync comparisons.
 */
function normClauseLine(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Extracts ticked Payment Terms lines from the clauses state.
 */
export function extractTickedPaymentTermsLines(
  clauses: QuotationClausesState | null | undefined
): string[] {
  if (!clauses?.sections) return [];
  const ptSec = clauses.sections.find((s) => s.isPaymentTermsSync);
  if (!ptSec) return [];
  return ptSec.items
    .filter((it) => it.checked)
    .map((it) => formatClauseItemText(it))
    .filter(Boolean);
}

/**
 * Syncs the Payment Terms bullet list with the `isPaymentTermsSync` section when
 * a user toggles/edits a Payment Terms checklist item (preserving unrelated custom lines).
 */
export function syncTermsListFromPaymentClauseChange(
  currentTermsList: string[],
  prevPaymentItems: QuotationClauseItem[],
  nextPaymentItems: QuotationClauseItem[]
): string[] {
  const prevMap = new Map(prevPaymentItems.map((it) => [it.id, it]));
  const result = [...currentTermsList];

  for (const nextItem of nextPaymentItems) {
    const prevItem = prevMap.get(nextItem.id);
    const nextText = formatClauseItemText(nextItem);
    const prevText = prevItem ? formatClauseItemText(prevItem) : "";
    const prevNorm = normClauseLine(prevText);
    const nextNorm = normClauseLine(nextText);

    if (!prevItem) {
      if (nextItem.checked && nextText && !result.some((l) => normClauseLine(l) === nextNorm)) {
        result.push(nextText);
      }
      continue;
    }

    if (nextItem.checked && !prevItem.checked) {
      if (nextText && !result.some((l) => normClauseLine(l) === nextNorm)) {
        result.push(nextText);
      }
    } else if (!nextItem.checked && prevItem.checked) {
      const idx = result.findIndex((l) => normClauseLine(l) === prevNorm || normClauseLine(l) === nextNorm);
      if (idx !== -1) result.splice(idx, 1);
    } else if (nextItem.checked && prevText !== nextText) {
      const idx = result.findIndex((l) => normClauseLine(l) === prevNorm);
      if (idx !== -1) {
        if (nextText) result[idx] = nextText;
        else result.splice(idx, 1);
      } else if (nextText && !result.some((l) => normClauseLine(l) === nextNorm)) {
        result.push(nextText);
      }
    }
  }

  // Handle deleted payment terms items
  const nextIds = new Set(nextPaymentItems.map((it) => it.id));
  for (const prevItem of prevPaymentItems) {
    if (!nextIds.has(prevItem.id) && prevItem.checked) {
      const prevNorm = normClauseLine(formatClauseItemText(prevItem));
      const idx = result.findIndex((l) => normClauseLine(l) === prevNorm);
      if (idx !== -1) result.splice(idx, 1);
    }
  }

  const cleaned = result.filter((l) => l.trim().length > 0);
  return cleaned.length > 0 ? cleaned : [""];
}

/**
 * Checks if a line item's description currently contains a snippet string.
 */
export function descriptionContainsSnippet(description: string, snippetText: string): boolean {
  const target = snippetText.trim();
  if (!target || !description) return false;
  return description.includes(target);
}

/**
 * Inserts a spec snippet cleanly onto a new line inside a line item description.
 */
export function insertSnippetIntoDescription(description: string, snippetText: string): string {
  const target = snippetText.trim();
  if (!target) return description;
  if (description.includes(target)) return description;
  const trimmedEnd = description.replace(/\s+$/, "");
  return trimmedEnd ? `${trimmedEnd}\n${target}` : target;
}

/**
 * Removes a spec snippet cleanly from a line item description without destroying manual edits.
 */
export function removeSnippetFromDescription(description: string, snippetText: string): string {
  const target = snippetText.trim();
  if (!target || !description) return description;
  const lines = description.split(/\r?\n/);
  const filtered = lines.filter((line) => line.trim() !== target);
  if (filtered.length !== lines.length) {
    return filtered.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  }
  return description.replace(target, "").replace(/\n{3,}/g, "\n\n").trim();
}

// ===========================================================================
// TWO-LAYER PERSISTENCE: Company-level Reusable Library (Supabase + localStorage fallback)
// ===========================================================================

const LOCAL_STORAGE_KEY_PREFIX = "dubai_erp_quotation_library_v1:";

export function getDefaultCompanyQuotationLibrary(): CompanyQuotationLibrary {
  return {
    presets: [],
    snippets: createStarterSpecSnippets(),
    defaultPresetId: null,
    updatedAt: new Date().toISOString(),
  };
}

function getLocalKey(companyId?: string | null): string {
  return `${LOCAL_STORAGE_KEY_PREFIX}${companyId || "default"}`;
}

function readLocalLibrary(companyId?: string | null): CompanyQuotationLibrary | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(getLocalKey(companyId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CompanyQuotationLibrary>;
    if (!parsed || typeof parsed !== "object") return null;
    return {
      presets: Array.isArray(parsed.presets) ? parsed.presets : [],
      snippets:
        Array.isArray(parsed.snippets) && parsed.snippets.length > 0
          ? parsed.snippets
          : createStarterSpecSnippets(),
      defaultPresetId: typeof parsed.defaultPresetId === "string" ? parsed.defaultPresetId : null,
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

function writeLocalLibrary(companyId: string | null | undefined, library: CompanyQuotationLibrary): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(getLocalKey(companyId), JSON.stringify(library));
  } catch {
    // ignore storage quota errors
  }
}

export async function loadCompanyQuotationLibrary(
  companyId?: string | null
): Promise<{ library: CompanyQuotationLibrary; source: LibraryStorageSource }> {
  const local = readLocalLibrary(companyId);

  if (companyId) {
    try {
      const { data, error } = await supabase
        .from("company_quotation_settings")
        .select("clause_presets, spec_snippets, default_preset_id, updated_at")
        .eq("company_id", companyId)
        .maybeSingle();

      if (!error && data) {
        const lib: CompanyQuotationLibrary = {
          presets: Array.isArray(data.clause_presets) ? (data.clause_presets as QuotationClausePreset[]) : [],
          snippets:
            Array.isArray(data.spec_snippets) && data.spec_snippets.length > 0
              ? (data.spec_snippets as SpecSnippet[])
              : createStarterSpecSnippets(),
          defaultPresetId: data.default_preset_id || null,
          updatedAt: data.updated_at || new Date().toISOString(),
        };
        writeLocalLibrary(companyId, lib);
        return { library: lib, source: "supabase" };
      }
      if (!error && !data) {
        return { library: local || getDefaultCompanyQuotationLibrary(), source: "supabase" };
      }
    } catch {
      // Fall back gracefully to localStorage when migration has not been applied yet
    }
  }

  return { library: local || getDefaultCompanyQuotationLibrary(), source: "local" };
}

export async function saveCompanyQuotationLibrary(
  companyId: string | null | undefined,
  library: CompanyQuotationLibrary
): Promise<{ source: LibraryStorageSource }> {
  const payload: CompanyQuotationLibrary = {
    ...library,
    updatedAt: new Date().toISOString(),
  };
  writeLocalLibrary(companyId, payload);

  if (companyId) {
    try {
      const { error } = await supabase.from("company_quotation_settings").upsert(
        {
          company_id: companyId,
          clause_presets: payload.presets,
          spec_snippets: payload.snippets,
          default_preset_id: payload.defaultPresetId || null,
          updated_at: payload.updatedAt,
        },
        { onConflict: "company_id" }
      );
      if (!error) return { source: "supabase" };
    } catch {
      // Graceful local-only fallback when migration hasn't been applied yet
    }
  }

  return { source: "local" };
}
