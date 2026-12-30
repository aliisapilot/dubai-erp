"use client";

import React, { useState, useMemo, useCallback, useDeferredValue, useRef, useEffect } from "react";
import {
  X,
  Save,
  Printer,
  FileCheck2,
  Plus,
  Trash2,
  ZoomIn,
  ZoomOut,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Maximize2,
  Minimize2,
  ChevronUp,
  ChevronDown,
  Building2,
  UserCheck,
} from "lucide-react";
import { DocumentTypeId } from "@/lib/documentDesigner";
import { CompanyDocInfo } from "./DocHeader";
import DynamicDocumentRenderer, {
  MockDocumentData,
  getDocumentPageCount,
} from "./DynamicDocumentRenderer";
import { usePersistedDocumentDesign } from "./usePersistedDocumentDesign";
import { calcLineItem, fmtAED, todayISO } from "@/lib/helpers";
import { parseDatabaseError } from "@/lib/paymentTypes";
import { NumericCellInput } from "@/components/ui/NumericCellInput";
import { stripCustomPartyTags, parseQuotationExtrasFromNotes } from "@/lib/documentCustomer";
import { generateDocumentPdfFilename } from "@/lib/documentFilename";
import PrintModal from "./PrintModal";
import CanonicalPdfPreview from "./CanonicalPdfPreview";
import QuotationClausesBuilder from "./QuotationClausesBuilder";
import SpecSnippetsPopover from "./SpecSnippetsPopover";
import {
  CompanyQuotationLibrary,
  LibraryStorageSource,
  QuotationClauseItem,
  QuotationClausesState,
  SpecSnippet,
  cloneClausesState,
  createClauseId,
  createStarterClausesState,
  createStarterSpecSnippets,
  getDefaultCompanyQuotationLibrary,
  loadCompanyQuotationLibrary,
  saveCompanyQuotationLibrary,
  shouldPersistClausesSnapshot,
  syncTermsListFromPaymentClauseChange,
} from "@/lib/quotationClauses";

export interface EditorLineItem {
  id?: string;
  product_id?: string;
  description: string;
  quantity: number;
  unit: string;
  unit_price: number;
  discount_pct: number;
  vat_rate: number;
  taxable_amount: number;
  vat_amount: number;
  line_total: number;
}

export interface DocumentEditorFormState {
  customer_id: string;
  project_id: string;
  invoice_date: string;
  supply_date: string;
  due_date?: string;
  payment_terms: string;
  status: string;
  notes: string;
  terms?: string;
  supply_time?: string;
  custom_headline?: string;
  custom_text?: string;
  custom_section_on_page_2?: boolean;
  terms_on_page_2?: boolean;
  notes_on_page_2?: boolean;
  clauses_snapshot?: QuotationClausesState | null;
  party_mode?: "existing" | "custom";
  is_custom_customer?: boolean;
  is_custom_supplier?: boolean;
  customer_name?: string;
  customer_trn?: string | null;
  customer_address?: string | null;
  contact_person?: string | null;
  contact_number?: string | null;
  contact_email?: string | null;
  custom_project_name?: string | null;
  supplier_name?: string;
  supplier_trn?: string | null;
  supplier_address?: string | null;
}

export const PRESET_PAYMENT_TERMS = [
  {
    name: "50% Advance / 50% Balance (Standard)",
    terms: [
      "Advance 50% to be released along with order confirmation.",
      "Balance 50% to be released after completion.",
    ],
  },
  {
    name: "100% Advance Payment",
    terms: ["100% advance payment against proforma invoice."],
  },
  {
    name: "30 Days Credit",
    terms: ["100% payment within 30 days from invoice date."],
  },
  {
    name: "30% Advance / 60% Delivery / 10% Handover",
    terms: [
      "30% advance on confirmation.",
      "60% upon delivery of materials at site.",
      "10% after completion & handover.",
    ],
  },
  {
    name: "Cash on Delivery (COD)",
    terms: ["100% payment on delivery and physical inspection."],
  },
];

export interface DocumentSplitScreenEditorProps {
  isOpen: boolean;
  onClose: () => void;
  documentType: DocumentTypeId;
  documentTitle?: string;
  documentNumberLabel?: string;
  company: CompanyDocInfo | null;
  initialInvoice?: {
    id?: string;
    invoice_number?: string | null;
    quotation_number?: string | null;
    proforma_number?: string | null;
    purchase_order_number?: string | null;
    delivery_note_number?: string | null;
    customer_id?: string | null;
    supplier_id?: string | null;
    project_id?: string | null;
    invoice_date?: string | null;
    quotation_date?: string | null;
    proforma_date?: string | null;
    order_date?: string | null;
    delivery_date?: string | null;
    supply_date?: string | null;
    due_date?: string | null;
    valid_until?: string | null;
    expiry_date?: string | null;
    expected_date?: string | null;
    payment_terms?: string | null;
    status?: string | null;
    notes?: string | null;
    terms?: string | null;
    supply_time?: string | null;
    custom_headline?: string | null;
    custom_text?: string | null;
    custom_section_on_page_2?: boolean | null;
    terms_on_page_2?: boolean | null;
    notes_on_page_2?: boolean | null;
    clauses_snapshot?: QuotationClausesState | null;
    subtotal?: number | null;
    vat_amount?: number | null;
    total_amount?: number | null;
    customer_name?: string | null;
    customer_address?: string | null;
    customer_trn?: string | null;
    contact_person?: string | null;
    contact_number?: string | null;
    contact_mobile?: string | null;
    contact_email?: string | null;
    custom_project_name?: string | null;
    is_custom_customer?: boolean | null;
    supplier_name?: string | null;
    supplier_address?: string | null;
    supplier_trn?: string | null;
    is_custom_supplier?: boolean | null;
    custom_customer?: unknown;
    custom_supplier?: unknown;
  } | null;
  initialLines?: EditorLineItem[];
  customers?: Array<{
    id: string;
    name: string | null;
    customer_code?: string | null;
    trn?: string | null;
    address?: string | null;
    contact_person?: string | null;
    phone?: string | null;
    mobile?: string | null;
    email?: string | null;
    active?: boolean | null;
  }>;
  suppliers?: Array<{
    id: string;
    name: string | null;
    supplier_code?: string | null;
    trn?: string | null;
    address?: string | null;
    contact_person?: string | null;
    phone?: string | null;
    email?: string | null;
    active?: boolean | null;
  }>;
  partyType?: "customer" | "supplier";
  partyLabel?: string;
  projects?: Array<{ id: string; project_number: string; name: string }>;
  products?: Array<{
    id: string;
    name: string | null;
    sku?: string | null;
    selling_price?: number | null;
    cost_price?: number | null;
    vat_rate?: number | null;
    unit?: string | null;
    description?: string | null;
  }>;
  onSave: (payload: {
    form: DocumentEditorFormState;
    lines: EditorLineItem[];
    subtotal: number;
    vat_amount: number;
    total_amount: number;
    exportAfterSave?: boolean;
  }) => Promise<void>;
  saving?: boolean;
  onRename?: () => void;
}

const emptyLine = (): EditorLineItem => ({
  product_id: "",
  description: "",
  quantity: 1,
  unit: "Nos",
  unit_price: 0,
  discount_pct: 0,
  vat_rate: 5,
  taxable_amount: 0,
  vat_amount: 0,
  line_total: 0,
});

function recalc(item: EditorLineItem): EditorLineItem {
  const { taxable, vatAmount, lineTotal } = calcLineItem(
    item.quantity,
    item.unit_price,
    item.discount_pct,
    item.vat_rate
  );
  return {
    ...item,
    taxable_amount: taxable,
    vat_amount: vatAmount,
    line_total: lineTotal,
  };
}

function parseTermsToList(raw?: string | null): string[] {
  if (!raw) return [];
  const clean = stripCustomPartyTags(raw);
  if (!clean) return [];
  const lines = clean
    .split(/\r?\n/)
    .map((t) => t.trim().replace(/^[-•*➢]\s*/, ""))
    .filter(Boolean);
  return lines.length > 0 ? lines : [];
}

interface DimensionQtyMismatch {
  label: string;
  expectedArea: number;
  qty: number;
}

/**
 * Best-effort editor-only hint when a line item description contains an explicit LxW
 * dimension whose computed area (in m²) differs from the entered manual QTY.
 * Never auto-overwrites user input and never renders in preview or PDF.
 */
function getDimensionQtyMismatch(
  description: string,
  quantity: number
): DimensionQtyMismatch | null {
  const qty = Number(quantity);
  if (!description || !Number.isFinite(qty) || qty <= 0) return null;

  const pattern = /(\d+(?:\.\d+)?)\s*(m|mtr|mtrs|cm|mm)?\s*[x×*]\s*(\d+(?:\.\d+)?)\s*(m|mtr|mtrs|cm|mm)?\b/gi;
  const candidates: Array<{ label: string; expectedArea: number; hasMeterUnit: boolean }> = [];

  let match: RegExpExecArray | null;
  while ((match = pattern.exec(description)) !== null) {
    const afterMatch = description.slice(match.index + match[0].length);
    // Ignore 3D profiles like "100x50x3mm"
    if (/^\s*[x×*]\s*\d/i.test(afterMatch)) continue;

    const rawL = parseFloat(match[1]);
    const unitL = (match[2] || "").toLowerCase();
    const rawW = parseFloat(match[3]);
    const unitW = (match[4] || "").toLowerCase();
    if (!Number.isFinite(rawL) || !Number.isFinite(rawW) || rawL <= 0 || rawW <= 0) continue;

    const effectiveUnit = unitW || unitL;
    if (effectiveUnit === "mm" && rawL < 1000 && rawW < 1000) continue;
    if (effectiveUnit === "cm" && rawL < 100 && rawW < 100) continue;

    const factor = effectiveUnit === "mm" ? 0.001 : effectiveUnit === "cm" ? 0.01 : 1;
    const expectedArea = Math.round(rawL * factor * (rawW * factor) * 100) / 100;
    if (!Number.isFinite(expectedArea) || expectedArea <= 0) continue;

    const hasMeterUnit =
      effectiveUnit === "m" || effectiveUnit === "mtr" || effectiveUnit === "mtrs";
    candidates.push({ label: match[0].trim(), expectedArea, hasMeterUnit });
  }

  if (candidates.length === 0) return null;
  const chosen = candidates.find((c) => c.hasMeterUnit) || candidates[0];
  if (Math.abs(qty - chosen.expectedArea) <= 0.05) return null;

  return {
    label: chosen.label,
    expectedArea: chosen.expectedArea,
    qty,
  };
}

interface AutoGrowTextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  minHeightPx?: number;
  maxHeightPx?: number;
}

function AutoGrowTextarea({
  value,
  minHeightPx = 88,
  maxHeightPx = 420,
  className = "",
  style,
  ...rest
}: AutoGrowTextareaProps) {
  const ref = useRef<HTMLTextAreaElement>(null);

  const adjustHeight = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    const nextHeight = Math.min(maxHeightPx, Math.max(minHeightPx, el.scrollHeight));
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > maxHeightPx ? "auto" : "hidden";
  }, [minHeightPx, maxHeightPx]);

  useEffect(() => {
    adjustHeight();
  }, [value, adjustHeight]);

  useEffect(() => {
    window.addEventListener("resize", adjustHeight);
    return () => window.removeEventListener("resize", adjustHeight);
  }, [adjustHeight]);

  return (
    <textarea
      ref={ref}
      value={value}
      className={className}
      style={{ minHeight: `${minHeightPx}px`, ...style }}
      {...rest}
    />
  );
}

function DocumentSplitScreenEditorWorkspace({
  onClose,
  documentType,
  documentTitle = "Document",
  documentNumberLabel,
  company,
  initialInvoice,
  initialLines,
  customers = [],
  suppliers = [],
  partyType = "customer",
  partyLabel,
  projects = [],
  products = [],
  onSave,
  saving = false,
  onRename,
}: DocumentSplitScreenEditorProps) {
  const design = usePersistedDocumentDesign(company?.id, documentType);

  const effectiveDocNumber =
    initialInvoice?.invoice_number ||
    initialInvoice?.quotation_number ||
    initialInvoice?.proforma_number ||
    initialInvoice?.purchase_order_number ||
    initialInvoice?.delivery_note_number ||
    null;

  const initialPrimaryDate =
    initialInvoice?.invoice_date ||
    initialInvoice?.quotation_date ||
    initialInvoice?.proforma_date ||
    initialInvoice?.order_date ||
    initialInvoice?.delivery_date ||
    todayISO();

  const initialSecondaryDate =
    initialInvoice?.supply_date ||
    initialInvoice?.valid_until ||
    initialInvoice?.expiry_date ||
    initialInvoice?.expected_date ||
    todayISO();

  const initialQuotationExtras = parseQuotationExtrasFromNotes(initialInvoice?.notes);

  const [form, setForm] = useState<DocumentEditorFormState>(() => ({
    customer_id: initialInvoice?.customer_id || initialInvoice?.supplier_id || "",
    project_id: initialInvoice?.project_id || "",
    invoice_date: initialPrimaryDate,
    supply_date: initialSecondaryDate,
    due_date: initialInvoice?.due_date || "",
    payment_terms: stripCustomPartyTags(initialInvoice?.payment_terms) || "30 days",
    status: initialInvoice?.status || "draft",
    notes: stripCustomPartyTags(initialInvoice?.notes) || "",
    terms: stripCustomPartyTags(initialInvoice?.terms) || "",
    supply_time: initialInvoice?.supply_time || initialQuotationExtras?.supply_time || "",
    custom_headline: initialInvoice?.custom_headline || initialQuotationExtras?.custom_headline || "",
    custom_text: initialInvoice?.custom_text || initialQuotationExtras?.custom_text || "",
    custom_section_on_page_2: Boolean(
      initialInvoice?.custom_section_on_page_2 ?? initialQuotationExtras?.custom_section_on_page_2
    ),
    terms_on_page_2: Boolean(
      initialInvoice?.terms_on_page_2 ?? initialQuotationExtras?.terms_on_page_2
    ),
    notes_on_page_2: Boolean(
      initialInvoice?.notes_on_page_2 ?? initialQuotationExtras?.notes_on_page_2
    ),
  }));

  const [clausesState, setClausesState] = useState<QuotationClausesState>(() => {
    const existing = initialInvoice?.clauses_snapshot || initialQuotationExtras?.clauses_snapshot;
    return existing ? cloneClausesState(existing) : createStarterClausesState();
  });

  const [companyLibrary, setCompanyLibrary] = useState<CompanyQuotationLibrary>(() =>
    getDefaultCompanyQuotationLibrary()
  );
  const [libraryStorage, setLibraryStorage] = useState<LibraryStorageSource>("local");

  const isSupplierParty = partyType === "supplier";
  const partyLabelSingle = isSupplierParty ? "Supplier" : "Customer";

  const initiallyCustom = Boolean(
    initialInvoice?.is_custom_customer ||
    initialInvoice?.is_custom_supplier ||
    (!initialInvoice?.customer_id && !initialInvoice?.supplier_id && (initialInvoice?.customer_name || initialInvoice?.supplier_name))
  );

  const [partyMode, setPartyMode] = useState<"existing" | "custom">(
    initiallyCustom ? "custom" : "existing"
  );

  const initialMasterParty = isSupplierParty
    ? suppliers.find((s) => s.id === (initialInvoice?.supplier_id || initialInvoice?.customer_id))
    : customers.find((c) => c.id === initialInvoice?.customer_id);

  const [customParty, setCustomParty] = useState<{
    name: string;
    address: string;
    contact_person: string;
    phone: string;
    email: string;
    trn: string;
    project_name: string;
  }>(() => ({
    name: initialInvoice?.customer_name || initialInvoice?.supplier_name || initialMasterParty?.name || "",
    address: initialInvoice?.customer_address || initialInvoice?.supplier_address || initialMasterParty?.address || "",
    contact_person: initialInvoice?.contact_person || (initialInvoice as Record<string, unknown>)?.vendor_contact as string || initialMasterParty?.contact_person || "",
    phone:
      initialInvoice?.contact_number ||
      (initialInvoice as Record<string, unknown>)?.contact_mobile as string ||
      (initialInvoice as Record<string, unknown>)?.vendor_mobile as string ||
      (initialMasterParty as { mobile?: string | null; phone?: string | null } | undefined)?.mobile ||
      initialMasterParty?.phone ||
      "",
    email: initialInvoice?.contact_email || (initialInvoice as Record<string, unknown>)?.vendor_email as string || initialMasterParty?.email || "",
    trn: initialInvoice?.customer_trn || initialInvoice?.supplier_trn || (initialInvoice as Record<string, unknown>)?.vendor_trn as string || initialMasterParty?.trn || "",
    project_name: (initialInvoice as Record<string, unknown>)?.custom_project_name as string || "",
  }));

  const [showSnapshotOverride, setShowSnapshotOverride] = useState<boolean>(() => {
    const savedName = (initialInvoice?.customer_name || initialInvoice?.supplier_name || "").trim();
    const masterName = (initialMasterParty?.name || "").trim();
    return Boolean(savedName && masterName && savedName !== masterName);
  });

  // Editable bullet terms state
  const [termsList, setTermsList] = useState<string[]>(() => {
    const parsed = parseTermsToList(initialInvoice?.payment_terms);
    const fallback = stripCustomPartyTags(initialInvoice?.payment_terms) || "30 days";
    return parsed.length > 0 ? parsed : [fallback];
  });

  // Load company-level reusable presets & spec snippets library (Supabase + localStorage fallback)
  useEffect(() => {
    if (documentType !== "quotation") return;
    let active = true;
    void loadCompanyQuotationLibrary(company?.id).then(({ library, source }) => {
      if (!active) return;
      setCompanyLibrary(library);
      setLibraryStorage(source);
      const hasSavedSnapshot = Boolean(
        initialInvoice?.id ||
          initialInvoice?.clauses_snapshot ||
          initialQuotationExtras?.clauses_snapshot
      );
      if (!hasSavedSnapshot && library.defaultPresetId) {
        const defPreset = library.presets.find((p) => p.id === library.defaultPresetId);
        if (defPreset) {
          const cloned = cloneClausesState(defPreset.clauses);
          setClausesState(cloned);
          const ptSec = cloned.sections.find((s) => s.isPaymentTermsSync);
          if (ptSec) {
            const synced = syncTermsListFromPaymentClauseChange([], [], ptSec.items);
            if (synced.some((t) => t.trim())) {
              setTermsList(synced);
              setForm((prev) => ({
                ...prev,
                payment_terms: synced.filter((t) => t.trim()).join("\n"),
              }));
            }
          }
        }
      }
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [company?.id, documentType]);

  const [lines, setLines] = useState<EditorLineItem[]>(() => {
    if (initialLines && initialLines.length > 0) {
      return initialLines.map(recalc);
    }
    return [emptyLine()];
  });

  const [activeTabMobile, setActiveTabMobile] = useState<"form" | "preview">("form");
  const [previewFullscreen, setPreviewFullscreen] = useState<boolean>(false);
  const [zoom, setZoom] = useState<number>(0.85);
  const [previewPage, setPreviewPage] = useState<number>(1);
  const [livePreviewMode, setLivePreviewMode] = useState<"instant" | "canonical">("instant");
  const [canonicalPageCount, setCanonicalPageCount] = useState<number>(1);
  const [isPreviewUpdating, setIsPreviewUpdating] = useState<boolean>(false);
  const [dirty, setDirty] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [isPrintModalOpen, setIsPrintModalOpen] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const leftPanelRef = useRef<HTMLDivElement>(null);
  const previewScrollRef = useRef<HTMLDivElement>(null);

  const handleFitWidth = useCallback(() => {
    if (!previewScrollRef.current || !design.layout) return;
    const padding = 64;
    const availableWidth = previewScrollRef.current.clientWidth - padding;
    const docWidthPx = (design.layout.page.widthMm || 210) * 3.7795296;
    if (docWidthPx > 0 && availableWidth > 0) {
      const calculated = Math.min(1.5, Math.max(0.3, Number((availableWidth / docWidthPx).toFixed(2))));
      setZoom(calculated);
    }
  }, [design.layout]);

  const handleFitPage = useCallback(() => {
    if (!previewScrollRef.current || !design.layout) return;
    const paddingX = 64;
    const paddingY = 64;
    const availableWidth = previewScrollRef.current.clientWidth - paddingX;
    const availableHeight = previewScrollRef.current.clientHeight - paddingY;
    const docWidthPx = (design.layout.page.widthMm || 210) * 3.7795296;
    const docHeightPx = (design.layout.page.heightMm || 297) * 3.7795296;
    if (docWidthPx > 0 && docHeightPx > 0 && availableWidth > 0 && availableHeight > 0) {
      const scaleX = availableWidth / docWidthPx;
      const scaleY = availableHeight / docHeightPx;
      const calculated = Math.min(1.5, Math.max(0.3, Number(Math.min(scaleX, scaleY).toFixed(2))));
      setZoom(calculated);
    }
  }, [design.layout]);

  const scrollToTopError = useCallback((msg?: string) => {
    if (msg) setError(msg);
    setActiveTabMobile("form");
    if (leftPanelRef.current) {
      leftPanelRef.current.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  const isIssuedOriginal =
    (initialInvoice?.status || "").toLowerCase() === "issued" ||
    (initialInvoice?.status || "") === "Final" ||
    (initialInvoice?.status || "").toLowerCase() === "paid" ||
    (initialInvoice?.status || "").toLowerCase() === "partially_paid";

  const [isUnlockedForEdit, setIsUnlockedForEdit] = useState<boolean>(!isIssuedOriginal);
  const isFormDisabled = isIssuedOriginal && !isUnlockedForEdit;

  // Lookup maps
  const custMap = useMemo(() => Object.fromEntries(customers.map((c) => [c.id, c])), [customers]);
  const suppMap = useMemo(() => Object.fromEntries(suppliers.map((s) => [s.id, s])), [suppliers]);
  const projMap = useMemo(() => Object.fromEntries(projects.map((p) => [p.id, p])), [projects]);

  const selectedCustomer = partyType === "customer" ? custMap[form.customer_id] : null;
  const selectedSupplier = partyType === "supplier" ? suppMap[form.customer_id] : null;
  const selectedProject = projMap[form.project_id];

  // Financial calculations
  const totals = useMemo(() => {
    const sub = lines.reduce((s, l) => s + l.taxable_amount, 0);
    const vat = lines.reduce((s, l) => s + l.vat_amount, 0);
    return { sub, vat, total: sub + vat };
  }, [lines]);

  // Line manipulation handlers
  const handleProductSelect = useCallback(
    (idx: number, pid: string) => {
      const prod = products.find((p) => p.id === pid);
      const lineDesc = prod?.description
        ? `${prod.name || ""} - ${prod.description}`.trim()
        : prod?.name || "";
      setLines((prev) =>
        prev.map((l, i) =>
          i !== idx
            ? l
            : recalc({
                ...l,
                product_id: pid,
                description: lineDesc || l.description,
                unit: prod?.unit || l.unit || "Nos",
                unit_price:
                  partyType === "supplier"
                    ? prod?.cost_price ?? prod?.selling_price ?? l.unit_price
                    : prod?.selling_price ?? l.unit_price,
                vat_rate: prod?.vat_rate ?? 5,
              })
        )
      );
      setDirty(true);
    },
    [products, partyType]
  );

  const handleUpdateLine = useCallback((idx: number, patch: Partial<EditorLineItem>) => {
    setLines((prev) => prev.map((l, i) => (i !== idx ? l : recalc({ ...l, ...patch }))));
    setDirty(true);
  }, []);

  const handleAddLine = useCallback(() => {
    setLines((prev) => [...prev, emptyLine()]);
    setDirty(true);
  }, []);

  const handleRemoveLine = useCallback((idx: number) => {
    setLines((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((_, i) => i !== idx);
    });
    setDirty(true);
  }, []);

  const handleFormChange = (key: keyof DocumentEditorFormState, val: string) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    setDirty(true);
  };

  const handleToggleChange = (
    key: "custom_section_on_page_2" | "terms_on_page_2" | "notes_on_page_2",
    checked: boolean
  ) => {
    setForm((prev) => ({ ...prev, [key]: checked }));
    setDirty(true);
  };

  const handleClausesChange = (
    nextClauses: QuotationClausesState,
    paymentSyncInfo?: { prev: QuotationClauseItem[]; next: QuotationClauseItem[] }
  ) => {
    setClausesState(nextClauses);
    if (paymentSyncInfo) {
      const updatedTerms = syncTermsListFromPaymentClauseChange(
        termsList,
        paymentSyncInfo.prev,
        paymentSyncInfo.next
      );
      setTermsList(updatedTerms);
      const joined = updatedTerms.filter((t) => t.trim().length > 0).join("\n");
      setForm((prev) => ({
        ...prev,
        payment_terms: joined,
        terms_on_page_2: nextClauses.includeTermsOnPage2 ?? prev.terms_on_page_2,
        notes_on_page_2: nextClauses.includeNotesOnPage2 ?? prev.notes_on_page_2,
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        terms_on_page_2: nextClauses.includeTermsOnPage2 ?? prev.terms_on_page_2,
        notes_on_page_2: nextClauses.includeNotesOnPage2 ?? prev.notes_on_page_2,
      }));
    }
    setDirty(true);
  };

  const persistLibraryUpdate = async (nextLib: CompanyQuotationLibrary) => {
    setCompanyLibrary(nextLib);
    const { source } = await saveCompanyQuotationLibrary(company?.id, nextLib);
    setLibraryStorage(source);
  };

  const handleSaveNewPreset = async (name: string, clauses: QuotationClausesState) => {
    const newPreset = {
      id: createClauseId("preset"),
      name,
      clauses: cloneClausesState(clauses),
      updatedAt: new Date().toISOString(),
    };
    await persistLibraryUpdate({
      ...companyLibrary,
      presets: [...companyLibrary.presets, newPreset],
    });
  };

  const handleUpdatePreset = async (presetId: string, clauses: QuotationClausesState) => {
    await persistLibraryUpdate({
      ...companyLibrary,
      presets: companyLibrary.presets.map((p) =>
        p.id !== presetId
          ? p
          : { ...p, clauses: cloneClausesState(clauses), updatedAt: new Date().toISOString() }
      ),
    });
  };

  const handleRenamePreset = async (presetId: string, newName: string) => {
    await persistLibraryUpdate({
      ...companyLibrary,
      presets: companyLibrary.presets.map((p) =>
        p.id !== presetId ? p : { ...p, name: newName, updatedAt: new Date().toISOString() }
      ),
    });
  };

  const handleDeletePreset = async (presetId: string) => {
    await persistLibraryUpdate({
      ...companyLibrary,
      presets: companyLibrary.presets.filter((p) => p.id !== presetId),
      defaultPresetId:
        companyLibrary.defaultPresetId === presetId ? null : companyLibrary.defaultPresetId,
    });
  };

  const handleSetDefaultPreset = async (presetId: string | null) => {
    await persistLibraryUpdate({
      ...companyLibrary,
      defaultPresetId: presetId,
    });
  };

  const handleResetFactoryDefaults = async () => {
    await persistLibraryUpdate({
      presets: [],
      snippets: createStarterSpecSnippets(),
      defaultPresetId: null,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSnippetsChange = (nextSnippets: SpecSnippet[]) => {
    void persistLibraryUpdate({ ...companyLibrary, snippets: nextSnippets });
  };

  const handleSelectExistingParty = (newId: string) => {
    setForm((prev) => ({ ...prev, customer_id: newId }));
    if (newId) {
      const found = isSupplierParty ? suppMap[newId] : custMap[newId];
      if (found) {
        setCustomParty((prev) => ({
          ...prev,
          name: found.name || "",
          address: found.address || "",
          contact_person: found.contact_person || "",
          phone: (found as { mobile?: string | null; phone?: string | null }).mobile || found.phone || "",
          email: found.email || "",
          trn: found.trn || "",
        }));
      }
    }
    setDirty(true);
  };

  // Payment terms bullet manipulation handlers
  const syncTerms = (newList: string[]) => {
    setTermsList(newList);
    const joined = newList.filter((t) => t.trim().length > 0).join("\n");
    setForm((prev) => ({ ...prev, payment_terms: joined }));
    setDirty(true);
  };

  const handleAddTerm = () => {
    syncTerms([...termsList, ""]);
  };

  const handleUpdateTerm = (idx: number, val: string) => {
    const updated = [...termsList];
    updated[idx] = val;
    syncTerms(updated);
  };

  const handleRemoveTerm = (idx: number) => {
    const updated = termsList.filter((_, i) => i !== idx);
    syncTerms(updated.length > 0 ? updated : [""]);
  };

  const handleMoveTerm = (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= termsList.length) return;
    const updated = [...termsList];
    const [moved] = updated.splice(idx, 1);
    updated.splice(targetIdx, 0, moved);
    syncTerms(updated);
  };

  const handleApplyPreset = (presetTerms: string[]) => {
    syncTerms([...presetTerms]);
  };

  const handlePasteTerm = (idx: number, e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text/plain");
    if (!pasted || !/\r?\n/.test(pasted)) return;

    const splitLines = pasted
      .split(/\r?\n/)
      .map((line) => line.trim().replace(/^[-•*➢]\s*/, "").trim())
      .filter(Boolean);

    if (splitLines.length === 0) {
      e.preventDefault();
      return;
    }

    e.preventDefault();
    const input = e.currentTarget;
    const existing = termsList[idx] || "";
    const start = input.selectionStart ?? existing.length;
    const end = input.selectionEnd ?? existing.length;

    const updated = [...termsList];
    if (!existing.trim()) {
      updated.splice(idx, 1, ...splitLines);
    } else {
      const before = existing.slice(0, start);
      const after = existing.slice(end);
      const merged: string[] = [];
      if (splitLines.length === 1) {
        merged.push(`${before}${splitLines[0]}${after}`.trim());
      } else {
        merged.push(`${before}${splitLines[0]}`.trim());
        for (let i = 1; i < splitLines.length - 1; i++) {
          merged.push(splitLines[i]);
        }
        merged.push(`${splitLines[splitLines.length - 1]}${after}`.trim());
      }
      updated.splice(idx, 1, ...merged.filter(Boolean));
    }

    syncTerms(updated.length > 0 ? updated : [""]);
  };

  // Construct real-time MockDocumentData for the Live PDF preview
  const previewData: MockDocumentData = useMemo(() => {
    const isNew = !effectiveDocNumber;
    const effectiveNumber = isNew ? "[DRAFT - Assigned on Save]" : effectiveDocNumber;

    const isCustom = partyMode === "custom";
    const fallbackName = isSupplierParty ? "Supplier / Vendor Name" : "Customer / Client Name";

    const partyName =
      customParty.name.trim() ||
      (isCustom
        ? fallbackName
        : isSupplierParty
        ? selectedSupplier?.name || fallbackName
        : selectedCustomer?.name || fallbackName);

    const partyTrn =
      customParty.trn.trim() ||
      (!isCustom
        ? isSupplierParty
          ? selectedSupplier?.trn || undefined
          : selectedCustomer?.trn || undefined
        : undefined);

    const partyAddress =
      customParty.address.trim() ||
      (!isCustom
        ? isSupplierParty
          ? selectedSupplier?.address || undefined
          : selectedCustomer?.address || undefined
        : undefined);

    const partyContact =
      customParty.contact_person.trim() ||
      (!isCustom
        ? isSupplierParty
          ? selectedSupplier?.contact_person || undefined
          : selectedCustomer?.contact_person || undefined
        : undefined);

    const partyPhone =
      customParty.phone.trim() ||
      (!isCustom
        ? isSupplierParty
          ? selectedSupplier?.phone || undefined
          : selectedCustomer?.phone || selectedCustomer?.mobile || undefined
        : undefined);

    const partyEmail =
      customParty.email.trim() ||
      (!isCustom
        ? isSupplierParty
          ? selectedSupplier?.email || undefined
          : selectedCustomer?.email || undefined
        : undefined);

    const effectiveProjectName = customParty.project_name.trim()
      ? customParty.project_name.trim()
      : selectedProject?.name || undefined;

    return {
      document_number: effectiveNumber,
      document_date: form.invoice_date,
      supply_date: form.supply_date,
      due_date: form.due_date,
      status: form.status,
      customer_name: partyName,
      customer_trn: partyTrn,
      customer_address: partyAddress,
      supplier_name: isSupplierParty ? partyName : undefined,
      contact_person: partyContact,
      contact_number: partyPhone,
      contact_email: partyEmail,
      project_name: effectiveProjectName,
      project_number: selectedProject?.project_number || undefined,
      payment_terms: stripCustomPartyTags(form.payment_terms),
      terms_conditions: (() => {
        const cleanTerms = stripCustomPartyTags(form.terms).trim();
        const cleanPaymentTerms = stripCustomPartyTags(form.payment_terms).trim();
        return cleanTerms && cleanTerms !== cleanPaymentTerms ? cleanTerms : undefined;
      })(),
      supply_time: form.supply_time?.trim() || undefined,
      custom_headline: form.custom_headline?.trim() || undefined,
      custom_text: form.custom_text?.trim() || undefined,
      custom_section_on_page_2: Boolean(form.custom_section_on_page_2),
      terms_on_page_2: Boolean(form.terms_on_page_2),
      notes_on_page_2: Boolean(form.notes_on_page_2),
      clauses_snapshot:
        documentType === "quotation" && shouldPersistClausesSnapshot(clausesState)
          ? clausesState
          : null,
      notes: stripCustomPartyTags(form.notes),
      subtotal: totals.sub,
      vat_amount: totals.vat,
      total_amount: totals.total,
      items: lines.map((l) => ({
        description: l.description || "Description",
        quantity: l.quantity,
        unit: l.unit,
        unit_price: l.unit_price,
        discount: l.discount_pct,
        vat_rate: l.vat_rate,
        vat_amount: l.vat_amount,
        line_total: l.line_total,
      })),
    };
  }, [
    effectiveDocNumber,
    partyMode,
    customParty,
    isSupplierParty,
    selectedCustomer,
    selectedSupplier,
    selectedProject,
    form,
    totals,
    lines,
    documentType,
    clausesState,
  ]);

  // Defer heavy pagination/preview updates so keystrokes into inputs remain <1ms
  const deferredPreviewData = useDeferredValue(previewData);

  const totalPreviewPages = useMemo(() => {
    if (!design.layout) return 1;
    return getDocumentPageCount(
      design.layout,
      deferredPreviewData.items.length,
      deferredPreviewData.items,
      deferredPreviewData
    );
  }, [design.layout, deferredPreviewData]);

  const canonicalFilename = useMemo(() => {
    if (livePreviewMode !== "canonical") return "";
    return generateDocumentPdfFilename({
      docType: documentType,
      docNumber: effectiveDocNumber || deferredPreviewData.document_number || undefined,
      partyName: isSupplierParty ? deferredPreviewData.supplier_name : deferredPreviewData.customer_name,
      customerName: deferredPreviewData.customer_name,
      supplierName: deferredPreviewData.supplier_name,
      projectName: deferredPreviewData.project_name,
      scopeOfWork: deferredPreviewData.scope_of_work,
      subject: (deferredPreviewData as { subject?: string }).subject,
      notes: deferredPreviewData.notes,
      items: deferredPreviewData.items,
      date: deferredPreviewData.document_date,
    }).filename;
  }, [livePreviewMode, documentType, effectiveDocNumber, deferredPreviewData, isSupplierParty]);

  const canonicalRevisionKey = useMemo(() => {
    if (livePreviewMode !== "canonical" || !design.layout) return "";
    return JSON.stringify({ previewData: deferredPreviewData, layout: design.layout });
  }, [livePreviewMode, deferredPreviewData, design.layout]);

  const handleClose = () => {
    if (dirty) {
      if (!confirm("You have unsaved changes in this document. Discard changes and close?")) {
        return;
      }
    }
    onClose();
  };

  const statusOptions = useMemo(() => {
    if (documentType === "proforma_invoice") {
      return [
        { value: "draft", label: "Draft" },
        { value: "sent", label: "Sent" },
        { value: "accepted", label: "Accepted / Approved" },
        { value: "invoiced", label: "Invoiced / Converted" },
        { value: "cancelled", label: "Cancelled" },
      ];
    }
    if (documentType === "quotation") {
      return [
        { value: "draft", label: "Draft" },
        { value: "sent", label: "Sent" },
        { value: "accepted", label: "Accepted" },
        { value: "rejected", label: "Rejected" },
        { value: "expired", label: "Expired" },
      ];
    }
    if (documentType === "purchase_order") {
      return [
        { value: "draft", label: "Draft" },
        { value: "sent", label: "Sent" },
        { value: "approved", label: "Approved" },
        { value: "received", label: "Received" },
        { value: "cancelled", label: "Cancelled" },
      ];
    }
    if (documentType === "delivery_note") {
      return [
        { value: "draft", label: "Draft" },
        { value: "dispatched", label: "Dispatched" },
        { value: "delivered", label: "Delivered" },
        { value: "cancelled", label: "Cancelled" },
      ];
    }
    return [
      { value: "draft", label: "Draft" },
      { value: "issued", label: "Final / Issued" },
      { value: "paid", label: "Paid" },
      { value: "partially_paid", label: "Partially Paid" },
      { value: "cancelled", label: "Cancelled" },
    ];
  }, [documentType]);

  const handleSaveDocument = async (targetStatus?: string, options?: { exportAfterSave?: boolean }) => {
    if (isSubmitting || saving) return;

    let effectivePartyMode = partyMode;
    if (effectivePartyMode === "existing" && !form.customer_id && customParty.name.trim()) {
      effectivePartyMode = "custom";
      setPartyMode("custom");
    } else if (effectivePartyMode === "custom" && !customParty.name.trim() && form.customer_id) {
      effectivePartyMode = "existing";
      setPartyMode("existing");
    }

    const isCustom = effectivePartyMode === "custom";
    if (isCustom) {
      if (!customParty.name.trim()) {
        scrollToTopError(`Please enter ${partyLabelSingle} Name.`);
        return;
      }
    } else {
      if (!form.customer_id) {
        scrollToTopError(`Please select an existing ${partyLabelSingle} or enter custom details.`);
        return;
      }
    }
    if (lines.length === 0 || !lines.some((l) => l.description.trim())) {
      scrollToTopError("Please add at least one line item with a description.");
      return;
    }

    setError("");
    setIsSubmitting(true);
    try {
      const finalStatus = targetStatus || form.status;
      // Document snapshot ALWAYS preserves the entered/edited party name & details,
      // falling back to the selected master party only if snapshot field is blank.
      const finalCustomerName =
        customParty.name.trim() ||
        (!isCustom
          ? isSupplierParty
            ? selectedSupplier?.name || ""
            : selectedCustomer?.name || ""
          : "");
      const finalTrn =
        customParty.trn.trim() ||
        (!isCustom
          ? isSupplierParty
            ? selectedSupplier?.trn || null
            : selectedCustomer?.trn || null
          : null);
      const finalAddress =
        customParty.address.trim() ||
        (!isCustom
          ? isSupplierParty
            ? selectedSupplier?.address || null
            : selectedCustomer?.address || null
          : null);
      const finalContact =
        customParty.contact_person.trim() ||
        (!isCustom
          ? isSupplierParty
            ? selectedSupplier?.contact_person || null
            : selectedCustomer?.contact_person || null
          : null);
      const finalPhone =
        customParty.phone.trim() ||
        (!isCustom
          ? isSupplierParty
            ? selectedSupplier?.phone || null
            : selectedCustomer?.phone || selectedCustomer?.mobile || null
          : null);
      const finalEmail =
        customParty.email.trim() ||
        (!isCustom
          ? isSupplierParty
            ? selectedSupplier?.email || null
            : selectedCustomer?.email || null
          : null);
      const finalProjectName = customParty.project_name.trim() || selectedProject?.name || null;

      await onSave({
        form: {
          ...form,
          status: finalStatus,
          clauses_snapshot:
            documentType === "quotation" && shouldPersistClausesSnapshot(clausesState)
              ? cloneClausesState(clausesState)
              : null,
          party_mode: effectivePartyMode,
          is_custom_customer: isCustom && !isSupplierParty,
          is_custom_supplier: isCustom && isSupplierParty,
          customer_name: finalCustomerName,
          customer_trn: finalTrn,
          customer_address: finalAddress,
          contact_person: finalContact,
          contact_number: finalPhone,
          contact_email: finalEmail,
          custom_project_name: finalProjectName,
          supplier_name: isSupplierParty ? finalCustomerName : undefined,
          supplier_trn: isSupplierParty ? finalTrn : undefined,
          supplier_address: isSupplierParty ? finalAddress : undefined,
        },
        lines,
        subtotal: totals.sub,
        vat_amount: totals.vat,
        total_amount: totals.total,
        exportAfterSave: options?.exportAfterSave,
      });
      setDirty(false);
    } catch (err: unknown) {
      const msg = parseDatabaseError(err, "Failed to save document. Please check required fields and network.");
      scrollToTopError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePrint = () => {
    setIsPrintModalOpen(true);
  };

  // Label helpers based on document type
  const primaryDateLabel =
    documentType === "quotation"
      ? "Quotation Date"
      : documentType === "proforma_invoice"
      ? "Proforma Date"
      : documentType === "purchase_order"
      ? "Order Date"
      : documentType === "delivery_note"
      ? "Delivery Date"
      : "Invoice Date";

  const secondaryDateLabel =
    documentType === "quotation"
      ? "Valid Until / Expiry Date"
      : documentType === "proforma_invoice"
      ? "Valid Until"
      : documentType === "purchase_order"
      ? "Expected Delivery Date"
      : documentType === "delivery_note"
      ? "Dispatch Date"
      : "Date of Supply";

  return (
    <div className="fixed inset-0 z-50 flex h-[100dvh] flex-col bg-slate-950/95 backdrop-blur-md pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] animate-in fade-in duration-150">
      {/* ── Top Header Bar ────────────────────────────────────────────────────────── */}
      <header className="flex flex-wrap lg:flex-nowrap min-h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-3 py-2 pt-[calc(0.5rem+env(safe-area-inset-top))] sm:px-4 text-white">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div className="hidden sm:flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 text-amber-400">
            <FileCheck2 size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h2 className="text-xs sm:text-sm font-bold tracking-wide truncate">
                {effectiveDocNumber ? `Edit ${documentTitle}` : `New ${documentTitle}`}
              </h2>
              <span className="font-mono text-[11px] sm:text-xs rounded border border-slate-700 bg-slate-800 px-1.5 sm:px-2 py-0.5 text-slate-300 truncate max-w-[140px] sm:max-w-none">
                {effectiveDocNumber || "[Draft]"}
              </span>
              {effectiveDocNumber && onRename && (
                <button
                  type="button"
                  onClick={onRename}
                  className="hidden sm:flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 px-2.5 py-0.5 text-xs font-bold text-amber-300 transition cursor-pointer"
                  title="Edit document reference number independently"
                >
                  <Pencil size={11} />
                  <span>Edit Number</span>
                </button>
              )}
              {error ? (
                <button
                  type="button"
                  onClick={() => scrollToTopError()}
                  className="flex items-center gap-1 rounded border border-rose-500/50 bg-rose-500/20 px-2 py-0.5 text-[10px] sm:text-[11px] font-bold text-rose-300 hover:bg-rose-500/30 transition cursor-pointer"
                  title="Click to view error"
                >
                  <AlertTriangle size={12} className="text-rose-400 shrink-0" />
                  <span>Action Needed</span>
                </button>
              ) : dirty ? (
                <span className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-amber-400">
                  <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
                  <span className="hidden xs:inline sm:inline">Unsaved</span>
                </span>
              ) : (
                <span className="hidden sm:flex items-center gap-1 text-[11px] text-slate-400">
                  <CheckCircle2 size={12} className="text-emerald-400" />
                  Live Sync
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Tab Switcher */}
        <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 p-0.5 lg:hidden shrink-0">
          <button
            type="button"
            onClick={() => setActiveTabMobile("form")}
            className={`min-h-9 px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
              activeTabMobile === "form" ? "bg-amber-500 text-slate-950 font-bold" : "text-slate-300"
            }`}
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => setActiveTabMobile("preview")}
            className={`min-h-9 px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
              activeTabMobile === "preview" ? "bg-blue-600 text-white font-bold" : "text-slate-300"
            }`}
          >
            PDF
          </button>
        </div>

        {/* Desktop Action Controls (Mobile actions are also pinned in sticky bottom footer) */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={handlePrint}
            className="hidden sm:flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-700 hover:text-white cursor-pointer"
            title="Print or Export PDF"
          >
            <Printer size={14} className="text-indigo-400" />
            <span>Print / Export</span>
          </button>

          <button
            type="button"
            onClick={() => handleSaveDocument("draft")}
            disabled={saving || isSubmitting || isFormDisabled}
            className="hidden lg:flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-700 hover:text-white cursor-pointer disabled:opacity-50"
            title="Save as Draft"
          >
            <Save size={14} className="text-slate-400" />
            <span>Save Draft</span>
          </button>

          <button
            type="button"
            onClick={() => handleSaveDocument()}
            disabled={saving || isSubmitting || isFormDisabled}
            className="hidden sm:flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-1.5 text-xs font-bold text-white shadow-md transition cursor-pointer disabled:opacity-50"
          >
            {saving || isSubmitting ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <CheckCircle2 size={14} />
            )}
            <span>
              {saving || isSubmitting
                ? "Saving…"
                : effectiveDocNumber
                ? "Save Changes"
                : "Save Document"}
            </span>
          </button>

          <button
            type="button"
            onClick={handleClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white transition cursor-pointer"
            aria-label="Close editor"
            title="Close editor (Esc)"
          >
            <X size={18} />
          </button>
        </div>
      </header>

      {/* Top Global Error Banner: Visible across all scroll positions and mobile tabs */}
      {error && (
        <div className="z-20 flex shrink-0 items-center justify-between border-b border-rose-500/40 bg-rose-950/95 px-4 py-2 text-xs text-rose-200 shadow-md">
          <div className="flex items-center gap-2">
            <AlertTriangle size={15} className="shrink-0 text-rose-400" />
            <span className="font-semibold">{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError("")}
            className="rounded p-1 text-rose-300 hover:bg-rose-900 transition cursor-pointer"
            title="Dismiss error"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* ── Main Split-Screen Workspace ───────────────────────────────────────────── */}
      <div className="relative flex flex-1 overflow-hidden">
        {/* LEFT PANEL: Editable Document Form */}
        <div
          ref={leftPanelRef}
          className={`flex flex-col border-r border-slate-800 bg-slate-900/90 text-slate-200 overflow-y-auto designer-scrollbar ${
            previewFullscreen ? "hidden" : "w-full lg:w-1/2"
          } ${activeTabMobile === "form" ? "block" : "hidden lg:flex"}`}
        >
          <div className="p-5 space-y-5">
            {error && (
              <div className="rounded-lg border border-rose-500/50 bg-rose-500/10 p-3 text-xs text-rose-300 flex items-center justify-between">
                <span>{error}</span>
                <button type="button" onClick={() => setError("")}>
                  <X size={14} />
                </button>
              </div>
            )}

            {isIssuedOriginal && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-200 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-amber-300">
                    <AlertTriangle size={16} />
                    <span>Issued Document Accounting Controls</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsUnlockedForEdit(!isUnlockedForEdit)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                      isUnlockedForEdit
                        ? "bg-amber-500 text-slate-950 hover:bg-amber-400"
                        : "bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 border border-amber-500/40"
                    }`}
                  >
                    <Pencil size={12} />
                    <span>{isUnlockedForEdit ? "Lock Editing" : "Unlock for Editing"}</span>
                  </button>
                </div>
                <p className="text-[11px] leading-relaxed text-amber-200/90">
                  {isUnlockedForEdit
                    ? "Document unlocked for amendment. You can modify line items, quantities, rates, details, or dates. Changes are reflected in real-time in the live preview."
                    : "This document is marked as Issued/Final. In accordance with accounting controls, fields are locked by default. Click 'Unlock for Editing' above to amend details."}
                </p>
              </div>
            )}

            {/* Document Metadata Card */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                <span>{documentTitle} Details</span>
                <span className="text-[10px] text-amber-400 font-mono">Live Sync Active</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* Reference Number */}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {documentNumberLabel || `${documentTitle} Reference Number`}
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 rounded-lg border border-slate-700 bg-slate-800/90 px-3 py-2 text-xs font-mono font-bold text-emerald-400">
                      {effectiveDocNumber || "[Draft - Generated on Save]"}
                    </div>
                    {effectiveDocNumber && onRename && (
                      <button
                        type="button"
                        onClick={onRename}
                        className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 px-3.5 py-2 text-xs font-bold transition cursor-pointer"
                        title="Edit Number independently"
                      >
                        <Pencil size={12} />
                        <span>Edit Number</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Party (Customer / Supplier) Selection */}
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-medium text-slate-300">
                      {partyLabel || (partyType === "supplier" ? "Supplier / Vendor" : "Customer / Client")}{" "}
                      <span className="text-rose-400">*</span>
                    </label>
                    <span className="text-[10px] text-slate-400">
                      {partyMode === "custom" ? "Direct Manual Entry" : "Saved Database"}
                    </span>
                  </div>

                  {/* Mode Toggle Switcher */}
                  <div className="flex rounded-lg border border-slate-700 bg-slate-900/90 p-1 mb-3">
                    <button
                      type="button"
                      onClick={() => {
                        setPartyMode("existing");
                        setDirty(true);
                      }}
                      disabled={isFormDisabled}
                      className={`flex-1 py-1.5 px-3 text-xs font-semibold rounded-md transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                        partyMode === "existing"
                          ? "bg-amber-500 text-slate-950 font-bold shadow-sm"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <Building2 size={13} />
                      <span>Existing {partyLabelSingle}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPartyMode("custom");
                        setDirty(true);
                      }}
                      disabled={isFormDisabled}
                      className={`flex-1 py-1.5 px-3 text-xs font-semibold rounded-md transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                        partyMode === "custom"
                          ? "bg-amber-500 text-slate-950 font-bold shadow-sm"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <UserCheck size={13} />
                      <span>Custom {partyLabelSingle}</span>
                    </button>
                  </div>

                  {partyMode === "existing" ? (
                    <div className="space-y-2.5">
                      <select
                        value={form.customer_id}
                        onChange={(e) => handleSelectExistingParty(e.target.value)}
                        disabled={isFormDisabled}
                        className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-white focus:border-amber-400 focus:outline-none"
                      >
                        <option value="">
                          — Select {partyLabel || (partyType === "supplier" ? "Supplier" : "Customer")} —
                        </option>
                        {partyType === "supplier"
                          ? suppliers.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name} {s.trn ? `(TRN: ${s.trn})` : ""}
                              </option>
                            ))
                          : customers.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name} {c.trn ? `(TRN: ${c.trn})` : ""}
                              </option>
                            ))}
                      </select>

                      {(form.customer_id || customParty.name) && (
                        <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <label className="text-[11px] font-semibold text-slate-300">
                              {partyLabelSingle} Name on Document &amp; PDF
                            </label>
                            <button
                              type="button"
                              onClick={() => setShowSnapshotOverride((v) => !v)}
                              className="text-[10px] font-semibold text-amber-400 hover:text-amber-300 cursor-pointer"
                            >
                              {showSnapshotOverride ? "Hide TRN/Address" : "Edit TRN / Address"}
                            </button>
                          </div>
                          <input
                            type="text"
                            value={customParty.name}
                            onChange={(e) => {
                              setCustomParty((prev) => ({ ...prev, name: e.target.value }));
                              setDirty(true);
                            }}
                            disabled={isFormDisabled}
                            placeholder={`Document ${partyLabelSingle.toLowerCase()} name`}
                            className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                          />
                          <p className="text-[10px] text-slate-400">
                            Saved on this document only (does not alter master {partyLabelSingle.toLowerCase()} profile).
                          </p>

                          {showSnapshotOverride && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-slate-800">
                              <div>
                                <label className="block text-[10px] text-slate-400 mb-0.5">TRN</label>
                                <input
                                  type="text"
                                  value={customParty.trn}
                                  onChange={(e) => {
                                    setCustomParty((prev) => ({ ...prev, trn: e.target.value }));
                                    setDirty(true);
                                  }}
                                  disabled={isFormDisabled}
                                  className="w-full rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-mono text-white focus:border-amber-400 focus:outline-none"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] text-slate-400 mb-0.5">Phone</label>
                                <input
                                  type="text"
                                  value={customParty.phone}
                                  onChange={(e) => {
                                    setCustomParty((prev) => ({ ...prev, phone: e.target.value }));
                                    setDirty(true);
                                  }}
                                  disabled={isFormDisabled}
                                  className="w-full rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-white focus:border-amber-400 focus:outline-none"
                                />
                              </div>
                              <div className="sm:col-span-2">
                                <label className="block text-[10px] text-slate-400 mb-0.5">Address</label>
                                <input
                                  type="text"
                                  value={customParty.address}
                                  onChange={(e) => {
                                    setCustomParty((prev) => ({ ...prev, address: e.target.value }));
                                    setDirty(true);
                                  }}
                                  disabled={isFormDisabled}
                                  className="w-full rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-white focus:border-amber-400 focus:outline-none"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    /* Custom Party Direct Manual Entry */
                    <div className="space-y-2.5 rounded-lg border border-amber-500/30 bg-slate-900/60 p-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                          {partyLabelSingle} / Company Name <span className="text-rose-400">*</span>
                        </label>
                        <input
                          type="text"
                          value={customParty.name}
                          onChange={(e) => {
                            setCustomParty((prev) => ({ ...prev, name: e.target.value }));
                            setDirty(true);
                          }}
                          disabled={isFormDisabled}
                          placeholder={`Enter full ${partyLabelSingle.toLowerCase()} or company name`}
                          className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-medium text-slate-300 mb-1">
                            Contact Person
                          </label>
                          <input
                            type="text"
                            value={customParty.contact_person}
                            onChange={(e) => {
                              setCustomParty((prev) => ({ ...prev, contact_person: e.target.value }));
                              setDirty(true);
                            }}
                            disabled={isFormDisabled}
                            placeholder="e.g. John Doe"
                            className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-300 mb-1">
                            Mobile / Phone
                          </label>
                          <input
                            type="text"
                            value={customParty.phone}
                            onChange={(e) => {
                              setCustomParty((prev) => ({ ...prev, phone: e.target.value }));
                              setDirty(true);
                            }}
                            disabled={isFormDisabled}
                            placeholder="+971 50 123 4567"
                            className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-300 mb-1">
                            Email
                          </label>
                          <input
                            type="email"
                            value={customParty.email}
                            onChange={(e) => {
                              setCustomParty((prev) => ({ ...prev, email: e.target.value }));
                              setDirty(true);
                            }}
                            disabled={isFormDisabled}
                            placeholder="accounts@company.com"
                            className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-300 mb-1">
                            TRN (Optional)
                          </label>
                          <input
                            type="text"
                            value={customParty.trn}
                            onChange={(e) => {
                              setCustomParty((prev) => ({ ...prev, trn: e.target.value }));
                              setDirty(true);
                            }}
                            disabled={isFormDisabled}
                            placeholder="100XXXXXXXXX00003"
                            className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-mono text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-slate-300 mb-1">
                          Address
                        </label>
                        <input
                          type="text"
                          value={customParty.address}
                          onChange={(e) => {
                            setCustomParty((prev) => ({ ...prev, address: e.target.value }));
                            setDirty(true);
                          }}
                          disabled={isFormDisabled}
                          placeholder="Office / Building, Street, Area, Emirate, UAE"
                          className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-slate-300 mb-1">
                          Project Name (Optional)
                        </label>
                        <input
                          type="text"
                          value={customParty.project_name}
                          onChange={(e) => {
                            setCustomParty((prev) => ({ ...prev, project_name: e.target.value }));
                            setDirty(true);
                          }}
                          disabled={isFormDisabled}
                          placeholder="e.g. Warehouse Tension Structure"
                          className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Project / Job */}
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Project / Job Ref (Optional)
                  </label>
                  <select
                    value={form.project_id}
                    onChange={(e) => handleFormChange("project_id", e.target.value)}
                    disabled={isFormDisabled}
                    className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  >
                    <option value="">— General / No Project —</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.project_number} — {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Status */}
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) => handleFormChange("status", e.target.value)}
                    disabled={isFormDisabled}
                    className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-white focus:border-amber-400 focus:outline-none"
                  >
                    {statusOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Primary Document Date */}
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {primaryDateLabel}
                  </label>
                  <input
                    type="date"
                    value={form.invoice_date}
                    onChange={(e) => handleFormChange("invoice_date", e.target.value)}
                    disabled={isFormDisabled}
                    className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>

                {/* Secondary Date */}
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {secondaryDateLabel}
                  </label>
                  <input
                    type="date"
                    value={form.supply_date}
                    onChange={(e) => handleFormChange("supply_date", e.target.value)}
                    disabled={isFormDisabled}
                    className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Line Items Table */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Line Items &amp; Charges
                </span>
                <span className="text-xs font-mono text-slate-400">
                  {lines.length} {lines.length === 1 ? "Item" : "Items"}
                </span>
              </div>

              <div className="hidden md:block overflow-x-auto rounded-lg border border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-800/80 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-2.5 py-2 w-28">Product</th>
                      <th className="px-2.5 py-2 min-w-[220px]">Item Description</th>
                      <th className="px-2.5 py-2 w-16 text-center">Qty</th>
                      <th className="px-2.5 py-2 w-14 text-center">Unit</th>
                      <th className="px-2.5 py-2 w-20 text-center">Rate</th>
                      <th className="px-2.5 py-2 w-14 text-center">Disc%</th>
                      <th className="px-2.5 py-2 w-14 text-center">VAT%</th>
                      <th className="px-2.5 py-2 w-20 text-center">Total</th>
                      <th className="px-1.5 py-2 w-8"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono text-[11px]">
                    {lines.map((l, idx) => {
                      const dimMismatch =
                        documentType === "quotation"
                          ? getDimensionQtyMismatch(l.description, l.quantity)
                          : null;
                      return (
                      <tr key={idx} className="hover:bg-slate-800/30 align-top">
                        {/* Product quick lookup */}
                        <td className="p-1 pt-1.5 align-top">
                          <select
                            value={l.product_id}
                            onChange={(e) => handleProductSelect(idx, e.target.value)}
                            disabled={isFormDisabled}
                            className="w-full rounded border border-slate-700 bg-slate-800 px-1.5 py-1 text-[11px] text-white focus:outline-none"
                          >
                            <option value="">— Custom —</option>
                            {products.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                        </td>

                        {/* Description */}
                        <td className="p-1 align-top">
                          <AutoGrowTextarea
                            rows={4}
                            minHeightPx={88}
                            value={l.description}
                            onChange={(e) => handleUpdateLine(idx, { description: e.target.value })}
                            placeholder="Description (supports multi-line specs)"
                            disabled={isFormDisabled}
                            className="w-full rounded border border-slate-700 bg-slate-800 px-2 py-1.5 text-[11px] font-sans leading-relaxed text-white focus:border-amber-400 focus:outline-none resize-y"
                            required
                          />
                          {documentType === "quotation" && (
                            <SpecSnippetsPopover
                              description={l.description}
                              onDescriptionChange={(nextDesc) =>
                                handleUpdateLine(idx, { description: nextDesc })
                              }
                              snippets={companyLibrary.snippets}
                              onSnippetsChange={handleSnippetsChange}
                              disabled={isFormDisabled}
                            />
                          )}
                          {dimMismatch && (
                            <p
                              className="mt-1 flex items-start gap-1 rounded border border-amber-500/35 bg-amber-500/10 px-1.5 py-0.5 font-sans text-[10px] leading-snug text-amber-300"
                              role="status"
                            >
                              <AlertTriangle size={11} className="mt-0.5 shrink-0 text-amber-400" />
                              <span>
                                Dimension <span className="font-mono font-semibold">{dimMismatch.label}</span> ={" "}
                                <span className="font-mono font-semibold">{dimMismatch.expectedArea}</span> sqm, entered QTY is{" "}
                                <span className="font-mono font-semibold">{dimMismatch.qty}</span> (non-blocking).
                              </span>
                            </p>
                          )}
                        </td>

                        {/* Qty */}
                        <td className="p-1 pt-1.5 align-top">
                          <NumericCellInput
                            value={l.quantity}
                            onChange={(val) => handleUpdateLine(idx, { quantity: val })}
                            min={0.001}
                            fallback={1}
                            disabled={isFormDisabled}
                            className="w-full rounded border border-slate-700 bg-slate-800 px-1 py-1 text-center text-white focus:outline-none"
                          />
                        </td>

                        {/* Unit */}
                        <td className="p-1 pt-1.5 align-top">
                          <input
                            type="text"
                            value={l.unit}
                            onChange={(e) => handleUpdateLine(idx, { unit: e.target.value })}
                            placeholder="pcs"
                            disabled={isFormDisabled}
                            className="w-full rounded border border-slate-700 bg-slate-800 px-1 py-1 text-center text-white focus:outline-none"
                          />
                        </td>

                        {/* Rate (AED) - Centered */}
                        <td className="p-1 pt-1.5 align-top">
                          <NumericCellInput
                            value={l.unit_price}
                            onChange={(val) => handleUpdateLine(idx, { unit_price: val })}
                            min={0}
                            fallback={0}
                            disabled={isFormDisabled}
                            className="w-full rounded border border-slate-700 bg-slate-800 px-1.5 py-1 text-center font-mono text-white focus:outline-none"
                          />
                        </td>

                        {/* Disc% - Centered */}
                        <td className="p-1 pt-1.5 align-top">
                          <NumericCellInput
                            value={l.discount_pct}
                            onChange={(val) => handleUpdateLine(idx, { discount_pct: val })}
                            min={0}
                            max={100}
                            fallback={0}
                            disabled={isFormDisabled}
                            className="w-full rounded border border-slate-700 bg-slate-800 px-1 py-1 text-center text-white focus:outline-none"
                          />
                        </td>

                        {/* VAT% - Centered */}
                        <td className="p-1 pt-1.5 align-top">
                          <NumericCellInput
                            value={l.vat_rate}
                            onChange={(val) => handleUpdateLine(idx, { vat_rate: val })}
                            min={0}
                            max={100}
                            fallback={0}
                            disabled={isFormDisabled}
                            className="w-full rounded border border-slate-700 bg-slate-800 px-1 py-1 text-center text-amber-300 focus:outline-none"
                          />
                        </td>

                        {/* Total (AED) - Centered */}
                        <td className="px-2 py-2 text-center font-bold text-slate-100 whitespace-nowrap font-mono align-top">
                          {l.line_total.toFixed(2)}
                        </td>

                        {/* Delete row */}
                        <td className="p-1 pt-2 text-center align-top">
                          <button
                            type="button"
                            onClick={() => handleRemoveLine(idx)}
                            disabled={isFormDisabled || lines.length <= 1}
                            className="rounded p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 disabled:opacity-25 cursor-pointer transition"
                            title="Remove Line"
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Line Items Cards */}
              <div className="md:hidden space-y-3">
                {lines.map((l, idx) => (
                  <div key={`m_line_${idx}`} className="rounded-xl border border-slate-800 bg-slate-900/90 p-3 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-slate-400">Item #{idx + 1}</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-emerald-400">AED {l.line_total.toFixed(2)}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveLine(idx)}
                          disabled={isFormDisabled || lines.length <= 1}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-rose-400 disabled:opacity-20"
                          title="Remove Line"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">Product (Optional)</label>
                      <select
                        value={l.product_id}
                        onChange={(e) => handleProductSelect(idx, e.target.value)}
                        disabled={isFormDisabled}
                        className="w-full rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-2 text-xs text-white focus:outline-none"
                      >
                        <option value="">— Custom —</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">Description</label>
                      <AutoGrowTextarea
                        rows={4}
                        minHeightPx={88}
                        value={l.description}
                        onChange={(e) => handleUpdateLine(idx, { description: e.target.value })}
                        placeholder="Item description (supports multi-line specs)"
                        disabled={isFormDisabled}
                        className="w-full rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-2 text-xs leading-relaxed text-white focus:border-amber-400 focus:outline-none resize-y"
                        required
                      />
                      {documentType === "quotation" && (
                        <SpecSnippetsPopover
                          description={l.description}
                          onDescriptionChange={(nextDesc) =>
                            handleUpdateLine(idx, { description: nextDesc })
                          }
                          snippets={companyLibrary.snippets}
                          onSnippetsChange={handleSnippetsChange}
                          disabled={isFormDisabled}
                        />
                      )}
                      {documentType === "quotation" && (() => {
                        const dimMismatch = getDimensionQtyMismatch(l.description, l.quantity);
                        if (!dimMismatch) return null;
                        return (
                          <p
                            className="mt-1 flex items-start gap-1 rounded border border-amber-500/35 bg-amber-500/10 px-2 py-1 text-[10px] leading-snug text-amber-300"
                            role="status"
                          >
                            <AlertTriangle size={11} className="mt-0.5 shrink-0 text-amber-400" />
                            <span>
                              Dimension <span className="font-mono font-semibold">{dimMismatch.label}</span> ={" "}
                              <span className="font-mono font-semibold">{dimMismatch.expectedArea}</span> sqm, entered QTY is{" "}
                              <span className="font-mono font-semibold">{dimMismatch.qty}</span> (non-blocking).
                            </span>
                          </p>
                        );
                      })()}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Qty</label>
                        <NumericCellInput
                          value={l.quantity}
                          onChange={(val) => handleUpdateLine(idx, { quantity: val })}
                          min={0.001}
                          fallback={1}
                          disabled={isFormDisabled}
                          className="w-full rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-2 text-center font-mono text-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Unit</label>
                        <input
                          type="text"
                          value={l.unit}
                          onChange={(e) => handleUpdateLine(idx, { unit: e.target.value })}
                          placeholder="Nos"
                          disabled={isFormDisabled}
                          className="w-full rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-2 text-center text-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Unit Rate (AED)</label>
                        <NumericCellInput
                          value={l.unit_price}
                          onChange={(val) => handleUpdateLine(idx, { unit_price: val })}
                          min={0}
                          fallback={0}
                          disabled={isFormDisabled}
                          className="w-full rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-2 text-center font-mono text-white focus:outline-none"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">Disc%</label>
                          <NumericCellInput
                            value={l.discount_pct}
                            onChange={(val) => handleUpdateLine(idx, { discount_pct: val })}
                            min={0}
                            max={100}
                            fallback={0}
                            disabled={isFormDisabled}
                            className="w-full rounded-lg border border-slate-700 bg-slate-800 px-1.5 py-2 text-center font-mono text-white focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">VAT%</label>
                          <NumericCellInput
                            value={l.vat_rate}
                            onChange={(val) => handleUpdateLine(idx, { vat_rate: val })}
                            min={0}
                            max={100}
                            fallback={0}
                            disabled={isFormDisabled}
                            className="w-full rounded-lg border border-slate-700 bg-slate-800 px-1.5 py-2 text-center font-mono text-amber-300 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {!isFormDisabled && (
                <button
                  type="button"
                  onClick={handleAddLine}
                  className="flex items-center gap-1.5 rounded-lg border border-dashed border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:border-slate-500 hover:text-white transition cursor-pointer"
                >
                  <Plus size={13} />
                  <span>Add Line Item</span>
                </button>
              )}

              {/* Financial Totals Card */}
              <div className="flex justify-end pt-2">
                <div className="w-64 space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-400">
                    <span>Taxable Subtotal:</span>
                    <span className="font-mono text-slate-200">{fmtAED(totals.sub)}</span>
                  </div>
                  <div className="flex justify-between text-amber-400 font-semibold">
                    <span>VAT (5%):</span>
                    <span className="font-mono">{fmtAED(totals.vat)}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-800 pt-2 text-sm font-bold text-white">
                    <span>Grand Total AED:</span>
                    <span className="font-mono text-emerald-400">{fmtAED(totals.total)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* ── Editable Payment Terms Section (Bulleted in PDF) ───────────────── */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-amber-400 text-xs font-bold">➢</span>
                  <label className="text-xs font-bold text-white tracking-wide">
                    Payment Terms
                  </label>
                  <span className="text-[10px] text-slate-400">
                    (Rendered as bullet list with ➢ heading in PDF)
                  </span>
                </div>

                {/* Preset Templates Selector */}
                <div className="flex items-center gap-1.5">
                  <select
                    onChange={(e) => {
                      if (e.target.value) {
                        const found = PRESET_PAYMENT_TERMS.find((p) => p.name === e.target.value);
                        if (found) handleApplyPreset(found.terms);
                        e.target.value = "";
                      }
                    }}
                    disabled={isFormDisabled}
                    className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-amber-300 focus:outline-none cursor-pointer hover:bg-slate-750"
                  >
                    <option value="">⚡ Load Preset Template…</option>
                    {PRESET_PAYMENT_TERMS.map((p) => (
                      <option key={p.name} value={p.name}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Dynamic Bullets List */}
              <div className="space-y-2">
                {termsList.map((term, tIdx) => (
                  <div key={tIdx} className="flex items-center gap-2">
                    <span className="text-amber-300 font-bold text-sm select-none">•</span>
                    <input
                      type="text"
                      value={term}
                      onChange={(e) => handleUpdateTerm(tIdx, e.target.value)}
                      onPaste={(e) => handlePasteTerm(tIdx, e)}
                      placeholder={`Payment term ${tIdx + 1} (paste multi-line text to split automatically)`}
                      disabled={isFormDisabled}
                      className="flex-1 min-w-0 rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 text-xs text-white placeholder-slate-400 focus:border-amber-400 focus:outline-none"
                    />

                    {/* Reordering & Delete Controls */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleMoveTerm(tIdx, -1)}
                        disabled={isFormDisabled || tIdx === 0}
                        className="rounded-md border border-slate-600/90 bg-slate-800 p-1.5 text-slate-100 hover:border-amber-400/70 hover:bg-slate-700 hover:text-white disabled:opacity-30 disabled:hover:border-slate-600/90 disabled:hover:bg-slate-800 transition cursor-pointer"
                        title="Move Up"
                        aria-label={`Move payment term ${tIdx + 1} up`}
                      >
                        <ChevronUp size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveTerm(tIdx, 1)}
                        disabled={isFormDisabled || tIdx === termsList.length - 1}
                        className="rounded-md border border-slate-600/90 bg-slate-800 p-1.5 text-slate-100 hover:border-amber-400/70 hover:bg-slate-700 hover:text-white disabled:opacity-30 disabled:hover:border-slate-600/90 disabled:hover:bg-slate-800 transition cursor-pointer"
                        title="Move Down"
                        aria-label={`Move payment term ${tIdx + 1} down`}
                      >
                        <ChevronDown size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveTerm(tIdx)}
                        disabled={isFormDisabled || (termsList.length <= 1 && !term)}
                        className="rounded-md border border-rose-500/45 bg-rose-500/15 p-1.5 text-rose-200 hover:border-rose-400 hover:bg-rose-500/25 hover:text-white disabled:opacity-30 disabled:hover:bg-rose-500/15 transition cursor-pointer"
                        title={termsList.length <= 1 ? "Clear term" : "Delete term"}
                        aria-label={`Delete payment term ${tIdx + 1}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}

                {!isFormDisabled && (
                  <button
                    type="button"
                    onClick={handleAddTerm}
                    className="flex items-center gap-1.5 rounded-lg border border-dashed border-amber-400/60 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:border-amber-300 hover:bg-amber-500/20 hover:text-white transition cursor-pointer"
                  >
                    <Plus size={13} />
                    <span>Add Payment Term Line</span>
                  </button>
                )}
              </div>
            </div>

            {/* Quotation Optional Custom Section & Supply/Operation Time */}
            {documentType === "quotation" && (
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Quotation Schedule &amp; Custom Section (Optional)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Supply / Operation Time
                    </label>
                    <input
                      type="text"
                      value={form.supply_time || ""}
                      onChange={(e) => handleFormChange("supply_time", e.target.value)}
                      placeholder="e.g. 7 Working Days / Within 2 weeks"
                      disabled={isFormDisabled}
                      className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Custom Headline (Optional)
                    </label>
                    <input
                      type="text"
                      value={form.custom_headline || ""}
                      onChange={(e) => handleFormChange("custom_headline", e.target.value)}
                      placeholder="e.g. Technical Specifications & Exclusions"
                      disabled={isFormDisabled}
                      className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Custom Text (Optional)
                  </label>
                  <textarea
                    rows={3}
                    value={form.custom_text || ""}
                    onChange={(e) => handleFormChange("custom_text", e.target.value)}
                    placeholder="Additional structured headline notes, site exclusions, or technical scope printed on quotation..."
                    disabled={isFormDisabled}
                    className="w-full min-h-[68px] rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none resize-y"
                  />
                </div>
                <div className="rounded-lg border border-slate-700/90 bg-slate-900/90 p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-200">
                      Page Layout Options
                    </span>
                    {((form.custom_section_on_page_2 &&
                      Boolean(form.custom_headline?.trim() || form.custom_text?.trim())) ||
                      (form.terms_on_page_2 &&
                        Boolean(
                          form.terms?.trim() &&
                            form.terms.trim() !== form.payment_terms.trim()
                        ))) && (
                      <span className="inline-flex items-center rounded-full border border-amber-400/50 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                        Continuation Page 2 Active
                      </span>
                    )}
                  </div>
                  <label className="flex items-start gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={Boolean(form.custom_section_on_page_2)}
                      onChange={(e) =>
                        handleToggleChange("custom_section_on_page_2", e.target.checked)
                      }
                      disabled={isFormDisabled}
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-500 bg-slate-800 text-amber-400 focus:ring-amber-400 focus:ring-offset-slate-900 accent-amber-400 cursor-pointer"
                    />
                    <span className="text-xs leading-snug text-slate-100">
                      <span className="font-semibold text-white">
                        Show Custom Section on separate page (Page 2)
                      </span>
                      <span className="block text-[11px] text-slate-300 mt-0.5">
                        Keeps items, totals, payment terms, bank details, and signature on Page 1. Prints Custom Headline / Text cleanly on Page 2 with header and REF.
                      </span>
                    </span>
                  </label>
                  <label className="flex items-start gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={Boolean(form.terms_on_page_2)}
                      onChange={(e) => handleToggleChange("terms_on_page_2", e.target.checked)}
                      disabled={isFormDisabled}
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-500 bg-slate-800 text-amber-400 focus:ring-amber-400 focus:ring-offset-slate-900 accent-amber-400 cursor-pointer"
                    />
                    <span className="text-xs leading-snug text-slate-100">
                      <span className="font-semibold text-white">
                        Move Terms &amp; Conditions to Page 2
                      </span>
                      <span className="block text-[11px] text-slate-300 mt-0.5">
                        Places Terms &amp; Conditions (Optional) on Page 2 alongside Custom Section. Unchecked keeps it visible below Payment Terms on Page 1.
                      </span>
                    </span>
                  </label>
                </div>
              </div>
            )}

            {/* Fully Customisable Quotation Clauses & Terms Builder */}
            {documentType === "quotation" && (
              <QuotationClausesBuilder
                value={clausesState}
                onChange={handleClausesChange}
                presets={companyLibrary.presets}
                defaultPresetId={companyLibrary.defaultPresetId}
                storageSource={libraryStorage}
                disabled={isFormDisabled}
                onSaveNewPreset={handleSaveNewPreset}
                onUpdatePreset={handleUpdatePreset}
                onRenamePreset={handleRenamePreset}
                onDeletePreset={handleDeletePreset}
                onSetDefaultPreset={handleSetDefaultPreset}
                onResetFactoryDefaults={handleResetFactoryDefaults}
              />
            )}

            {/* Notes & Terms */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Public Notes / Remarks
                </label>
                <textarea
                  rows={3}
                  value={form.notes}
                  onChange={(e) => handleFormChange("notes", e.target.value)}
                  placeholder="Additional notes or remarks printed on document..."
                  disabled={isFormDisabled}
                  className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Terms &amp; Conditions (Optional)
                </label>
                <textarea
                  rows={3}
                  value={form.terms}
                  onChange={(e) => handleFormChange("terms", e.target.value)}
                  placeholder="General warranty, legal or delivery conditions..."
                  disabled={isFormDisabled}
                  className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT PANEL: Live A4 PDF Document Preview */}
        <div
          className={`flex-1 flex flex-col bg-slate-950 overflow-hidden relative ${
            previewFullscreen ? "w-full" : ""
          } ${activeTabMobile === "preview" ? "flex" : "hidden lg:flex"}`}
        >
          {/* Top Preview Controls Bar */}
          <div className="flex h-10 shrink-0 items-center justify-between border-b border-slate-800/80 bg-slate-900/60 px-4 text-xs text-slate-300 select-none">
            <div className="flex items-center gap-2">
              <span
                className={`flex h-2 w-2 rounded-full ${
                  livePreviewMode === "canonical" && isPreviewUpdating
                    ? "bg-blue-400 animate-ping"
                    : "bg-emerald-400"
                }`}
              />
              <span className="font-semibold text-slate-200">
                {livePreviewMode === "canonical"
                  ? isPreviewUpdating
                    ? "Updating Canonical PDF…"
                    : "WYSIWYG Canonical PDF"
                  : "Instant Live Preview"}
              </span>
              <span className="text-[10px] text-slate-400">
                ({deferredPreviewData.items.length} {deferredPreviewData.items.length === 1 ? "line" : "lines"})
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setLivePreviewMode((mode) => (mode === "instant" ? "canonical" : "instant"))
                }
                className={`flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold transition cursor-pointer ${
                  livePreviewMode === "canonical"
                    ? "bg-blue-500/20 text-blue-300 border border-blue-500/40"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
                }`}
                title={
                  livePreviewMode === "instant"
                    ? "Switch live editor preview to server Chromium PDF verification"
                    : "Switch back to zero-lag instant live preview while typing"
                }
              >
                <span>{livePreviewMode === "canonical" ? "Exact PDF" : "Check PDF"}</span>
              </button>

              {/* Print / PDF direct modal launch */}
              <button
                type="button"
                onClick={handlePrint}
                className="flex items-center gap-1 rounded bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white px-2 py-0.5 text-[11px] font-semibold transition cursor-pointer"
                title="Open A4 Print and PDF Export modal"
              >
                <Printer size={12} className="text-indigo-400" />
                <span className="hidden sm:inline">Print / PDF</span>
              </button>

              {/* Fullscreen Expand Toggle */}
              <button
                type="button"
                onClick={() => setPreviewFullscreen((f) => !f)}
                className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold transition cursor-pointer ${
                  previewFullscreen
                    ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
                }`}
                title={previewFullscreen ? "Exit Fullscreen Preview" : "Expand Live Preview to Full Screen"}
              >
                {previewFullscreen ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
                <span className="hidden sm:inline">{previewFullscreen ? "Split View" : "Full Screen"}</span>
              </button>

              {/* Fit presets */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleFitWidth}
                  className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300 hover:bg-slate-700 hover:text-white transition cursor-pointer"
                  title="Fit document to container width"
                >
                  Fit Width
                </button>
                <button
                  type="button"
                  onClick={handleFitPage}
                  className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300 hover:bg-slate-700 hover:text-white transition cursor-pointer"
                  title="Fit entire document page inside viewport"
                >
                  Fit Page
                </button>
              </div>

              {/* Zoom Controls */}
              <div className="flex items-center gap-1 rounded bg-slate-800 p-0.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.1).toFixed(2))))}
                  className="p-1 hover:bg-slate-700 rounded text-slate-400 hover:text-white cursor-pointer"
                  title="Zoom Out"
                >
                  <ZoomOut size={12} />
                </button>
                <span
                  onClick={() => setZoom(0.85)}
                  className="px-1.5 text-[10px] font-mono font-bold text-slate-300 cursor-pointer hover:text-amber-400"
                  title="Click to reset zoom"
                >
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(2))))}
                  className="p-1 hover:bg-slate-700 rounded text-slate-400 hover:text-white cursor-pointer"
                  title="Zoom In"
                >
                  <ZoomIn size={12} />
                </button>
              </div>

              {/* Multi-page controls */}
              {Math.max(totalPreviewPages, canonicalPageCount) > 1 && (
                <div className="flex items-center gap-1 border-l border-slate-800 pl-2">
                  <button
                    type="button"
                    onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                    disabled={previewPage <= 1}
                    className="p-1 rounded hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronLeft size={12} />
                  </button>
                  <span className="text-[10px] font-mono text-slate-300">
                    {previewPage}/{Math.max(totalPreviewPages, canonicalPageCount)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewPage((p) => Math.min(Math.max(totalPreviewPages, canonicalPageCount), p + 1))
                    }
                    disabled={previewPage >= Math.max(totalPreviewPages, canonicalPageCount)}
                    className="p-1 rounded hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronRight size={12} />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Canvas Scroll Area */}
          <div
            ref={previewScrollRef}
            className="flex-1 overflow-auto designer-scrollbar p-6 sm:p-8 flex flex-col items-center justify-start overscroll-contain bg-slate-950 min-w-0"
            style={{
              backgroundImage: "radial-gradient(circle at center, rgba(148,163,184,0.15) 1px, transparent 1px)",
              backgroundSize: "20px 20px",
            }}
          >
            {design.ready && design.layout ? (
              <CanonicalPdfPreview
                liveOnly={livePreviewMode === "instant"}
                filename={canonicalFilename}
                revisionKey={canonicalRevisionKey}
                scale={zoom}
                pageNumber={Math.min(
                  previewPage,
                  livePreviewMode === "canonical"
                    ? Math.max(totalPreviewPages, canonicalPageCount)
                    : totalPreviewPages
                )}
                debounceMs={450}
                landscape={design.layout.page.orientation === "landscape"}
                onPdfReady={(info) => setCanonicalPageCount(info.pageCount)}
                onUpdatingChange={setIsPreviewUpdating}
              >
                {livePreviewMode === "instant" ? (
                  <DynamicDocumentRenderer
                    layout={design.layout}
                    company={company}
                    data={deferredPreviewData}
                    isDesignerPreview={false}
                    scale={1}
                    pageNumber={Math.min(previewPage, totalPreviewPages)}
                    totalPages={totalPreviewPages}
                  />
                ) : (
                  Array.from({ length: totalPreviewPages }, (_, idx) => {
                    const pNum = idx + 1;
                    return (
                      <DynamicDocumentRenderer
                        key={pNum}
                        layout={design.layout!}
                        company={company}
                        data={deferredPreviewData}
                        isDesignerPreview={false}
                        scale={1}
                        pageNumber={pNum}
                        totalPages={totalPreviewPages}
                      />
                    );
                  })
                )}
              </CanonicalPdfPreview>
            ) : (
              <div className="flex h-64 items-center justify-center text-xs text-slate-400">
                <Loader2 size={24} className="animate-spin text-slate-500" />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Sticky Mobile Bottom Action Bar */}
      <footer className="lg:hidden shrink-0 border-t border-slate-800 bg-slate-900/95 px-3 py-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handlePrint}
          className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
          title="Preview & Export PDF"
        >
          <Printer size={15} className="text-indigo-400" />
          <span>PDF</span>
        </button>

        <button
          type="button"
          onClick={() => handleSaveDocument("draft")}
          disabled={saving || isSubmitting || isFormDisabled}
          className="flex min-h-11 items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-50 cursor-pointer"
        >
          <Save size={14} className="text-slate-400" />
          <span>Draft</span>
        </button>

        <button
          type="button"
          onClick={() => handleSaveDocument()}
          disabled={saving || isSubmitting || isFormDisabled}
          className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 text-xs font-bold text-white shadow-md disabled:opacity-50 cursor-pointer"
        >
          {saving || isSubmitting ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
          <span>{saving || isSubmitting ? "Saving…" : effectiveDocNumber ? "Save Changes" : "Save"}</span>
        </button>
      </footer>

      {/* A4 Print & PDF Export Modal */}
      {isPrintModalOpen && (() => {
        const isDraftExport = dirty || !effectiveDocNumber;
        const docFile = generateDocumentPdfFilename({
          docType: documentType,
          docNumber: effectiveDocNumber || undefined,
          partyName: isSupplierParty ? previewData.supplier_name : previewData.customer_name,
          customerName: previewData.customer_name,
          supplierName: previewData.supplier_name,
          projectName: previewData.project_name,
          scopeOfWork: previewData.scope_of_work,
          subject: (previewData as { subject?: string }).subject,
          notes: previewData.notes,
          items: previewData.items,
          date: previewData.document_date,
        });
        const exportFilename = isDraftExport && !effectiveDocNumber
          ? `DRAFT ${docFile.filename}`
          : docFile.filename;
        const exportTitle = isDraftExport && !effectiveDocNumber
          ? `DRAFT ${docFile.title}`
          : docFile.title;

        return (
          <PrintModal
            isOpen={isPrintModalOpen}
            onClose={() => setIsPrintModalOpen(false)}
            editorHref={`/settings/designer?type=${documentType}`}
            documentFilename={exportFilename}
            documentTitle={exportTitle}
            isDraftOrUnsaved={isDraftExport}
            onSaveBeforeExport={
              !isFormDisabled
                ? async () => {
                    setIsPrintModalOpen(false);
                    await handleSaveDocument(undefined, { exportAfterSave: true });
                  }
                : undefined
            }
          >
            <div className="flex flex-col gap-6 print:gap-0">
              {(() => {
                const printPages = design.layout
                  ? getDocumentPageCount(design.layout, previewData.items.length, previewData.items, previewData)
                  : 1;
                return Array.from({ length: printPages }, (_, index) => (
                  <DynamicDocumentRenderer
                    key={index}
                    layout={design.layout}
                    company={company}
                    data={previewData}
                    isDesignerPreview={false}
                    scale={1}
                    pageNumber={index + 1}
                    totalPages={printPages}
                  />
                ));
              })()}
            </div>
          </PrintModal>
        );
      })()}
    </div>
  );
}

export default function DocumentSplitScreenEditor(props: DocumentSplitScreenEditorProps) {
  if (!props.isOpen) return null;
  const editorKey = `${props.initialInvoice?.id || "new"}-${
    props.initialInvoice?.invoice_number ||
    props.initialInvoice?.quotation_number ||
    props.initialInvoice?.proforma_number ||
    props.initialInvoice?.purchase_order_number ||
    props.initialInvoice?.delivery_note_number ||
    "draft"
  }`;
  return <DocumentSplitScreenEditorWorkspace key={editorKey} {...props} />;
}
