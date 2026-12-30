"use client";

import React, { CSSProperties, memo, useLayoutEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { Building2, Image as ImageIcon } from "lucide-react";
import { getBrandConfig, getCompanyPhoneSegments } from "@/lib/brandConfig";
import {
  documentUsesVat,
  DocumentLayout,
  DocumentTypeId,
  LayoutElement,
  TableColumnConfig,
  normalizePrintSettings,
  DOCUMENT_TYPE_OPTIONS,
} from "@/lib/documentDesigner";
import { formatDocNumber, type DocNumberingConfig } from "@/lib/documentNumbering";
import { CompanyDocInfo } from "./DocHeader";
import { numberToWordsArabic, numberToWordsEnglish } from "@/lib/amountInWords";
import { fmtAED, fmtDate, formatMoneyNumber } from "@/lib/helpers";
import { stripCustomPartyTags } from "@/lib/documentCustomer";
import PageDecorativeBorders from "./PageDecorativeBorders";
import MeasurementTotals from "./MeasurementTotals";
import { fitMeasurementSummaryLayout } from "@/lib/measurementPdfSummary";
import { reflowQuotationPageDom } from "@/lib/quotationDomReflow";
import type { QuotationClausesState } from "@/lib/quotationClauses";
import { getTickedSectionsByPlacement } from "@/lib/quotationClauses";
import QuotationClausesBlock from "./QuotationClausesBlock";

export interface MockDocumentData {
  document_number: string;
  document_date: string;
  supply_date?: string;
  due_date?: string;
  status?: string;
  customer_name: string;
  customer_trn?: string;
  customer_address?: string;
  contact_person?: string;
  contact_number?: string;
  contact_email?: string;
  supplier_name?: string;
  project_name?: string;
  project_number?: string;
  title?: string;
  subject?: string;
  location?: string;
  scope_of_work?: string;
  supply_time?: string;
  custom_headline?: string;
  custom_text?: string;
  custom_section_on_page_2?: boolean;
  terms_on_page_2?: boolean;
  notes_on_page_2?: boolean;
  clauses_snapshot?: QuotationClausesState | null;
  items: Array<{
    description: string;
    quantity: number;
    unit?: string;
    unit_price: number;
    discount?: number;
    vat_rate?: number;
    vat_amount: number;
    line_total: number;
    date?: string;
    type?: string;
    reference?: string;
    debit?: number;
    credit?: number;
    balance?: number;
    area_name?: string;
    dimensions?: string;
    calc_type?: string;
    calc_type_formula?: string;
    result_display?: string;
    result_unit?: string;
    calculated_total?: number;
  }>;
  subtotal: number;
  discount_amount?: number;
  vat_amount: number;
  vat_rate?: number;
  total_amount: number;
  advance_amount?: number;
  payment_terms?: string;
  terms_conditions?: string;
  notes?: string;
  customer_code?: string;
  customer_id?: string;
  opening_balance?: number;
  total_credits?: number;
}

export const SAMPLE_DOCUMENT_DATA: MockDocumentData = {
  document_number: "INV-2026-0042",
  document_date: "2026-09-24T08:00:00.000Z",
  supply_date: "2026-09-24T08:00:00.000Z",
  due_date: "2026-10-24T08:00:00.000Z",
  status: "approved",
  customer_name: "AL NABOODAH CONTRACTING CO. L.L.C",
  customer_trn: "100345678900003",
  customer_address: "Sheikh Zayed Road, P.O. Box 1234, Dubai, UAE",
  contact_person: "Eng. Tariq Mansoor",
  contact_number: "+971 4 399 0000",
  supplier_name: "EMIRATES STEEL ARKAN P.J.S.C",
  project_name: "Luxury Majlis & Event Tents Facility",
  project_number: "PRJ-2026-088",
  location: "Jumeirah Beach Residence, Dubai",
  scope_of_work: "Manufacturing, supply and installation of heavy-duty PVC event structures and aluminum framing.",
  items: [
    {
      description: "Custom Arabic Majlis Tent (20m x 40m) Heavy Duty Flame Retardant PVC",
      quantity: 1,
      unit: "Set",
      unit_price: 65000,
      discount: 0,
      vat_rate: 5,
      vat_amount: 3250,
      line_total: 68250,
    },
    {
      description: "Galvanized Steel & Aluminum Structural Truss Arches (300mm Profile)",
      quantity: 12,
      unit: "Pcs",
      unit_price: 3200,
      discount: 0,
      vat_rate: 5,
      vat_amount: 1920,
      line_total: 40320,
    },
    {
      description: "Double Glazed Tempered Glass Wall Panels & Entrance Double Door",
      quantity: 8,
      unit: "Units",
      unit_price: 2450,
      discount: 0,
      vat_rate: 5,
      vat_amount: 980,
      line_total: 20580,
    },
    {
      description: "On-site Rigging, Assembly, Anchoring & Safety Compliance Testing",
      quantity: 1,
      unit: "Job",
      unit_price: 15000,
      discount: 0,
      vat_rate: 5,
      vat_amount: 750,
      line_total: 15750,
    },
  ],
  subtotal: 138400,
  vat_amount: 6900,
  total_amount: 145300,
  advance_amount: 50000,
  payment_terms: "50% Advance on signing, 50% upon successful handover.",
  notes: "All materials conform to UAE Civil Defence and Dubai Municipality structural standards.",
};

const SAMPLE_NUMBERS: Record<DocumentTypeId, string> = {
  tax_invoice: "INV-001",
  quotation: "QUO-001",
  proforma_invoice: "PI-001",
  delivery_note: "DN-001",
  purchase_order: "PO-001",
  receipt_voucher: "RV-001",
  customer_statement: "SOA-001",
  supplier_bill: "BILL-001",
  salary_statement: "SLIP-2026-0042",
  project_handover: "HO-2026-0042",
  work_method_statement: "WMS-2026-0042",
  employee_payment_voucher: "EPV-2026-0042",
  measurement_sheet: "MS-2026-0001",
};

export function getSampleDocumentData(
  docType: DocumentTypeId,
  numberingConfig?: DocNumberingConfig
): MockDocumentData {
  const sampleDocNum = numberingConfig
    ? formatDocNumber(numberingConfig, numberingConfig.nextSequence || 1, new Date(2026, 8, 24))
    : SAMPLE_NUMBERS[docType];

  const base: MockDocumentData = {
    ...SAMPLE_DOCUMENT_DATA,
    document_number: sampleDocNum,
    items: SAMPLE_DOCUMENT_DATA.items.map((item) => ({ ...item })),
  };

  if (docType === "delivery_note") {
    return {
      ...base,
      items: base.items.map((item) => ({ ...item, unit_price: 0, vat_amount: 0, line_total: 0 })),
      subtotal: 0,
      vat_amount: 0,
      total_amount: 0,
      payment_terms: undefined,
      notes: "Goods received in good condition. Receiver name, signature, and delivery time must be recorded.",
    };
  }

  if (docType === "receipt_voucher" || docType === "employee_payment_voucher") {
    const isReceipt = docType === "receipt_voucher";
    return {
      ...base,
      customer_name: isReceipt ? "AL NABOODAH CONTRACTING CO. L.L.C" : "AHMED MOHAMMED (EMP-0042)",
      customer_trn: isReceipt ? base.customer_trn : undefined,
      items: [],
      subtotal: 25000,
      vat_amount: 0,
      total_amount: 25000,
      advance_amount: undefined,
      payment_terms: isReceipt ? "Bank Transfer" : "Salary Advance - Bank Transfer",
      notes: isReceipt ? "Part payment received against customer account." : "Approved employee payment against authorized request.",
    };
  }

  if (docType === "customer_statement") {
    return {
      ...base,
      document_number: "SOA-001",
      document_date: "2026-03-10",
      customer_name: "Al Karwan Solution FZC",
      customer_address: "Sharjah",
      customer_code: "CUST-101",
      opening_balance: 0,
      total_credits: 9000,
      items: [
        { description: "Previous Balance (Forwarded)", date: "", type: "Opening", reference: "—", debit: 0, credit: 0, balance: 0, quantity: 1, unit_price: 0, vat_amount: 0, line_total: 0 },
        { description: "Advance Payment for QTN104/26 & QTN105/26", date: "2026-02-09", type: "Payment", reference: "—", debit: 0, credit: 9000, balance: -9000, quantity: 1, unit_price: 9000, vat_amount: 0, line_total: -9000 },
        { description: "Pvc Water Tank Liner", date: "2026-03-07", type: "Invoice", reference: "INV-108", debit: 17673.60, credit: 0, balance: 8673.60, quantity: 1, unit_price: 17673.60, vat_amount: 0, line_total: 8673.60 },
        { description: "Pvc Water Tank Liner", date: "2026-03-10", type: "Invoice", reference: "INV-109", debit: 3028.72, credit: 0, balance: 11702.32, quantity: 1, unit_price: 3028.72, vat_amount: 0, line_total: 11702.32 },
      ],
      subtotal: 20702.32,
      vat_amount: 0,
      total_amount: 11702.32,
      advance_amount: undefined,
      payment_terms: "Your account balance is 11,702.32 AED. Please make your payment to cover the balance by the due date.\nMake all checks payable to Al Safwah Al Qabdha Tents IND L.L.C SP\n\nThank you for your business!",
      notes: undefined,
    };
  }

  if (docType === "salary_statement") {
    return {
      ...base,
      customer_name: "AHMED MOHAMMED (EMP-0042)",
      customer_trn: undefined,
      customer_address: "Operations Department - Site Supervisor",
      items: [
        { description: "Basic Salary", quantity: 1, unit_price: 9000, vat_amount: 0, line_total: 9000 },
        { description: "Housing Allowance", quantity: 1, unit_price: 2500, vat_amount: 0, line_total: 2500 },
        { description: "Transport Allowance", quantity: 1, unit_price: 1000, vat_amount: 0, line_total: 1000 },
        { description: "Advance Deduction", quantity: 1, unit_price: -500, vat_amount: 0, line_total: -500 },
      ],
      subtotal: 12500,
      vat_amount: 0,
      total_amount: 12000,
      advance_amount: undefined,
      payment_terms: undefined,
      notes: "Payroll period: September 2026 | Bank transfer reference: PAY-SEP-0042",
    };
  }

  if (docType === "project_handover" || docType === "work_method_statement") {
    return {
      ...base,
      items: [],
      subtotal: 0,
      vat_amount: 0,
      total_amount: 0,
      advance_amount: undefined,
      payment_terms: undefined,
      notes:
        docType === "project_handover"
          ? "The completed scope has been inspected and handed over with all required documentation. Outstanding observations, if any, are recorded below."
          : "Execute the described works in accordance with the approved sequence, risk controls, permits, and site safety requirements.",
    };
  }

  if (docType === "measurement_sheet") {
    return {
      ...base,
      document_number: "MS-2026-0001",
      document_date: "2026-09-30T00:00:00.000Z",
      customer_name: "Elegance Tents And Sheds Installation",
      project_name: "PVC Parking Shade Fabrication & Joint Takeoff",
      project_number: "PRJ-2026-0091",
      items: [
        {
          description: "PVC Parking Shade Fabric & Centre Joint\nParking Bay 1-6 standard cantilever shade",
          quantity: 6,
          unit: "pcs",
          unit_price: 5.0,
          vat_rate: 0,
          vat_amount: 0,
          line_total: 1401.6,
          area_name: "Area 1",
          dimensions: "L: 12000 mm\nW: 5200 mm",
          calc_type_formula: "PVC Edge + Centre Joint\n((2L + 1CJ) + 2W) * Qty => (3L + 2W) * Qty",
          result_display: "280.320 m",
          result_unit: "m",
        },
        {
          description: "PVC Parking Shade Fabric & Centre Joint\nParking Bay 7-14 standard cantilever shade",
          quantity: 8,
          unit: "pcs",
          unit_price: 5.0,
          vat_rate: 0,
          vat_amount: 0,
          line_total: 1881.6,
          area_name: "Area 2",
          dimensions: "L: 12000 mm\nW: 5200 mm",
          calc_type_formula: "PVC Edge + Centre Joint\n((2L + 1CJ) + 2W) * Qty => (3L + 2W) * Qty",
          result_display: "376.320 m",
          result_unit: "m",
        },
        {
          description: "PVC Parking Shade Fabric & Centre Joint\nParking Bay 15-22 standard cantilever shade",
          quantity: 8,
          unit: "pcs",
          unit_price: 5.0,
          vat_rate: 0,
          vat_amount: 0,
          line_total: 1884.8,
          area_name: "Area 3",
          dimensions: "L: 12000 mm\nW: 5000 mm",
          calc_type_formula: "PVC Edge + Centre Joint\n((2L + 1CJ) + 2W) * Qty => (3L + 2W) * Qty",
          result_display: "376.960 m",
          result_unit: "m",
        },
        {
          description: "PVC Parking Shade Fabric & Centre Joint\nParking Bay 23-30 standard cantilever shade",
          quantity: 8,
          unit: "pcs",
          unit_price: 5.0,
          vat_rate: 0,
          vat_amount: 0,
          line_total: 1884.8,
          area_name: "Area 4",
          dimensions: "L: 12000 mm\nW: 5000 mm",
          calc_type_formula: "PVC Edge + Centre Joint\n((2L + 1CJ) + 2W) * Qty => (3L + 2W) * Qty",
          result_display: "376.960 m",
          result_unit: "m",
        },
      ],
      subtotal: 7052.8,
      vat_amount: 352.64,
      total_amount: 7405.44,
      advance_amount: undefined,
      payment_terms: undefined,
      notes: "Dimensions normalized to metric standard (1000 mm = 1 m). Linear (m), area (m²), and counts (pcs) strictly segregated. Fabrications conform to approved engineering specifications.",
    };
  }

  return base;
}

interface DynamicDocumentRendererProps {
  layout: DocumentLayout;
  company: CompanyDocInfo | null;
  data?: MockDocumentData;
  isDesignerPreview?: boolean;
  scale?: number;
  pageNumber?: number;
  totalPages?: number;
}

import {
  computeEffectiveLayout,
  computePaginationPlan,
  computeTextOverflowPlan,
  ItemDescriptionLike,
  DocumentFitText,
  TextContinuationPage,
} from "@/lib/documentLayoutEngine";
import { generateDocumentPdfFilename } from "@/lib/documentFilename";

export function getItemsPerPage(layout: DocumentLayout): number {
  const lineItems = layout.elements.find((element) => element.type === "line_items" && element.visible);
  if (!lineItems) return Number.MAX_SAFE_INTEGER;
  const rowHeight = Math.max(4, lineItems.tableSettings?.rowHeight || 8.5);
  const headerHeight = Math.max(7, lineItems.tableSettings?.headerFontSize ? lineItems.tableSettings.headerFontSize * 0.35 + 4 : rowHeight);
  return Math.max(1, Math.floor((lineItems.height - headerHeight) / rowHeight));
}

export function getDocumentPageCount(
  layout: DocumentLayout,
  itemCount: number,
  itemsData?: ItemDescriptionLike[],
  documentText?: DocumentFitText
): number {
  const fittedLayout = fitMeasurementSummaryLayout(layout, documentText);
  const plan = computePaginationPlan(fittedLayout, itemCount, itemsData, documentText);
  const basePages = plan.totalPages;
  const textPlan = computeTextOverflowPlan(fittedLayout, basePages, documentText);
  return textPlan.totalDocumentPages;
}

export function replaceDocumentTokens(
  value: string,
  providedData?: MockDocumentData,
  layout?: Partial<DocumentLayout>,
  company?: CompanyDocInfo | null
): string {
  if (!value) return "";
  const brand = getBrandConfig(company);
  const data = providedData || getSampleDocumentData(layout?.documentType || "tax_invoice");
  const hr = data as unknown as Record<string, unknown>;
  const getNum = (v: unknown): number | undefined => typeof v === "number" ? v : typeof v === "string" && !isNaN(Number(v)) ? Number(v) : undefined;
  let str = value;

  const tokens: Record<string, string | number | undefined> = {
    company_name: brand.legal_name || brand.name || "",
    "company.name": brand.name || "",
    "company.legal_name": brand.legal_name || brand.name || "",
    company_short: brand.name || "",
    company_name_ar: brand.arabic_name || "",
    "company.arabic_name": brand.arabic_name || "",
    trn: brand.trn || "",
    company_trn: brand.trn || "",
    "company.trn": brand.trn || "",
    address: brand.address || "",
    company_address: brand.address || "",
    "company.address": brand.address || "",
    phone: brand.phone || "",
    company_phone: brand.phone || "",
    "company.phone": brand.phone || "",
    email: brand.email || "",
    company_email: brand.email || "",
    "company.email": brand.email || "",
    website: brand.website || "",
    company_website: brand.website || "",
    "company.website": brand.website || "",
    bank_name: brand.bank_name || "",
    iban: brand.iban || "",
    swift: brand.swift_bic || "",
    bank_account: brand.bank_account_name || brand.legal_name || "",

    doc_number: data.document_number || "",
    document_number: data.document_number || "",
    doc_date: fmtDate(data.document_date) || "",
    document_date: fmtDate(data.document_date) || "",
    due_date: data.due_date ? fmtDate(data.due_date) : "",
    supply_date: data.supply_date ? fmtDate(data.supply_date) : fmtDate(data.document_date) || "",
    payment_terms: stripCustomPartyTags(data.payment_terms) || "",
    supply_time: data.supply_time || "",
    custom_headline: stripCustomPartyTags(data.custom_headline || data.subject) || "",
    custom_text: stripCustomPartyTags(data.custom_text) || "",
    project_name: stripCustomPartyTags(data.project_name) || "",
    project_number: data.project_number || "",
    site_location: data.location || "",
    notes: stripCustomPartyTags(data.notes) || "",

    customer_name: data.customer_name || "",
    customer_trn: data.customer_trn || "",
    customer_address: data.customer_address || "",
    contact_person: data.contact_person || "",
    contact_number: data.contact_number || "",
    contact_email: data.contact_email || "",

    supplier_name: data.supplier_name || data.customer_name || "",
    supplier_trn: data.customer_trn || "",
    supplier_address: data.customer_address || "",

    subtotal: data.subtotal ? fmtAED(data.subtotal) : "0.00",
    vat: data.vat_amount ? fmtAED(data.vat_amount) : "0.00",
    vat_amount: data.vat_amount ? fmtAED(data.vat_amount) : "0.00",
    vat_rate: data.vat_rate ? `${data.vat_rate}%` : "5%",
    grand_total: data.total_amount != null ? fmtAED(data.total_amount) : "AED 0.00",
    total_amount: data.total_amount != null ? fmtAED(data.total_amount) : "AED 0.00",
    balance: data.total_amount != null ? fmtAED(data.total_amount) : "AED 0.00",
    balance_due: fmtAED((data.total_amount || 0) - (data.advance_amount || 0)),
    closing_balance: data.total_amount != null ? fmtAED(data.total_amount) : "AED 0.00",
    current_balance: data.total_amount != null ? fmtAED(data.total_amount) : "AED 0.00",
    advance_amount: data.advance_amount ? fmtAED(data.advance_amount) : "0.00",
    amount_in_words: numberToWordsEnglish(data.total_amount),
    opening_balance: data.opening_balance != null ? fmtAED(data.opening_balance) : "AED 0.00",
    previous_balance: data.opening_balance != null ? fmtAED(data.opening_balance) : "AED 0.00",
    total_credits: data.total_credits != null ? fmtAED(data.total_credits) : "AED 0.00",
    credits: data.total_credits != null ? fmtAED(data.total_credits) : "AED 0.00",
    new_charges: data.subtotal != null ? fmtAED(data.subtotal) : "AED 0.00",
    charges: data.subtotal != null ? fmtAED(data.subtotal) : "AED 0.00",
    customer_id: (() => {
      const rawCode = (data.customer_code || "").trim();
      const rawId = (data.customer_id || "").trim();
      if (rawCode && !/^(QUO|QTN|QT|INV|TAX|PI|PRO|DN|DLV|PO|RV|RCV)[-_/]/i.test(rawCode)) {
        return rawCode;
      }
      if (rawId && !/^(QUO|QTN|QT|INV|TAX|PI|PRO|DN|DLV|PO|RV|RCV)[-_/]/i.test(rawId)) {
        return rawId.length > 8 ? rawId.slice(0, 8).toUpperCase() : rawId;
      }
      return "—";
    })(),
    customer_code: (() => {
      const rawCode = (data.customer_code || "").trim();
      const rawId = (data.customer_id || "").trim();
      if (rawCode && !/^(QUO|QTN|QT|INV|TAX|PI|PRO|DN|DLV|PO|RV|RCV)[-_/]/i.test(rawCode)) {
        return rawCode;
      }
      if (rawId && !/^(QUO|QTN|QT|INV|TAX|PI|PRO|DN|DLV|PO|RV|RCV)[-_/]/i.test(rawId)) {
        return rawId.length > 8 ? rawId.slice(0, 8).toUpperCase() : rawId;
      }
      return "—";
    })(),

    // HR & Payroll tokens
    employee_name: typeof hr.employee_name === "string" ? hr.employee_name : data.customer_name || "",
    employee_number: typeof hr.employee_number === "string" ? hr.employee_number : "",
    designation: typeof hr.designation === "string" ? hr.designation : "",
    department: typeof hr.department === "string" ? hr.department : "",
    basic_salary: getNum(hr.basic_salary) !== undefined ? fmtAED(getNum(hr.basic_salary)!) : data.subtotal ? fmtAED(Number(data.subtotal) * 0.7) : "0.00",
    allowances: getNum(hr.allowances) !== undefined ? fmtAED(getNum(hr.allowances)!) : "0.00",
    gross_salary: data.subtotal ? fmtAED(data.subtotal) : "0.00",
    overtime_hours: String(hr.overtime_hours || 0),
    overtime_amount: getNum(hr.overtime_amount) !== undefined ? fmtAED(getNum(hr.overtime_amount)!) : "0.00",
    deductions: getNum(hr.deductions) !== undefined ? fmtAED(getNum(hr.deductions)!) : "0.00",
    net_salary: getNum(hr.net_salary) !== undefined ? fmtAED(getNum(hr.net_salary)!) : data.total_amount ? fmtAED(data.total_amount) : "0.00",
  };

  for (const [k, v] of Object.entries(tokens)) {
    const val = v !== undefined && v !== null ? String(v) : "";
    str = str.replaceAll(`{{${k}}}`, val).replaceAll(`{${k}}`, val);
  }
  return str;
}

const ARABIC_CHAR_RE = /[\u0600-\u06FF\u0750-\u077F\u0870-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const ARABIC_LEAD_RE = /^[\s•\-*➢0-9.)(:]*[\u0600-\u06FF\u0750-\u077F\u0870-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
// Keep Arabic words and internal digits/percent/parentheses together inside one RTL isolate
// without swallowing outer English wrapper parentheses like "Customer Details (بيانات العميل):".
const ARABIC_RUN_SPLIT_RE =
  /([\u0600-\u06FF\u0750-\u077F\u0870-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+(?:(?:[\s\u060C\u061B\u061F:/\-+%0-9.,]|\([^()]*[\u0600-\u06FF0-9][^()]*\))*[\u0600-\u06FF\u0750-\u077F\u0870-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+)*(?:\s*\([0-9%+\-/.,\s]+\))?)/g;

function renderArabicInlineSegments(line: string, keyPrefix = "ar"): React.ReactNode {
  if (!line || !ARABIC_CHAR_RE.test(line)) return line;
  const parts = line.split(ARABIC_RUN_SPLIT_RE);
  return parts.map((part, idx) =>
    ARABIC_CHAR_RE.test(part) ? (
      <span
        key={`${keyPrefix}-${idx}`}
        lang="ar"
        dir="rtl"
        className="font-arabic"
        style={{
          fontFamily: "'Noto Sans Arabic', 'Segoe UI Arabic', 'Amiri', Arial, sans-serif",
          letterSpacing: "0px",
          unicodeBidi: "isolate",
        }}
      >
        {part}
      </span>
    ) : part ? (
      <span
        key={`${keyPrefix}-${idx}`}
        dir="ltr"
        style={{ unicodeBidi: "isolate" }}
      >
        {part}
      </span>
    ) : null
  );
}

function renderBilingualRuns(text: string | null | undefined): React.ReactNode {
  if (!text) return text ?? "";
  if (!ARABIC_CHAR_RE.test(text)) return text;
  if (!text.includes("\n")) {
    return renderArabicInlineSegments(text, "line");
  }
  const lines = text.split(/\r?\n/);
  return lines.map((line, lIdx) => {
    const isRtlLine = ARABIC_LEAD_RE.test(line);
    return (
      <span
        key={`ln-${lIdx}`}
        dir={isRtlLine ? "rtl" : ARABIC_CHAR_RE.test(line) ? "auto" : undefined}
        className={isRtlLine ? "block text-right" : "block"}
        style={isRtlLine ? { unicodeBidi: "plaintext" } : undefined}
      >
        {renderArabicInlineSegments(line, `ln-${lIdx}`)}
      </span>
    );
  });
}

function renderLineItemDescription(
  description: string | null | undefined,
  options?: { enhanceHierarchy?: boolean }
): React.ReactNode {
  if (!description) return "";
  const enhance = Boolean(options?.enhanceHierarchy);
  const rawLines = description.split(/\r?\n/);
  // Remove standalone stray "*" lines while keeping intentional sub-lines cleanly aligned
  const cleanedLines = rawLines.filter((line) => line.trim() !== "*");
  if (cleanedLines.length <= 1) {
    const single = (cleanedLines[0] ?? "").replace(/^\*\s+/, "");
    return <span style={{ whiteSpace: "pre-wrap" }}>{renderBilingualRuns(single)}</span>;
  }
  return (
    <div className="space-y-0.5" style={{ whiteSpace: "pre-wrap" }}>
      {cleanedLines.map((line, idx) => {
        const trimmed = line.trim();
        const isBulletLine = /^\*\s+/.test(trimmed);
        const bodyText = isBulletLine ? trimmed.replace(/^\*\s+/, "") : line;
        const isRtlLine = ARABIC_LEAD_RE.test(bodyText);
        const isNumberedOrBullet = /^(?:[-•*➢❖✓]|\d+[.)])\s*/.test(trimmed);
        const isSubHeading = enhance && /:-$/.test(trimmed) && !isBulletLine;
        const isFirstTitle = enhance && idx === 0 && !isNumberedOrBullet && trimmed.length > 0;
        if (isBulletLine) {
          return (
            <div
              key={idx}
              dir={isRtlLine ? "rtl" : ARABIC_CHAR_RE.test(bodyText) ? "auto" : undefined}
              className={`flex items-start gap-1.5 text-slate-700 ${isRtlLine ? "flex-row-reverse text-right" : "pl-1"}`}
              style={{ fontSize: "0.94em", lineHeight: 1.25, whiteSpace: "pre-wrap" }}
            >
              <span className="select-none shrink-0 text-slate-500">•</span>
              <span className="min-w-0 flex-1" style={{ whiteSpace: "pre-wrap" }}>{renderArabicInlineSegments(bodyText, `desc-${idx}`)}</span>
            </div>
          );
        }
        return (
          <div
            key={idx}
            dir={isRtlLine ? "rtl" : ARABIC_CHAR_RE.test(bodyText) ? "auto" : undefined}
            className={isRtlLine ? "text-right" : undefined}
            style={{
              whiteSpace: "pre-wrap",
              ...(isFirstTitle || isSubHeading
                ? { fontWeight: 700, color: "#0F172A", marginTop: isSubHeading && idx > 0 ? "2px" : undefined }
                : {}),
              ...(isRtlLine ? { unicodeBidi: "plaintext" } : {}),
            }}
          >
            {renderArabicInlineSegments(bodyText, `desc-${idx}`)}
          </div>
        );
      })}
    </div>
  );
}

function DynamicDocumentRenderer({
  layout: savedLayout,
  company,
  data: providedData,
  isDesignerPreview = false,
  scale = 1,
  pageNumber = 1,
  totalPages,
}: DynamicDocumentRendererProps) {
  const data = useMemo(() => {
    const rawData = providedData || getSampleDocumentData(savedLayout.documentType, savedLayout.numberingConfig);
    const effectiveDocNumber =
      !isDesignerPreview && providedData?.document_number
        ? providedData.document_number
        : savedLayout.numberingConfig
        ? formatDocNumber(
            savedLayout.numberingConfig,
            savedLayout.numberingConfig.nextSequence || 1,
            rawData.document_date ? new Date(rawData.document_date) : new Date(2026, 8, 24)
          )
        : rawData.document_number;
    return {
      ...rawData,
      document_number: effectiveDocNumber,
      payment_terms: stripCustomPartyTags(rawData.payment_terms),
      terms_conditions: stripCustomPartyTags(rawData.terms_conditions),
      notes: stripCustomPartyTags(rawData.notes),
      project_name: stripCustomPartyTags(rawData.project_name),
    };
  }, [providedData, savedLayout.documentType, savedLayout.numberingConfig, isDesignerPreview]);

  const layout = useMemo(() => fitMeasurementSummaryLayout(savedLayout, data), [savedLayout, data]);
  const brand = useMemo(() => getBrandConfig(company), [company]);
  const [logoFailed, setLogoFailed] = useState(false);
  const pageContainerRef = useRef<HTMLDivElement>(null);

  const printSettings = normalizePrintSettings(layout.page?.printSettings);
  const isGrayscale = printSettings.colorMode === "grayscale";
  const isPrinterFriendly = printSettings.printerFriendlyMode;
  const isHighContrast = printSettings.borderContrast === "high" || printSettings.borderContrast === "maximum";

  const rawBorderColor =
    printSettings.borderContrast === "maximum"
      ? "#1E293B"
      : isHighContrast
      ? "#64748B"
      : (layout.branding?.borderColor || brand.colors.border);

  const colors = {
    primary: isGrayscale ? "#0F172A" : (layout.branding?.companyHeaderColor || layout.branding?.primaryColor || brand.colors.primary),
    companyHeader: isGrayscale ? "#0F172A" : (layout.branding?.companyHeaderColor || layout.branding?.primaryColor || brand.colors.primary),
    titleBg: isPrinterFriendly ? "#FFFFFF" : isGrayscale ? "#0F172A" : (layout.branding?.titleBackground || layout.branding?.primaryColor || brand.colors.primary),
    titleText: isPrinterFriendly ? (layout.branding?.titleBackground || layout.branding?.primaryColor || brand.colors.primary) : (layout.branding?.titleTextColor || "#FFFFFF"),
    accent: isGrayscale ? "#334155" : (layout.branding?.accentColor || brand.colors.accent),
    text: isGrayscale ? "#0F172A" : (layout.branding?.textColor || brand.colors.text),
    muted: isGrayscale ? "#475569" : (layout.branding?.mutedColor || brand.colors.muted),
    border: isGrayscale ? "#475569" : (layout.branding?.borderColor || rawBorderColor),
    tableHeader: isPrinterFriendly ? "#FFFFFF" : isGrayscale ? "#0F172A" : (layout.branding?.tableHeaderColor || brand.colors.tableHeader),
    tableHeaderTextColor: isPrinterFriendly ? (layout.branding?.tableHeaderColor || "#0F172A") : (layout.branding?.tableHeaderTextColor || "#FFFFFF"),
    tableRowBg: isGrayscale ? "#FFFFFF" : (layout.branding?.tableRowBackground || "#FFFFFF"),
    tableRowAlt: isGrayscale ? "#F8FAFC" : (layout.branding?.tableRowAlternating || "#F8FAFC"),
    totalHighlight: isGrayscale ? "#F1F5F9" : (layout.branding?.totalHighlightColor || brand.colors.totalHighlight),
    footerBg: isGrayscale ? "#FFFFFF" : (layout.branding?.footerBackground || "#FFFFFF"),
    footerText: isGrayscale ? "#475569" : (layout.branding?.footerTextColor || layout.branding?.mutedColor || brand.colors.muted),
  };

  const advance = Number(data.advance_amount) || 0;
  const balanceDue = Math.max(0, data.total_amount - advance);

  const documentFitData: DocumentFitText = useMemo(
    () => ({
      ...data,
      company_name: company?.legal_name || company?.name || undefined,
      company_name_ar: company?.arabic_name || undefined,
      company_address: company?.address || undefined,
      company_trn: company?.trn || undefined,
      company_phone: company?.phone || undefined,
      company_email: company?.email || undefined,
    }),
    [data, company?.legal_name, company?.name, company?.arabic_name, company?.address, company?.trn, company?.phone, company?.email]
  );

  // Compute intelligent pagination plan with item line-wrap awareness
  const paginationPlan = useMemo(
    () => computePaginationPlan(layout, data.items.length, data.items, documentFitData),
    [layout, data.items, documentFitData]
  );
  const resolvedTotalPages = totalPages || paginationPlan.totalPages;
  const currentPageInfo = paginationPlan.pageItemRanges.find((p) => p.pageNumber === pageNumber) || {
    pageNumber,
    startIndex: 0,
    endIndex: data.items.length,
    itemCount: data.items.length,
    isLastPage: pageNumber >= resolvedTotalPages,
  };

  const firstItemIndex = currentPageInfo.startIndex;
  const pageItems = data.items.slice(currentPageInfo.startIndex, currentPageInfo.endIndex);
  const isLastPage = pageNumber >= resolvedTotalPages || currentPageInfo.isLastPage;
  const usesVat = documentUsesVat(layout.documentType);
  const totalCredits = data.items.reduce((sum, item) => sum + (Number(item.credit) || 0), 0);
  const totalDeductions = Math.max(0, data.subtotal - data.total_amount);

  // Compute text overflow plan (only for real documents, not designer preview)
  const textOverflowPlan = useMemo(
    () =>
      !isDesignerPreview
        ? computeTextOverflowPlan(layout, paginationPlan.totalPages, documentFitData)
        : {
            hasTextOverflow: false,
            continuationPages: [],
            totalDocumentPages: paginationPlan.totalPages,
            baseItemPages: paginationPlan.totalPages,
            suppressSignaturesOnItemPage: false,
          },
    [isDesignerPreview, layout, paginationPlan.totalPages, documentFitData]
  );
  const isTextContinuationPage = textOverflowPlan.hasTextOverflow && pageNumber > paginationPlan.totalPages;
  const textContinuationPageInfo: TextContinuationPage | null = isTextContinuationPage
    ? (textOverflowPlan.continuationPages.find((p) => p.pageNumber === pageNumber) || null)
    : null;

  // Calculate dynamic effective layout geometry with flow-aware positioning and intelligent single-page compaction
  const effectiveGeometry = useMemo(() => {
    const geom = computeEffectiveLayout(
      layout,
      pageItems.length,
      isLastPage,
      pageNumber,
      resolvedTotalPages,
      pageItems,
      documentFitData
    );
    // When text overflow moves signatures to the final continuation page, suppress them on the item page
    if (textOverflowPlan.hasTextOverflow && textOverflowPlan.suppressSignaturesOnItemPage && !isTextContinuationPage) {
      return {
        ...geom,
        elements: geom.elements.map((el) =>
          el.type === "company_signature" || el.type === "company_stamp"
            ? { ...el, effectiveVisible: false }
            : el
        ),
      };
    }
    return geom;
  }, [
    layout,
    pageItems,
    isLastPage,
    pageNumber,
    resolvedTotalPages,
    documentFitData,
    textOverflowPlan.hasTextOverflow,
    textOverflowPlan.suppressSignaturesOnItemPage,
    isTextContinuationPage,
  ]);

  useLayoutEffect(() => {
    if (isDesignerPreview || layout.documentType !== "quotation") return;
    const el = pageContainerRef.current;
    if (!el) return;
    const run = () => {
      try {
        reflowQuotationPageDom(el);
      } catch {
        // Non-fatal fallback to static geometry
      }
    };
    run();
    let cancelled = false;
    if (typeof document !== "undefined" && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) run();
      });
    }
    return () => {
      cancelled = true;
    };
  }, [isDesignerPreview, layout, data, pageNumber, totalPages, scale, effectiveGeometry]);

  const dataRecord = data as Record<string, unknown>;
  const { filename: autoPdfFilename, title: autoPdfTitle } = generateDocumentPdfFilename({
    docType: layout.documentType,
    docNumber: (dataRecord.document_number as string) || (dataRecord.reference_number as string) || (dataRecord.voucher_number as string) || data.document_number,
    partyName: (dataRecord.customer_name as string) || (dataRecord.supplier_name as string) || (dataRecord.employee_name as string) || (dataRecord.received_from as string) || ((data as Record<string, unknown>).customer_name as string),
    customerName: (dataRecord.customer_name as string) || ((data as Record<string, unknown>).customer_name as string),
    supplierName: (dataRecord.supplier_name as string) || ((data as Record<string, unknown>).supplier_name as string),
    employeeName: (dataRecord.employee_name as string) || ((data as Record<string, unknown>).employee_name as string),
    workDescription: (dataRecord.work_description as string) || (dataRecord.scope_of_work as string) || (dataRecord.project_name as string),
    subject: (dataRecord.subject as string) || (dataRecord.title as string),
    projectName: (dataRecord.project_name as string),
    items: Array.isArray(dataRecord.items) ? (dataRecord.items as Array<{ description?: string }>) : undefined,
    date: (dataRecord.document_date as string) || (dataRecord.date as string) || (dataRecord.voucher_date as string) || data.document_date,
    period: (dataRecord.payroll_month as string) || (dataRecord.period as string),
  });

  const fontWeight = (weight: LayoutElement["fontWeight"]): CSSProperties["fontWeight"] => {
    if (weight === "extrabold") return 800;
    if (weight === "bold") return 700;
    if (weight === "semibold") return 600;
    if (weight === "medium") return 500;
    return weight === "normal" ? 400 : undefined;
  };

  const resolvePt = (customPt: number | undefined, fallbackPt: number): number => {
    if (customPt !== undefined && Number.isFinite(customPt)) return Math.max(4, customPt);
    return fallbackPt;
  };

  const elementAppearance = (elem: LayoutElement): CSSProperties => ({
    ...(elem.fontSize !== undefined ? { fontSize: `${elem.fontSize}pt` } : {}),
    ...(elem.fontWeight ? { fontWeight: fontWeight(elem.fontWeight) } : {}),
    ...(elem.fontStyle ? { fontStyle: elem.fontStyle } : {}),
    ...(elem.textDecoration ? { textDecoration: elem.textDecoration } : {}),
    ...(elem.fontFamily ? { fontFamily: elem.fontFamily } : {}),
    ...(elem.textAlign ? { textAlign: elem.textAlign } : {}),
    ...(elem.color ? { color: elem.color } : {}),
    ...(elem.backgroundColor ? { backgroundColor: elem.backgroundColor } : {}),
    ...(elem.borderWidth !== undefined
      ? { border: `${elem.borderWidth}px solid ${elem.borderColor || colors.border}` }
      : {}),
    ...(elem.borderRadius !== undefined ? { borderRadius: `${elem.borderRadius}px` } : {}),
    ...(elem.padding !== undefined ? { padding: `${elem.padding}mm` } : {}),
    ...(elem.lineHeight !== undefined ? { lineHeight: elem.lineHeight } : {}),
    ...(elem.letterSpacing !== undefined ? { letterSpacing: `${elem.letterSpacing}px` } : {}),
    ...(elem.textWrapping === "nowrap"
      ? { whiteSpace: "nowrap" }
      : elem.textWrapping === "clip"
      ? { overflow: "hidden", textOverflow: "clip", whiteSpace: "nowrap" }
      : {}),
    opacity: elem.opacity ?? 1,
  });

  const replaceTokens = (value: string): string => {
    return replaceDocumentTokens(value, data, layout, company);
  };

  const replaceCompanyTokens = replaceTokens;

  // Render individual element content based on its type
  function renderElementContent(elem: LayoutElement) {
    switch (elem.type) {
      case "watermark": {
        const bgImg = elem.imageSrc || brand.assets.watermark || brand.assets.background || brand.assets.logo;
        const effectiveOpacity = elem.opacity ?? layout.page?.watermarkOpacity ?? 0.08;
        return (
          <div className="w-full h-full flex items-center justify-center pointer-events-none select-none overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={bgImg}
              alt=""
              className="w-full h-full object-contain"
              style={{ opacity: effectiveOpacity }}
            />
          </div>
        );
      }

      case "logo": {
        const logoSrc = elem.imageSrc || brand.assets.logo;
        if (!logoFailed && logoSrc) {
          return (
            <div
              className="w-full h-full flex items-center justify-center overflow-hidden"
              style={{
                backgroundColor: elem.backgroundColor,
                border: elem.borderWidth ? `${elem.borderWidth}px solid ${elem.borderColor || colors.border}` : undefined,
                borderRadius: elem.borderRadius ? `${elem.borderRadius}px` : undefined,
                opacity: elem.opacity ?? 1,
                ...elementAppearance(elem),
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={logoSrc}
                alt={brand.legal_name || "Company Logo"}
                className="w-full h-full"
                style={{
                  objectFit: elem.imageFit || "contain",
                }}
                onError={() => setLogoFailed(true)}
              />
            </div>
          );
        }
        return (
          <div
            className="w-full h-full flex items-center justify-center border rounded"
            style={{ borderColor: colors.border, color: colors.primary }}
          >
            <Building2 size={24} />
          </div>
        );
      }

      case "company_name_en": {
        const enPt = resolvePt(elem.fontSize, 11.0);
        const textAlign = elem.textAlign || "center";
        const justifyClass = textAlign === "left" ? "justify-start" : textAlign === "right" ? "justify-end" : "justify-center";
        return (
          <div
            className={`w-full min-h-full flex items-center ${justifyClass} uppercase tracking-wider select-text overflow-visible`}
            style={{
              fontWeight: elem.fontWeight === "extrabold" ? 800 : elem.fontWeight === "bold" ? 700 : 600,
              fontStyle: elem.fontStyle || "normal",
              fontFamily: elem.fontFamily || "inherit",
              letterSpacing: elem.letterSpacing !== undefined ? `${elem.letterSpacing}px` : "0.04em",
              lineHeight: elem.lineHeight ? elem.lineHeight : 1.18,
              color: elem.color || colors.companyHeader,
              backgroundColor: elem.backgroundColor,
              border: elem.borderWidth ? `${elem.borderWidth}px solid ${elem.borderColor || colors.border}` : undefined,
              borderRadius: elem.borderRadius ? `${elem.borderRadius}px` : undefined,
              opacity: elem.opacity ?? 1,
              wordBreak: "break-word",
              overflowWrap: "break-word",
              textAlign,
              ...elementAppearance(elem),
              fontSize: `${enPt}pt`,
            }}
          >
            <span className={`w-full block ${textAlign === "left" ? "text-left" : textAlign === "right" ? "text-right" : "text-center"}`}>
              {elem.customText || brand.legal_name || brand.name}
            </span>
          </div>
        );
      }

      case "company_name_ar": {
        const arPt = resolvePt(elem.fontSize, 12.5);
        const textAlign = elem.textAlign || "center";
        const justifyClass = textAlign === "left" ? "justify-start" : textAlign === "right" ? "justify-end" : "justify-center";
        return (
          <div
            className={`w-full min-h-full flex items-center ${justifyClass} font-arabic select-text overflow-visible`}
            dir="rtl"
            style={{
              fontWeight: elem.fontWeight === "bold" ? 700 : elem.fontWeight === "semibold" ? 600 : 700,
              fontStyle: elem.fontStyle || "normal",
              color: elem.color || colors.accent,
              letterSpacing: elem.letterSpacing !== undefined ? `${elem.letterSpacing}px` : "0.01em",
              lineHeight: elem.lineHeight ? elem.lineHeight : 1.25,
              fontFamily:
                elem.fontFamily ||
                "'Noto Sans Arabic', 'Segoe UI Arabic', 'Amiri', 'Scheherazade New', 'Traditional Arabic', 'Noto Naskh Arabic', Arial, sans-serif",
              backgroundColor: elem.backgroundColor,
              border: elem.borderWidth ? `${elem.borderWidth}px solid ${elem.borderColor || colors.border}` : undefined,
              borderRadius: elem.borderRadius ? `${elem.borderRadius}px` : undefined,
              opacity: elem.opacity ?? 1,
              wordBreak: "break-word",
              overflowWrap: "break-word",
              textAlign,
              ...elementAppearance(elem),
              fontSize: `${arPt}pt`,
            }}
          >
            <span className={`w-full block ${textAlign === "left" ? "text-left" : textAlign === "right" ? "text-right" : "text-center"}`}>
              {elem.customText || brand.arabic_name}
            </span>
          </div>
        );
      }

      case "company_address": {
        const addrPt = resolvePt(elem.fontSize, 7.6);
        const textAlign = elem.textAlign || "center";
        const alignClass = textAlign === "left" ? "items-start text-left" : textAlign === "right" ? "items-end text-right" : "items-center text-center";
        return (
          <div
            className={`w-full min-h-full flex flex-col justify-start leading-tight select-text overflow-visible ${alignClass}`}
            style={{
              textAlign,
              color: elem.color || colors.muted,
              fontStyle: elem.fontStyle || "normal",
              fontFamily: elem.fontFamily || "inherit",
              letterSpacing: elem.letterSpacing !== undefined ? `${elem.letterSpacing}px` : undefined,
              lineHeight: elem.lineHeight ? elem.lineHeight : 1.2,
              backgroundColor: elem.backgroundColor,
              border: elem.borderWidth ? `${elem.borderWidth}px solid ${elem.borderColor || colors.border}` : undefined,
              borderRadius: elem.borderRadius ? `${elem.borderRadius}px` : undefined,
              opacity: elem.opacity ?? 1,
              ...elementAppearance(elem),
              fontSize: `${addrPt}pt`,
            }}
          >
            {elem.customText ? (
              <div className={`w-full ${textAlign === "left" ? "text-left" : textAlign === "right" ? "text-right" : "text-center"} leading-snug break-words`}>
                {replaceCompanyTokens(elem.customText)}
              </div>
            ) : (
              <div className={`w-full flex flex-col ${alignClass} gap-0.5`}>
                <div className={`text-slate-600 leading-tight break-words max-w-full ${textAlign === "left" ? "text-left" : textAlign === "right" ? "text-right" : "text-center"}`}>
                  {brand.address}
                </div>
                <div
                  className={`font-semibold text-slate-800 leading-tight max-w-full flex flex-wrap gap-x-1.5 gap-y-0.5 ${
                    textAlign === "left"
                      ? "justify-start text-left"
                      : textAlign === "right"
                      ? "justify-end text-right"
                      : "justify-center text-center"
                  }`}
                  style={{ fontSize: `${addrPt}pt` }}
                >
                  <span className="whitespace-nowrap">
                    TRN: <span className="font-mono font-bold" style={{ color: colors.companyHeader }}>{brand.trn || "N/A"}</span>
                  </span>
                  {brand.phone && (
                    <span className="inline-flex flex-wrap items-center gap-x-1">
                      <span aria-hidden="true">|</span>
                      {getCompanyPhoneSegments(brand.phone).map((seg, i, arr) => (
                        <React.Fragment key={i}>
                          <span className="whitespace-nowrap">
                            {seg.label ? `${seg.label} ${seg.number}` : seg.number}
                          </span>
                          {i < arr.length - 1 && <span>/</span>}
                        </React.Fragment>
                      ))}
                    </span>
                  )}
                  {brand.email && (
                    <span className="whitespace-nowrap">
                      <span aria-hidden="true">| </span>Email: {brand.email}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      }

      case "doc_title": {
        const titleBg = isPrinterFriendly ? "#FFFFFF" : (elem.backgroundColor || colors.titleBg);
        const titleColor = isPrinterFriendly ? colors.titleBg : (elem.color || colors.titleText);
        const titleBorder = isPrinterFriendly
          ? `2px solid ${colors.titleBg}`
          : elem.borderWidth
          ? `${elem.borderWidth}px solid ${elem.borderColor || colors.border}`
          : undefined;
        const titlePt = resolvePt(elem.fontSize, 12);
        const isRightTitle = elem.textAlign === "right" || (titleBg === "transparent" && !titleBorder);

        if (isRightTitle) {
          return (
            <div
              className="w-full h-full flex items-center justify-end px-1 select-text overflow-hidden"
              style={{
                backgroundColor: titleBg === "transparent" ? "transparent" : titleBg,
                color: titleColor,
                border: titleBorder,
                borderRadius: `${elem.borderRadius || 4}px`,
                opacity: elem.opacity ?? 1,
                padding: elem.padding !== undefined ? `${elem.padding}mm` : undefined,
                ...elementAppearance(elem),
                fontSize: `${titlePt}pt`,
              }}
            >
              <span
                style={{
                  fontSize: `${titlePt}pt`,
                  fontWeight: elem.fontWeight === "extrabold" ? 800 : elem.fontWeight === "bold" ? 700 : 700,
                  fontStyle: elem.fontStyle || "normal",
                  fontFamily: elem.fontFamily || "inherit",
                  letterSpacing: elem.letterSpacing !== undefined ? `${elem.letterSpacing}px` : undefined,
                  textAlign: "right",
                }}
              >
                {renderBilingualRuns(elem.customText || "Statement of Account")}
              </span>
            </div>
          );
        }

        return (
          <div
            className="w-full h-full flex items-center justify-between px-3 select-text overflow-hidden"
            style={{
              backgroundColor: titleBg,
              color: titleColor,
              border: titleBorder,
              borderRadius: `${elem.borderRadius || 4}px`,
              opacity: elem.opacity ?? 1,
              padding: elem.padding !== undefined ? `${elem.padding}mm` : undefined,
              ...elementAppearance(elem),
              fontSize: `${titlePt}pt`,
            }}
          >
            <div className="flex items-center gap-3">
              <span
                className="font-extrabold uppercase tracking-wider"
                style={{
                  fontSize: `${titlePt}pt`,
                  fontStyle: elem.fontStyle || "normal",
                  fontFamily: elem.fontFamily || "inherit",
                  letterSpacing: elem.letterSpacing !== undefined ? `${elem.letterSpacing}px` : undefined,
                }}
              >
                {renderBilingualRuns(
                  elem.customText ||
                    (layout.numberingConfig?.customTitle && layout.numberingConfig?.customTitleAr
                      ? `${layout.numberingConfig.customTitle} — ${layout.numberingConfig.customTitleAr}`
                      : layout.numberingConfig?.customTitle ||
                        DOCUMENT_TYPE_OPTIONS.find((d) => d.id === layout.documentType)?.defaultTitle ||
                        (layout.documentType === "measurement_sheet"
                          ? "MEASUREMENT & TAKEOFF SHEET"
                          : "TAX INVOICE"))
                )}
              </span>
            </div>
            <div className="text-right font-mono font-bold" style={{ color: colors.accent, fontSize: `${Math.max(6, titlePt * 0.75)}pt` }}>
              REF: {data.document_number}
            </div>
          </div>
        );
      }

      case "customer_info": {
        const partyHeading =
          layout.documentType === "receipt_voucher"
            ? "Received From / Payer (المستلم منه):"
            : layout.documentType === "employee_payment_voucher"
            ? "Employee / Payee (المستفيد):"
            : layout.documentType === "salary_statement"
            ? "Employee Details (بيانات الموظف):"
            : layout.documentType === "measurement_sheet"
            ? "Project & Client Information (بيانات المشروع والعميل):"
            : "Customer / Client Details (بيانات العميل):";
        const partyRole =
          layout.documentType === "receipt_voucher"
            ? "Payer"
            : layout.documentType === "employee_payment_voucher"
            ? "Payee"
            : layout.documentType === "salary_statement"
            ? "Employee"
            : layout.documentType === "measurement_sheet"
            ? "Client"
            : "Buyer";
        const isQuotationCard = layout.documentType === "quotation";
        const configuredPaddingMm = elem.padding !== undefined ? elem.padding : isQuotationCard ? 3.5 : 2.5;
        const isUltraCompact = !isQuotationCard && elem.height <= 22;
        const isCompactPartyCard = !isQuotationCard && elem.height <= 28;
        const padMm = isQuotationCard ? undefined : isUltraCompact ? 1.8 : Math.min(configuredPaddingMm, 2.5);
        const cardPt = isQuotationCard
          ? 8.9
          : resolvePt(elem.fontSize, isUltraCompact ? 7.2 : 8.0);

        if (layout.documentType === "customer_statement") {
          return (
            <div
              className="w-full min-h-full flex flex-col justify-start select-text overflow-visible"
              style={{
                boxSizing: "border-box",
                backgroundColor: elem.backgroundColor || "#FFFFFF",
                border: `${elem.borderWidth || 1}px solid ${elem.borderColor || colors.border}`,
                borderRadius: `${elem.borderRadius !== undefined ? elem.borderRadius : 2}px`,
                color: colors.text,
                ...elementAppearance(elem),
                fontSize: `${cardPt}pt`,
              }}
            >
              <div
                className="w-full px-2.5 py-1 font-bold text-slate-900 border-b select-none flex justify-between items-center"
                style={{
                  backgroundColor: "#9CA3AF",
                  color: "#0F172A",
                  borderColor: elem.borderColor || colors.border,
                  fontSize: `${Math.max(6, cardPt * 0.95)}pt`,
                  lineHeight: 1.2,
                }}
              >
                <span>Bill To:</span>
              </div>
              <div className="p-2 space-y-0.5 leading-tight select-text overflow-visible">
                <div className="font-bold text-slate-900 break-words" style={{ fontSize: `${cardPt * 1.05}pt` }}>
                  {data.customer_name}
                </div>
                {data.customer_address && (
                  <div className="text-slate-700 break-words" style={{ fontSize: `${cardPt * 0.95}pt` }}>
                    {data.customer_address}
                  </div>
                )}
                {data.customer_trn && (
                  <div className="text-slate-600" style={{ fontSize: `${cardPt * 0.9}pt` }}>
                    TRN: <span className="font-mono font-semibold">{data.customer_trn}</span>
                  </div>
                )}
                {data.contact_number && (
                  <div className="text-slate-600" style={{ fontSize: `${cardPt * 0.9}pt` }}>
                    Tel: {data.contact_number}
                  </div>
                )}
              </div>
            </div>
          );
        }

        return (
          <div
            className="w-full min-h-full flex flex-col justify-start select-text overflow-visible"
            style={{
              boxSizing: "border-box",
              backgroundColor: elem.backgroundColor || "#F8FAFC",
              border: `${elem.borderWidth || 1}px solid ${elem.borderColor || colors.border}`,
              borderRadius: `${elem.borderRadius || 4}px`,
              padding: isQuotationCard ? "3.5mm 4mm" : `${padMm}mm`,
              color: colors.text,
              ...elementAppearance(elem),
              fontSize: `${cardPt}pt`,
            }}
          >
            <div
              className="flex shrink-0 justify-between items-center border-b font-bold uppercase"
              style={{
                borderColor: colors.border,
                fontSize: `${isQuotationCard ? 8.2 : Math.max(6, cardPt * 0.95)}pt`,
                paddingBottom: isQuotationCard ? "5px" : isUltraCompact ? "1.5px" : isCompactPartyCard ? "2px" : "4px",
                lineHeight: 1.2,
              }}
            >
              <span dir="ltr" style={{ color: colors.primary, unicodeBidi: "isolate" }}>{renderBilingualRuns(partyHeading)}</span>
              <span className="inline-flex items-center leading-none" style={{ color: colors.muted }}>{partyRole}</span>
            </div>
            {elem.customText ? (
              <div
                className="whitespace-pre-line select-text overflow-visible"
                style={{
                  marginTop: isQuotationCard ? "5px" : isUltraCompact ? "2px" : isCompactPartyCard ? "3px" : "6px",
                  fontSize: `${cardPt}pt`,
                  lineHeight: isQuotationCard ? 1.3 : isUltraCompact ? 1.1 : isCompactPartyCard ? 1.15 : 1.25,
                }}
              >
                {renderBilingualRuns(replaceTokens(elem.customText))}
              </div>
            ) : (
              <div
                className="select-text overflow-visible"
                style={{
                  marginTop: isQuotationCard ? "5px" : isUltraCompact ? "2px" : isCompactPartyCard ? "3px" : "5px",
                  fontSize: `${cardPt}pt`,
                  lineHeight: isQuotationCard ? 1.28 : isUltraCompact ? 1.1 : isCompactPartyCard ? 1.14 : 1.2,
                }}
              >
                {layout.documentType === "measurement_sheet" ? (
                  <>
                    <div className="font-bold text-slate-900 break-words leading-tight" style={{ overflowWrap: "anywhere", fontSize: `${cardPt}pt` }}>
                      {data.title || "Fabrication & Takeoff Sheet"}
                    </div>
                    {data.project_name && (
                      <div className="mt-0.5" style={{ fontSize: `${Math.max(6, cardPt * 0.9)}pt` }}>
                        <span style={{ color: colors.muted }}>Project: </span>
                        <span className="font-semibold text-slate-900">{data.project_name} {data.project_number ? `(${data.project_number})` : ""}</span>
                      </div>
                    )}
                    {data.customer_name && (
                      <div className="mt-0.5" style={{ fontSize: `${Math.max(6, cardPt * 0.9)}pt` }}>
                        <span style={{ color: colors.muted }}>Client: </span>
                        <span className="font-bold text-slate-900">{data.customer_name}</span>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="font-bold text-slate-900 break-words leading-tight" style={{ overflowWrap: "anywhere", fontSize: `${isQuotationCard ? 9.4 : cardPt}pt` }} dir="auto">{renderBilingualRuns(data.customer_name)}</div>
                    {data.customer_trn && (
                      <div style={{ fontSize: `${Math.max(6, cardPt * 0.92)}pt` }}>
                        <span style={{ color: colors.muted }}>TRN: </span>
                        <span className="font-mono font-bold text-slate-900">{data.customer_trn}</span>
                      </div>
                    )}
                    {data.customer_address && (
                      <div className="break-words leading-tight" style={{ color: colors.muted, fontSize: `${Math.max(6, cardPt * 0.92)}pt`, overflowWrap: "anywhere" }} dir="auto">
                        {renderBilingualRuns(data.customer_address)}
                      </div>
                    )}
                    {data.contact_person && (
                      <div className="break-words" style={{ color: colors.muted, fontSize: `${Math.max(6, cardPt * 0.92)}pt`, overflowWrap: "anywhere" }} dir="auto">
                        Attn: {renderBilingualRuns(data.contact_person)}
                      </div>
                    )}
                    {data.contact_number && (
                      <div className="break-words" style={{ color: colors.muted, fontSize: `${Math.max(6, cardPt * 0.92)}pt`, overflowWrap: "anywhere" }}>Tel/Mob: {data.contact_number}</div>
                    )}
                    {data.contact_email && (
                      <div className="break-words leading-tight" style={{ color: colors.muted, fontSize: `${Math.max(6, cardPt * 0.92)}pt`, overflowWrap: "anywhere" }}>Email: {data.contact_email}</div>
                    )}
                    {data.project_name && (layout.documentType as string) !== "measurement_sheet" && (
                      <div className="break-words leading-tight" style={{ color: colors.muted, fontSize: `${Math.max(6, cardPt * 0.92)}pt`, overflowWrap: "anywhere" }} dir="auto">
                        Project: <span className="font-semibold text-slate-900">{renderBilingualRuns(data.project_name)}</span>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        );
      }

      case "supplier_info": {
        const padMm = elem.padding !== undefined ? elem.padding : 3.2;
        const suppPt = resolvePt(elem.fontSize, 8.5);
        return (
          <div
            className="w-full min-h-full flex flex-col justify-start select-text overflow-visible"
            style={{
              backgroundColor: elem.backgroundColor || "#F8FAFC",
              border: `${elem.borderWidth || 1}px solid ${elem.borderColor || colors.border}`,
              borderRadius: `${elem.borderRadius || 4}px`,
              padding: `${padMm}mm`,
              color: colors.text,
              ...elementAppearance(elem),
              fontSize: `${suppPt}pt`,
            }}
          >
            <div className="flex justify-between items-center border-b pb-1 font-bold uppercase" style={{ borderColor: colors.border, fontSize: `${Math.max(6, suppPt * 0.95)}pt` }}>
              <span style={{ color: colors.primary }}>{renderBilingualRuns("Supplier / Vendor Details (بيانات المورد):")}</span>
              <span style={{ color: colors.muted }}>Vendor</span>
            </div>
            {elem.customText ? (
              <div className="space-y-0.5 mt-1.5 whitespace-pre-line leading-tight select-text" style={{ fontSize: `${suppPt}pt` }}>
                {replaceTokens(elem.customText)}
              </div>
            ) : (
              <div className="space-y-0.5 mt-1.5 leading-tight select-text" style={{ fontSize: `${suppPt}pt` }}>
                <div className="font-bold text-slate-900 break-words leading-tight">{data.supplier_name || data.customer_name || "Supplier Name"}</div>
                {data.customer_trn && (
                  <div style={{ fontSize: `${Math.max(6, suppPt * 0.92)}pt` }}>
                    <span style={{ color: colors.muted }}>TRN: </span>
                    <span className="font-mono font-bold text-slate-900">{data.customer_trn}</span>
                  </div>
                )}
                {data.contact_person && (
                  <div className="break-words" style={{ color: colors.muted, fontSize: `${Math.max(6, suppPt * 0.92)}pt`, overflowWrap: "anywhere" }}>
                    Attn: {data.contact_person} {data.contact_number ? `(${data.contact_number})` : ""}
                  </div>
                )}
                {data.customer_address && (
                  <div className="break-words" style={{ color: colors.muted, overflowWrap: "anywhere", fontSize: `${Math.max(6, suppPt * 0.92)}pt` }}>
                    {data.customer_address}
                  </div>
                )}
                {data.contact_email && (
                  <div className="break-words leading-tight" style={{ color: colors.muted, fontSize: `${Math.max(6, suppPt * 0.92)}pt`, overflowWrap: "anywhere" }}>
                    Email: {data.contact_email}
                  </div>
                )}
                {data.project_name && (
                  <div className="break-words leading-tight" style={{ color: colors.muted, fontSize: `${Math.max(6, suppPt * 0.92)}pt`, overflowWrap: "anywhere" }}>
                    Project: <span className="font-semibold text-slate-900">{data.project_name}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      }

      case "project_info": {
        const padMm = elem.padding !== undefined ? elem.padding : 3.2;
        const prjPt = resolvePt(elem.fontSize, 8.5);
        return (
          <div
            className="w-full h-full flex flex-col justify-start select-text overflow-hidden"
            style={{
              backgroundColor: elem.backgroundColor || "#F8FAFC",
              border: `${elem.borderWidth || 1}px solid ${elem.borderColor || colors.border}`,
              borderRadius: `${elem.borderRadius || 4}px`,
              padding: `${padMm}mm`,
              color: colors.text,
              ...elementAppearance(elem),
              fontSize: `${prjPt}pt`,
            }}
          >
            <div className="flex justify-between items-center border-b pb-1 font-bold uppercase" style={{ borderColor: colors.border, fontSize: `${Math.max(6, prjPt * 0.95)}pt` }}>
              <span style={{ color: colors.primary }}>{renderBilingualRuns("Project Details (بيانات المشروع):")}</span>
              <span className="font-mono font-bold" style={{ color: colors.accent }}>{data.project_number || "PRJ"}</span>
            </div>
            {elem.customText ? (
              <div className="space-y-0.5 mt-1.5 whitespace-pre-line leading-tight select-text" style={{ fontSize: `${prjPt}pt` }}>
                {replaceTokens(elem.customText)}
              </div>
            ) : (
              <div className="space-y-0.5 mt-1.5 leading-tight select-text" style={{ fontSize: `${prjPt}pt` }}>
                <div className="font-bold text-slate-900 break-words leading-tight">{data.project_name || "Project Name"}</div>
                {data.location && (
                  <div style={{ color: colors.muted, fontSize: `${Math.max(6, prjPt * 0.92)}pt` }}>
                    Location: <span className="font-semibold text-slate-800">{data.location}</span>
                  </div>
                )}
                {data.scope_of_work && (
                  <div className="break-words" style={{ color: colors.muted, overflowWrap: "anywhere", fontSize: `${Math.max(6, prjPt * 0.92)}pt` }}>
                    Scope: {data.scope_of_work}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      }

      case "doc_meta": {
        const showSupplyDate = ["tax_invoice", "delivery_note", "purchase_order", "supplier_bill"].includes(layout.documentType);
        const showDueDate = ["tax_invoice", "quotation", "proforma_invoice", "supplier_bill"].includes(layout.documentType);
        const showTerms = ["tax_invoice", "quotation", "proforma_invoice", "purchase_order", "supplier_bill"].includes(layout.documentType);
        const isQuotationMeta = layout.documentType === "quotation";
        const configuredPaddingMm = elem.padding !== undefined ? elem.padding : isQuotationMeta ? 3.5 : 2.5;
        const isUltraCompact = !isQuotationMeta && elem.height <= 22;
        const padMm = isQuotationMeta ? undefined : isUltraCompact ? 1.8 : Math.min(configuredPaddingMm, 2.5);
        const metaPt = isQuotationMeta
          ? 8.9
          : resolvePt(elem.fontSize, isUltraCompact ? 7.2 : 8.0);

        if (layout.documentType === "customer_statement" && !elem.customText) {
          return (
            <div
              className="w-full h-full flex flex-col justify-center select-text overflow-hidden"
              style={{
                backgroundColor: elem.backgroundColor || "#FFFFFF",
                border: `${elem.borderWidth || 1}px solid ${elem.borderColor || colors.border}`,
                borderRadius: `${elem.borderRadius !== undefined ? elem.borderRadius : 2}px`,
                fontSize: `${metaPt}pt`,
                ...elementAppearance(elem),
              }}
            >
              <table className="w-full h-full text-left border-collapse" style={{ tableLayout: "fixed" }}>
                <tbody>
                  <tr className="border-b" style={{ borderColor: elem.borderColor || colors.border }}>
                    <td className="px-2.5 py-0.5 font-medium text-slate-700 w-28" style={{ borderRight: `1px solid ${elem.borderColor || colors.border}` }}>Date:</td>
                    <td className="px-2.5 py-0.5 font-semibold text-slate-900">{fmtDate(data.document_date)}</td>
                  </tr>
                  <tr className="border-b" style={{ borderColor: elem.borderColor || colors.border }}>
                    <td className="px-2.5 py-0.5 font-medium text-slate-700" style={{ borderRight: `1px solid ${elem.borderColor || colors.border}` }}>Statement #</td>
                    <td className="px-2.5 py-0.5 font-mono font-bold text-slate-900">{data.document_number}</td>
                  </tr>
                  <tr className="border-b" style={{ borderColor: elem.borderColor || colors.border }}>
                    <td className="px-2.5 py-0.5 font-medium text-slate-700" style={{ borderRight: `1px solid ${elem.borderColor || colors.border}` }}>Customer ID:</td>
                    <td className="px-2.5 py-0.5 font-mono text-slate-900">
                      {(() => {
                        const rawCode = (data.customer_code || "").trim();
                        const rawId = (data.customer_id || "").trim();
                        if (rawCode && !/^(QUO|QTN|QT|INV|TAX|PI|PRO|DN|DLV|PO|RV|RCV)[-_/]/i.test(rawCode)) {
                          return rawCode;
                        }
                        if (rawId && !/^(QUO|QTN|QT|INV|TAX|PI|PRO|DN|DLV|PO|RV|RCV)[-_/]/i.test(rawId)) {
                          return rawId.length > 8 ? rawId.slice(0, 8).toUpperCase() : rawId;
                        }
                        return "—";
                      })()}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-2.5 py-0.5 font-medium text-slate-700" style={{ borderRight: `1px solid ${elem.borderColor || colors.border}` }}>Page</td>
                    <td className="px-2.5 py-0.5 font-semibold text-slate-900">{pageNumber} of {resolvedTotalPages}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          );
        }

        const hasDedicatedTermsBlock = layout.elements.some((el) => el.visible && el.type === "payment_terms");
        return (
          <div
            className="w-full min-h-full flex flex-col justify-start select-text overflow-visible"
            style={{
              boxSizing: "border-box",
              backgroundColor: elem.backgroundColor || "#F8FAFC",
              border: `${elem.borderWidth || 1}px solid ${elem.borderColor || colors.border}`,
              borderRadius: `${elem.borderRadius || 4}px`,
              padding: isQuotationMeta ? "3.5mm 4mm" : `${padMm}mm`,
              color: colors.text,
              ...elementAppearance(elem),
              fontSize: `${metaPt}pt`,
            }}
          >
            {elem.customText ? (
              <div className="w-full h-full min-h-0 overflow-auto whitespace-pre-line leading-relaxed select-text" style={{ fontSize: `${metaPt}pt` }}>
                {renderBilingualRuns(replaceTokens(elem.customText))}
              </div>
            ) : (
              <>
                <div
                  className="flex justify-between items-center gap-1.5 border-b font-bold uppercase"
                  style={{
                    borderColor: colors.border,
                    fontSize: `${isQuotationMeta ? 8.2 : Math.max(6, metaPt * 0.92)}pt`,
                    paddingBottom: isQuotationMeta ? "5px" : isUltraCompact ? "1px" : "4px",
                    lineHeight: 1.2,
                  }}
                >
                  <span
                    dir="ltr"
                    className="min-w-0 whitespace-nowrap"
                    style={{ color: colors.primary, unicodeBidi: "isolate" }}
                  >
                    {renderBilingualRuns("Document Reference (البيانات):")}
                  </span>
                  <span
                    className="font-bold shrink-0 whitespace-nowrap inline-flex items-center leading-none"
                    style={{
                      color: colors.accent,
                      fontFamily: isQuotationMeta ? "'Inter', 'Noto Sans Arabic', Arial, sans-serif" : undefined,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {data.document_number}
                  </span>
                </div>
                <div
                  className={`grid grid-cols-2 ${isQuotationMeta ? "gap-x-2 gap-y-1 mt-1.5" : isUltraCompact ? "gap-x-1.5 gap-y-0.5 mt-1" : "gap-x-2 gap-y-1 mt-1.5"} leading-tight select-text`}
                  style={{ fontSize: `${metaPt}pt`, lineHeight: isQuotationMeta ? 1.28 : undefined }}
                >
                  <div>
                    <span style={{ color: colors.muted }}>Date: </span>
                    <span className="font-semibold text-slate-900">{fmtDate(data.document_date)}</span>
                  </div>
                  {showSupplyDate && (
                    <div>
                      <span style={{ color: colors.muted }}>{layout.documentType === "delivery_note" ? "Delivery" : "Supply"}: </span>
                      <span className="font-semibold text-slate-900">{fmtDate(data.supply_date || data.document_date)}</span>
                    </div>
                  )}
                  {showDueDate && data.due_date && (
                    <div>
                      <span style={{ color: colors.muted }}>
                        {layout.documentType === "quotation" || layout.documentType === "proforma_invoice" ? "Valid Until: " : "Due: "}
                      </span>
                      <span className="font-semibold text-slate-900">{fmtDate(data.due_date)}</span>
                    </div>
                  )}
                  {Boolean(data.supply_time && data.supply_time.trim()) && (
                    <div className="col-span-2 break-words" style={{ overflowWrap: "anywhere" }} dir="auto">
                      <span style={{ color: colors.muted }}>Supply / Operation Time: </span>
                      <span className="font-semibold text-slate-900">{renderBilingualRuns(data.supply_time!.trim())}</span>
                    </div>
                  )}
                  {showTerms && !hasDedicatedTermsBlock && data.payment_terms && (() => {
                    const shouldSpanTerms = !showDueDate || !data.due_date || data.payment_terms.length > 20 || data.payment_terms.includes("\n");
                    return (
                      <div
                        className={`${shouldSpanTerms ? "col-span-2" : ""} break-words`}
                        style={{ overflowWrap: "anywhere" }}
                        dir="auto"
                      >
                        <span style={{ color: colors.muted }}>Terms: </span>
                        <span className="font-semibold text-slate-900 whitespace-pre-line">{renderBilingualRuns(data.payment_terms)}</span>
                      </div>
                    );
                  })()}
                  {data.project_name && (
                    <div className="col-span-2 pt-1 border-t border-slate-200/80 break-words" style={{ overflowWrap: "anywhere" }} dir="auto">
                      <span style={{ color: colors.muted }}>Project: </span>
                      <span className="font-semibold text-slate-900">{renderBilingualRuns(data.project_name)}</span>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        );
      }

      case "line_items": {
        const tSettings = elem.tableSettings || {
          headerBg: colors.tableHeader,
          headerTextColor: "#FFFFFF",
          fontSize: 8.5,
          headerFontSize: 8.5,
          rowHeight: 8,
          borderThickness: 1,
          borderColor: colors.border,
          bodyTextColor: colors.text,
          columns: [
            { key: "index", label: "#", visible: true, widthPct: 5, align: "center" },
            { key: "description", label: "Item Description", visible: true, widthPct: 40, align: "left" },
            { key: "quantity", label: "Qty", visible: true, widthPct: 8, align: "center" },
            { key: "unit", label: "Unit", visible: true, widthPct: 8, align: "center" },
            { key: "unit_price", label: "Rate (AED)", visible: true, widthPct: 12, align: "right" },
            { key: "vat_amount", label: "VAT (5%)", visible: true, widthPct: 11, align: "right" },
            { key: "line_total", label: "Total (AED)", visible: true, widthPct: 16, align: "right" },
          ] as TableColumnConfig[],
        };

        const isQuotationTable = layout.documentType === "quotation";
        const rawActiveCols = tSettings.columns.filter(
          (c) => c.visible && !(layout.documentType === "customer_statement" && c.key === "type")
        );
        const totalColPct = rawActiveCols.reduce((s, c) => s + (c.widthPct || 10), 0);
        const quoteRebalancedWidths: Record<string, number> = {
          index: 4,
          description: 46,
          quantity: 8,
          unit: 7,
          unit_price: 11,
          vat_amount: 10,
          line_total: 14,
        };
        const isStandardQuoteColSet =
          isQuotationTable &&
          rawActiveCols.length === 7 &&
          rawActiveCols.every((c) => c.key in quoteRebalancedWidths);
        const activeCols =
          isStandardQuoteColSet
            ? rawActiveCols.map((c) => ({ ...c, widthPct: quoteRebalancedWidths[c.key] }))
            : layout.documentType === "customer_statement" && totalColPct > 0 && Math.abs(totalColPct - 100) > 0.1
            ? rawActiveCols.map((c) => ({
                ...c,
                label: c.key === "reference" && c.label === "Ref #" ? "Reference #" : c.label,
                widthPct:
                  c.key === "description"
                    ? Math.round(((c.widthPct + (100 - totalColPct)) * 10)) / 10
                    : c.widthPct,
              }))
            : rawActiveCols;
        const dynamicCellPadding = effectiveGeometry.fitProfile?.cellPadding;
        const isCompact = (tSettings.rowHeight || 8.5) < 7.5;
        const cellPadding = dynamicCellPadding ? "" : isCompact ? "py-0.5 px-1" : "py-1 px-1.5";
        const parsePadPair = (raw?: string): { top: string; right: string; bottom: string; left: string } | null => {
          if (!raw) return null;
          const parts = raw.trim().split(/\s+/);
          if (parts.length === 1) return { top: parts[0], right: parts[0], bottom: parts[0], left: parts[0] };
          if (parts.length === 2) return { top: parts[0], right: parts[1], bottom: parts[0], left: parts[1] };
          if (parts.length === 3) return { top: parts[0], right: parts[1], bottom: parts[2], left: parts[1] };
          return { top: parts[0], right: parts[1], bottom: parts[2], left: parts[3] };
        };
        const useQuotationCompactPad =
          layout.documentType === "quotation" &&
          Boolean(effectiveGeometry.fitProfile?.smartFitApplied) &&
          Boolean(dynamicCellPadding);
        const basePad =
          useQuotationCompactPad
            ? parsePadPair(dynamicCellPadding)
            : tSettings.cellPadding !== undefined
            ? {
                top: `${tSettings.cellPadding}mm`,
                right: `${tSettings.cellPadding}mm`,
                bottom: `${tSettings.cellPadding}mm`,
                left: `${tSettings.cellPadding}mm`,
              }
            : parsePadPair(dynamicCellPadding);
        const getCellPaddingStyle = (isFirstCol: boolean, isLastCol: boolean, isStatement: boolean): CSSProperties => {
          if (isStatement) {
            return {
              paddingTop: "2mm",
              paddingRight: "1.5mm",
              paddingBottom: "2mm",
              paddingLeft: "1.5mm",
            };
          }
          const style: CSSProperties = basePad
            ? {
                paddingTop: basePad.top,
                paddingRight: basePad.right,
                paddingBottom: basePad.bottom,
                paddingLeft: basePad.left,
              }
            : {};
          if (isFirstCol) style.paddingLeft = "2mm";
          if (isLastCol) {
            style.paddingRight = "2.5mm";
            style.paddingLeft = style.paddingLeft || "1.5mm";
          }
          return style;
        };

        const headerHeightMm = Math.max(4.0, tSettings.headerHeight || tSettings.rowHeight || 8.5);
        const rowHeightMm = Math.max(4.0, tSettings.rowHeight || 8.5);
        const tableBaseFontSizePt = resolvePt(tSettings.fontSize, 8.5);
        const tableHeaderFontSizePt = resolvePt(tSettings.headerFontSize, 8.5);

        const tableBorderColor = isHighContrast ? "#94A3B8" : (tSettings.borderColor || colors.border);

        return (
          <div
            className="w-full rounded select-text overflow-visible"
            style={{
              border: `${tSettings.borderThickness}px solid ${tableBorderColor}`,
              fontSize: `${tableBaseFontSizePt}pt`,
              boxSizing: "border-box",
            }}
          >
            <table className="w-full text-left border-collapse" style={{ width: "100%", tableLayout: "fixed" }}>
              <thead>
                <tr
                  style={{
                    backgroundColor: layout.documentType === "customer_statement" ? "#9CA3AF" : (isPrinterFriendly ? "#FFFFFF" : (tSettings.headerBg || colors.tableHeader)),
                    color: layout.documentType === "customer_statement" ? "#0F172A" : (isPrinterFriendly ? colors.titleBg : (tSettings.headerTextColor || colors.tableHeaderTextColor)),
                    height: `${headerHeightMm}mm`,
                    borderTop: isPrinterFriendly && layout.documentType !== "customer_statement" ? `2px solid ${colors.primary}` : undefined,
                    borderBottom: layout.documentType === "customer_statement" ? "1px solid #94A3B8" : (isPrinterFriendly ? `2px solid ${colors.primary}` : `${tSettings.borderThickness}px solid ${tableBorderColor}`),
                  }}
                >
                  {activeCols.map((col, cIdx) => {
                    const colHeaderPt = col.fontSize !== undefined ? col.fontSize : tableHeaderFontSizePt;
                    const labelContent = col.labelAr
                      ? `${col.label}<br/><span lang="ar" dir="rtl" class="font-arabic text-[9px] text-slate-300" style="font-family:'Noto Sans Arabic','Segoe UI Arabic','Amiri',Arial,sans-serif;letter-spacing:0;unicode-bidi:isolate;">${col.labelAr}</span>`
                      : null;
                    const isTargetAmountCol = ["unit_price", "vat_amount", "line_total", "rate", "discount", "debit", "credit", "balance"].includes(col.key);
                    const isCenteredQuoteHeader =
                      isQuotationTable && col.key !== "description";
                    const effectiveAlign = isCenteredQuoteHeader
                      ? "center"
                      : col.align
                      ? col.align
                      : isTargetAmountCol
                      ? "right"
                      : "left";
                    const isStatement = layout.documentType === "customer_statement";
                    const isFirstCol = cIdx === 0;
                    const isLastCol = cIdx === activeCols.length - 1;
                    return (
                      <th
                        key={col.key}
                        className={`${cellPadding} font-semibold ${isStatement ? "whitespace-normal break-words" : "whitespace-nowrap"}`}
                        style={{
                          boxSizing: "border-box",
                          ...(isQuotationTable
                            ? {
                                paddingTop: "8px",
                                paddingBottom: "8px",
                                paddingLeft: col.key === "description" ? "8px" : "4px",
                                paddingRight: col.key === "description" ? "8px" : "4px",
                                verticalAlign: "middle",
                              }
                            : getCellPaddingStyle(isFirstCol, isLastCol, isStatement)),
                          width: `${col.widthPct}%`,
                          fontSize: `${isQuotationTable ? 8.5 : colHeaderPt}pt`,
                          fontWeight: isQuotationTable ? 600 : 700,
                          textAlign: effectiveAlign,
                          wordBreak: isStatement ? "break-word" : undefined,
                          overflowWrap: isStatement ? "break-word" : undefined,
                          whiteSpace: isStatement ? "normal" : "nowrap",
                          borderRight: isLastCol
                            ? undefined
                            : isPrinterFriendly && layout.documentType !== "customer_statement"
                            ? `1px solid ${colors.border}`
                            : `${tSettings.borderThickness}px solid rgba(148, 163, 184, 0.5)`,
                          lineHeight: 1.15,
                        }}
                      >
                        {labelContent ? (
                          <span dangerouslySetInnerHTML={{ __html: labelContent }} />
                        ) : (
                          <span dir="ltr" style={{ unicodeBidi: "isolate" }}>
                            {renderBilingualRuns(col.label)}
                          </span>
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody
                style={{
                  color: tSettings.bodyTextColor || colors.text,
                }}
              >
                {pageItems.length === 0 ? (
                  <tr style={{ height: `${rowHeightMm}mm` }}>
                    <td
                      colSpan={activeCols.length}
                      className="text-center text-slate-400 italic text-[10px] py-2"
                      style={{
                        borderBottom: `${tSettings.borderThickness}px solid ${tableBorderColor}`,
                      }}
                    >
                      No items specified.
                    </td>
                  </tr>
                ) : (
                  pageItems.map((item, idx) => (
                    <tr
                      key={firstItemIndex + idx}
                      className="hover:bg-slate-50/50"
                      style={{
                        height: layout.documentType === "customer_statement" ? `${rowHeightMm}mm` : undefined,
                        minHeight: `${rowHeightMm}mm`,
                        backgroundColor: idx % 2 === 0 ? colors.tableRowBg : colors.tableRowAlt,
                        borderBottom: `${tSettings.borderThickness}px solid ${tableBorderColor}`,
                      }}
                    >
                      {activeCols.map((col, cIdx) => {
                        let val: React.ReactNode = "";
                        if (col.key === "index") val = firstItemIndex + idx + 1;
                        else if (col.key === "description")
                          val = item.description
                            ? renderLineItemDescription(item.description, { enhanceHierarchy: isQuotationTable })
                            : "\u00A0";
                        else if (col.key === "quantity") val = item.quantity;
                        else if (col.key === "unit") val = item.unit || "Nos";
                        else if (col.key === "unit_price") val = formatMoneyNumber(item.unit_price);
                        else if (col.key === "discount") val = formatMoneyNumber(item.discount || 0);
                        else if (col.key === "vat_amount") val = formatMoneyNumber(item.vat_amount);
                        else if (col.key === "line_total" && layout.documentType !== "customer_statement") val = formatMoneyNumber(item.line_total);
                        else if (col.key === "date") val = item.date ? (/^\d{4}-\d{2}-\d{2}/.test(item.date) ? fmtDate(item.date) : item.date) : (layout.documentType === "customer_statement" && !item.reference && !item.description && !item.debit && !item.credit ? "\u00A0" : "—");
                        else if (col.key === "type") val = item.type || "";
                        else if (col.key === "reference") val = item.reference || "\u00A0";
                        else if (col.key === "debit") val = item.debit ? formatMoneyNumber(item.debit) : "—";
                        else if (col.key === "credit") val = item.credit ? formatMoneyNumber(item.credit) : "—";
                        else if (col.key === "balance" || (layout.documentType === "customer_statement" && col.key === "line_total")) {
                          const b = item.balance !== undefined ? item.balance : item.line_total;
                          val = formatMoneyNumber(b, true);
                        }
                        else if (col.key === "area_name") val = item.area_name || `Area ${firstItemIndex + idx + 1}`;
                        else if (col.key === "dimensions") val = item.dimensions || "—";
                        else if (col.key === "calc_type") val = item.calc_type_formula || item.calc_type || "—";
                        else if (col.key === "result") val = item.result_display || (item.calculated_total ? `${item.calculated_total} ${item.result_unit || "m"}` : `${Number(item.quantity).toFixed(3)} ${item.unit || "m"}`);
                        else if (col.key === "rate") val = item.unit_price != null ? formatMoneyNumber(item.unit_price) : "—";

                        const isMonetary = ["unit_price", "discount", "vat_amount", "line_total", "debit", "credit", "balance", "rate", "result"].includes(col.key);

                        let colBodyPt = col.fontSize;
                        if (colBodyPt === undefined) {
                          if (col.key === "description" && tSettings.descriptionFontSize !== undefined) {
                            colBodyPt = tSettings.descriptionFontSize;
                          } else if (col.key === "quantity" && tSettings.qtyFontSize !== undefined) {
                            colBodyPt = tSettings.qtyFontSize;
                          } else if (col.key === "unit" && tSettings.unitFontSize !== undefined) {
                            colBodyPt = tSettings.unitFontSize;
                          } else if (col.key === "unit_price" && tSettings.rateFontSize !== undefined) {
                            colBodyPt = tSettings.rateFontSize;
                          } else if (col.key === "line_total" && tSettings.amountFontSize !== undefined) {
                            colBodyPt = tSettings.amountFontSize;
                          } else {
                            colBodyPt = tableBaseFontSizePt;
                          }
                        }
                        if (useQuotationCompactPad && col.key === "description") {
                          colBodyPt = Math.min(colBodyPt, 8);
                        }

                        const isTargetAmountCol = ["unit_price", "vat_amount", "line_total", "rate", "discount", "debit", "credit", "balance"].includes(col.key);
                        const isDescriptionCol = col.key === "description";
                        const effectiveAlign = isQuotationTable
                          ? isDescriptionCol
                            ? "left"
                            : "center"
                          : col.align
                          ? col.align
                          : isTargetAmountCol
                          ? "right"
                          : "left";

                        const isNoWrap = isMonetary || col.key === "date";
                        const isFirstCol = cIdx === 0;
                        const isLastCol = cIdx === activeCols.length - 1;
                        const isStatement = layout.documentType === "customer_statement";
                        const effectiveQuoteBodyPt = isQuotationTable
                          ? isDescriptionCol
                            ? 8.5
                            : col.key === "line_total"
                            ? 9.2
                            : 8.8
                          : colBodyPt;

                        return (
                          <td
                            key={col.key}
                            data-col-key={col.key}
                            className={`${cellPadding} ${isMonetary ? "overflow-visible" : "overflow-hidden"} ${isNoWrap ? "whitespace-nowrap" : "break-words"} ${isDescriptionCol ? "whitespace-pre-wrap" : (col.key === "dimensions" || col.key === "calc_type" ? "whitespace-pre-line" : "")} ${isMonetary && !isQuotationTable ? "font-mono" : ""}`}
                            style={{
                              boxSizing: "border-box",
                              ...(isQuotationTable
                                ? {
                                    paddingTop: "8px",
                                    paddingBottom: "8px",
                                    paddingLeft: isDescriptionCol ? "8px" : "4px",
                                    paddingRight: isDescriptionCol ? "8px" : "4px",
                                  }
                                : getCellPaddingStyle(isFirstCol, isLastCol, isStatement)),
                              ...(isDescriptionCol ? { whiteSpace: "pre-wrap" } : {}),
                              fontSize: `${effectiveQuoteBodyPt}pt`,
                              textAlign: effectiveAlign,
                              color: isQuotationTable
                                ? col.key === "line_total"
                                  ? "#0F172A"
                                  : "#1E293B"
                                : undefined,
                              fontFamily: isQuotationTable
                                ? "'Inter', 'Noto Sans Arabic', Arial, sans-serif"
                                : isMonetary
                                ? (isStatement ? "'Inter', system-ui, -apple-system, sans-serif" : "monospace")
                                : "inherit",
                              fontVariantNumeric: isMonetary ? "tabular-nums" : undefined,
                              fontWeight: col.key === "line_total" || col.key === "balance" ? 700 : 400,
                              lineHeight: isQuotationTable ? (isDescriptionCol ? 1.3 : 1.2) : (isDescriptionCol ? 1.18 : 1.15),
                              verticalAlign: isQuotationTable ? "middle" : (isDescriptionCol ? "top" : undefined),
                              borderRight: isLastCol
                                ? undefined
                                : `1px solid ${tableBorderColor}`,
                              borderBottom: `${tSettings.borderThickness}px solid ${tableBorderColor}`,
                            }}
                          >
                            {val}
                          </td>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        );
      }

      case "amount_in_words": {
        if ((layout.documentType === "delivery_note" || layout.documentType === "project_handover") && data.total_amount === 0) {
          const wordsPt = resolvePt(elem.fontSize, 8.5);
          return (
            <div
              className="w-full h-full p-2.5 flex flex-col justify-center select-text"
              style={{
                backgroundColor: elem.backgroundColor || "#F8FAFC",
                border: `${elem.borderWidth || 1}px solid ${elem.borderColor || colors.border}`,
                borderRadius: `${elem.borderRadius || 4}px`,
                fontSize: `${wordsPt}pt`,
                ...elementAppearance(elem),
              }}
            >
              <div className="font-semibold text-slate-800" style={{ fontSize: `${Math.max(6, wordsPt * 0.95)}pt` }}>
                {layout.documentType === "delivery_note" ? "Delivery Verification:" : "Handover Verification:"}
              </div>
              <div className="italic text-slate-600 mt-0.5" style={{ fontSize: `${Math.max(6, wordsPt * 0.9)}pt` }}>
                Official document issued for physical inspection, handover, and site delivery verification.
              </div>
            </div>
          );
        }

        if (layout.documentType === "customer_statement") {
          const wordsPt = resolvePt(elem.fontSize, 9);
          return (
            <div
              className="w-full h-full px-3 py-1 flex items-center justify-between select-text overflow-hidden font-bold"
              style={{
                backgroundColor: elem.backgroundColor || "#9CA3AF",
                border: `${elem.borderWidth || 1}px solid ${elem.borderColor || colors.border}`,
                borderRadius: `${elem.borderRadius !== undefined ? elem.borderRadius : 2}px`,
                fontSize: `${wordsPt}pt`,
                color: elem.color || "#0F172A",
                ...elementAppearance(elem),
              }}
            >
              <span className="uppercase tracking-wide font-extrabold text-slate-900">
                {elem.customText || "Account Current Balance"}
              </span>
              <span className="font-mono font-extrabold text-slate-900" style={{ fontSize: `${wordsPt * 1.15}pt` }}>
                {fmtAED(data.total_amount)}
              </span>
            </div>
          );
        }

        const isDenseWords = elem.height <= 22;
        const wordsPadding = isDenseWords ? "p-1.5" : "p-2";
        const baseWordsPt = resolvePt(elem.fontSize, isDenseWords ? 7.2 : 7.6);
        const headerPt = Math.max(6.5, Math.min(baseWordsPt, 7.6));
        const textPt = Math.max(6.4, Math.min(baseWordsPt, 7.5));
        const arabicPt = Math.max(7.0, Math.min(baseWordsPt * 1.04, 8.1));

        const hasCustomTemplateTokens = Boolean(elem.customText && elem.customText.includes("{{"));
        const isStaleHardcodedAmountWords = Boolean(
          elem.customText &&
          !hasCustomTemplateTokens &&
          (/twelve\s+thousand\s+six\s+hundred/i.test(elem.customText) ||
            /^\s*total\s+amount\s+in\s+words\s*:/i.test(elem.customText))
        );
        const effectiveWordsCustomText = isStaleHardcodedAmountWords ? undefined : elem.customText;

        return (
          <div
            className={`w-full h-fit min-h-[16mm] ${wordsPadding} flex flex-col justify-start gap-1 overflow-hidden select-text`}
            style={{
              backgroundColor: elem.backgroundColor || "#F8FAFC",
              border: `${elem.borderWidth || 1}px solid ${elem.borderColor || colors.border}`,
              borderRadius: `${elem.borderRadius || 4}px`,
              boxSizing: "border-box",
              ...elementAppearance(elem),
              fontSize: `${textPt}pt`,
            }}
          >
            {effectiveWordsCustomText ? (
              <div className="w-full min-h-0 overflow-hidden whitespace-pre-line leading-relaxed select-text text-slate-900" style={{ fontSize: `${textPt}pt` }}>
                {renderBilingualRuns(replaceTokens(effectiveWordsCustomText))}
              </div>
            ) : (
              <>
                <div className="font-bold text-slate-900 shrink-0" style={{ fontSize: `${headerPt}pt`, lineHeight: 1.2 }}>
                  {renderBilingualRuns("Amount in Words (المبلغ بالحروف):")}
                  {(layout.documentType === "receipt_voucher" || layout.documentType === "employee_payment_voucher") &&
                    !effectiveGeometry.elements.some((element) => element.type === "totals" && element.visible && element.effectiveVisible !== false) && (
                      <span className="float-right font-mono font-bold">{fmtAED(data.total_amount)}</span>
                    )}
                </div>
                <div className="italic text-slate-900 font-semibold leading-snug break-words" style={{ color: "#0F172A", fontSize: `${textPt}pt` }}>
                  {numberToWordsEnglish(data.total_amount)}
                </div>
                <div
                  className="text-right font-arabic font-semibold pt-0.5 border-t leading-snug select-text break-words"
                  dir="rtl"
                  lang="ar"
                  style={{
                    borderColor: colors.border,
                    color: colors.primary || "#0F172A",
                    fontSize: `${arabicPt}pt`,
                    direction: "rtl",
                    textAlign: "right",
                    unicodeBidi: "isolate",
                    fontFamily: "'Noto Sans Arabic', 'Segoe UI Arabic', 'Noto Naskh Arabic', 'Amiri', 'Traditional Arabic', Arial, sans-serif",
                    letterSpacing: "0px",
                  }}
                >
                  {numberToWordsArabic(data.total_amount)}
                </div>
              </>
            )}
          </div>
        );
      }

      case "totals": {
        if (layout.documentType === "measurement_sheet") {
          return <MeasurementTotals element={elem} data={data} appearance={elementAppearance(elem)} colors={colors} />;
        }

        const totalsPt = resolvePt(elem.fontSize, 9.5);

        if (layout.documentType === "receipt_voucher" || layout.documentType === "employee_payment_voucher") {
          const isReceipt = layout.documentType === "receipt_voucher";
          return (
            <div
              className="w-full h-fit rounded select-text flex flex-col items-stretch justify-center overflow-hidden"
              style={{
                border: `${elem.borderWidth || 1}px solid ${elem.borderColor || colors.border}`,
                borderRadius: `${elem.borderRadius || 4}px`,
                ...elementAppearance(elem),
                fontSize: `${totalsPt}pt`,
              }}
            >
              <div className="px-2.5 py-1 font-bold uppercase" style={{ color: colors.muted, fontSize: `${Math.max(6, totalsPt * 0.9)}pt` }}>
                {isReceipt ? "Amount Received" : "Amount Paid"}
              </div>
              <div className="px-2.5 py-1.5 text-right font-mono font-bold" style={{ backgroundColor: colors.totalHighlight, color: colors.primary, fontSize: `${totalsPt * 1.3}pt` }}>
                {fmtAED(data.total_amount)}
              </div>
            </div>
          );
        }

        if (layout.documentType === "customer_statement") {
          const totalsPt = resolvePt(elem.fontSize, 7.8);
          const opening = data.opening_balance ?? (data.items[0]?.type === "Opening" ? data.items[0].balance : 0);
          return (
            <div
              className="w-full h-full min-h-0 overflow-hidden rounded select-text flex flex-col justify-start"
              style={{
                border: `${elem.borderWidth || 1}px solid ${elem.borderColor || colors.border}`,
                borderRadius: `${elem.borderRadius !== undefined ? elem.borderRadius : 2}px`,
                backgroundColor: elem.backgroundColor || "#FFFFFF",
                ...elementAppearance(elem),
                fontSize: `${totalsPt}pt`,
              }}
            >
              <div
                className="w-full px-2.5 py-0.5 font-bold text-slate-900 border-b select-none flex items-center"
                style={{
                  backgroundColor: "#9CA3AF",
                  color: "#0F172A",
                  borderColor: elem.borderColor || colors.border,
                  fontSize: `${Math.max(6, totalsPt * 0.95)}pt`,
                  lineHeight: 1.15,
                  minHeight: "4.8mm",
                }}
              >
                Account Summary
              </div>
              <table className="w-full border-collapse" style={{ tableLayout: "fixed" }}>
                <colgroup>
                  <col style={{ width: "54%" }} />
                  <col style={{ width: "46%" }} />
                </colgroup>
                <tbody className="text-slate-800" style={{ fontSize: `${totalsPt}pt`, fontVariantNumeric: "tabular-nums" }}>
                  <tr className="border-b" style={{ borderColor: elem.borderColor || colors.border }}>
                    <td className="px-2 py-[1px] font-medium text-slate-700 whitespace-nowrap">Previous Balance</td>
                    <td className="px-2 py-[1px] text-right font-bold whitespace-nowrap">
                      {fmtAED(opening || 0)}
                    </td>
                  </tr>
                  <tr className="border-b" style={{ borderColor: elem.borderColor || colors.border }}>
                    <td className="px-2 py-[1px] font-medium text-slate-700 whitespace-nowrap">Credits</td>
                    <td className="px-2 py-[1px] text-right font-bold text-emerald-700 whitespace-nowrap">
                      {fmtAED(totalCredits || 0)}
                    </td>
                  </tr>
                  <tr className="border-b" style={{ borderColor: elem.borderColor || colors.border }}>
                    <td className="px-2 py-[1px] font-medium text-slate-700 whitespace-nowrap">New Charges</td>
                    <td className="px-2 py-[1px] text-right font-bold text-slate-900 whitespace-nowrap">
                      {fmtAED(data.subtotal || 0)}
                    </td>
                  </tr>
                  <tr className={data.due_date ? "border-b" : ""} style={{ borderColor: elem.borderColor || colors.border }}>
                    <td className="px-2 py-[1.2px] font-extrabold text-slate-900 whitespace-nowrap">Total Balance Due</td>
                    <td className="px-2 py-[1.2px] text-right font-extrabold text-slate-900 whitespace-nowrap">
                      {fmtAED(data.total_amount)}
                    </td>
                  </tr>
                  {data.due_date && (
                    <tr>
                      <td className="px-2 py-[1px] font-medium text-slate-600 whitespace-nowrap">Payment Due Date</td>
                      <td className="px-2 py-[1px] text-right font-mono text-slate-700 whitespace-nowrap">
                        {fmtDate(data.due_date)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          );
        }

        if (layout.documentType === "salary_statement") {
          return (
            <div className="w-full h-fit overflow-hidden rounded border" style={{ borderColor: elem.borderColor || colors.border, ...elementAppearance(elem), fontSize: `${totalsPt}pt` }}>
              <div className="flex justify-between border-b px-2.5 py-1" style={{ borderColor: colors.border }}>
                <span className="font-bold" style={{ color: colors.muted }}>Gross Earnings:</span>
                <span className="font-mono font-bold">{fmtAED(data.subtotal)}</span>
              </div>
              <div className="flex justify-between border-b px-2.5 py-1" style={{ borderColor: colors.border }}>
                <span className="font-bold" style={{ color: colors.muted }}>Deductions:</span>
                <span className="font-mono font-bold">{fmtAED(totalDeductions)}</span>
              </div>
              <div className="flex justify-between px-2.5 py-1.5 font-bold" style={{ backgroundColor: colors.totalHighlight, color: colors.primary }}>
                <span>Net Pay:</span>
                <span className="font-mono">{fmtAED(data.total_amount)}</span>
              </div>
            </div>
          );
        }

        if ((layout.documentType === "delivery_note" || layout.documentType === "project_handover") && data.total_amount === 0) {
          return (
            <div
              className="w-full h-fit p-2.5 rounded select-text flex flex-col justify-center bg-slate-50 border"
              style={{
                borderColor: elem.borderColor || colors.border,
                ...elementAppearance(elem),
                fontSize: `${totalsPt}pt`,
              }}
            >
              <div className="font-bold text-slate-800 mb-1" style={{ fontSize: `${totalsPt * 1.05}pt` }}>
                {layout.documentType === "delivery_note" ? "Goods Receipt Status:" : "Handover Status:"}
              </div>
              <div className="text-slate-600" style={{ fontSize: `${totalsPt * 0.92}pt` }}>
                {layout.documentType === "delivery_note"
                  ? "All dispatch quantities verified and accepted at site."
                  : "Works inspected and formally accepted with snag list acknowledged."}
              </div>
            </div>
          );
        }

        const isDenseTotals = elem.height <= 36;
        const rowPy = isDenseTotals ? (elem.height <= 30 ? "py-0.5" : "py-1") : "py-1";
        const rowPx = isDenseTotals ? "px-2" : "px-2.5";

        // Custom labels from layout, with defaults
        const subtotalLabel = elem.totalsLabels?.subtotal || "Subtotal";
        const subtotalLabelAr = elem.totalsLabels?.subtotalAr;
        const vatLabel = elem.totalsLabels?.vat || "VAT Total (5%)";
        const vatLabelAr = elem.totalsLabels?.vatAr;
        const grandTotalLabel = elem.totalsLabels?.grandTotal || "Grand Total";
        const grandTotalLabelAr = elem.totalsLabels?.grandTotalAr;
        const balanceDueLabel = elem.totalsLabels?.balanceDue || "Balance Due";
        const balanceDueLabelAr = elem.totalsLabels?.balanceDueAr;

        return (
          <div
            className="w-full h-fit overflow-hidden rounded select-text flex flex-col justify-start"
            style={{
              border: `${elem.borderWidth || 1}px solid ${elem.borderColor || colors.border}`,
              borderRadius: `${elem.borderRadius || 4}px`,
              lineHeight: 1.15,
              ...elementAppearance(elem),
              fontSize: `${totalsPt}pt`,
            }}
          >
            <div data-totals-row="subtotal" className={`flex justify-between items-center ${rowPy} ${rowPx} bg-slate-50 border-b`} style={{ borderColor: colors.border }}>
              <div className="flex flex-col">
                <span className="font-bold" style={{ color: colors.muted }}>{subtotalLabel}:</span>
                {subtotalLabelAr && (
                  <span dir="rtl" className="font-arabic text-[9px] text-slate-400 font-normal leading-none mt-0.5">{subtotalLabelAr}</span>
                )}
              </div>
              <span className="font-mono font-bold">{fmtAED(data.subtotal)}</span>
            </div>
            {usesVat && (
              <div data-totals-row="vat" className={`flex justify-between items-center ${rowPy} ${rowPx} border-b`} style={{ borderColor: colors.border }}>
                <div className="flex flex-col">
                  <span className="font-bold" style={{ color: colors.muted }}>{vatLabel}:</span>
                  {vatLabelAr && (
                    <span dir="rtl" className="font-arabic text-[9px] text-slate-400 font-normal leading-none mt-0.5">{vatLabelAr}</span>
                  )}
                </div>
                <span className="font-mono font-bold" style={{ color: colors.accent }}>{fmtAED(data.vat_amount)}</span>
              </div>
            )}
            <div
              data-totals-row="grandTotal"
              className={`flex justify-between items-center ${rowPy} ${rowPx} font-bold text-slate-900 border-b`}
              style={{
                backgroundColor: colors.totalHighlight,
                borderColor: colors.border,
              }}
            >
              <div className="flex flex-col">
                <span>{grandTotalLabel}:</span>
                {grandTotalLabelAr && (
                  <span dir="rtl" className="font-arabic text-[9px] text-slate-500 font-normal leading-none mt-0.5">{grandTotalLabelAr}</span>
                )}
              </div>
              <span className="font-mono" style={{ color: colors.primary }}>{fmtAED(data.total_amount)}</span>
            </div>
            {advance > 0 && (
              <div data-totals-row="balanceDue" className={`flex justify-between items-center ${rowPy} ${rowPx} bg-slate-50`} style={{ fontSize: `${Math.max(6, totalsPt * 0.9)}pt` }}>
                <div className="flex flex-col">
                  <span className="font-bold" style={{ color: colors.muted }}>{balanceDueLabel}:</span>
                  {balanceDueLabelAr && (
                    <span dir="rtl" className="font-arabic text-[9px] text-slate-400 font-normal leading-none mt-0.5">{balanceDueLabelAr}</span>
                  )}
                </div>
                <span className="font-mono font-bold text-slate-900">{fmtAED(balanceDue)}</span>
              </div>
            )}
          </div>
        );
      }

      case "bank_details": {
        const isDenseBank = elem.height <= 20;
        const bankPadding = isDenseBank ? "p-1.5" : "p-2";
        const bankPt = resolvePt(elem.fontSize, isDenseBank ? 7.8 : 8.5);
        const fixBankNameTypo = (val: string) =>
          val.replace(/\bMushreq\s+Bank\s+PSC\b/gi, "Mashreq Bank PSC");
        const normalizeIbanAscii = (val: string) =>
          val
            .replace(/\u0391/g, "A")
            .replace(/\u0392/g, "B")
            .replace(/\u0395/g, "E")
            .replace(/\u0399/g, "I")
            .replace(/\u039A/g, "K")
            .replace(/\u039C/g, "M")
            .replace(/\u039D/g, "N")
            .replace(/\u039F/g, "O")
            .replace(/\u03A1/g, "P")
            .replace(/\u03A4/g, "T")
            .replace(/\u03A7/g, "X")
            .replace(/\u0396/g, "Z");
        return (
          <div
            className={`w-full h-full ${bankPadding} flex flex-col justify-center leading-snug select-text`}
            style={{
              backgroundColor: elem.backgroundColor || "#F8FAFC",
              border: `${elem.borderWidth || 1}px solid ${elem.borderColor || colors.border}`,
              borderRadius: `${elem.borderRadius || 4}px`,
              boxSizing: "border-box",
              ...elementAppearance(elem),
              fontSize: `${bankPt}pt`,
              color: elem.color || colors.text || "#334155",
            }}
          >
            {elem.customText ? (
              <div className="whitespace-pre-line leading-snug select-text" style={{ fontSize: `${bankPt}pt` }}>
                {renderBilingualRuns(normalizeIbanAscii(fixBankNameTypo(replaceTokens(elem.customText))))}
              </div>
            ) : (
              <>
                <div className="font-bold text-slate-900 mb-0.5" dir="ltr" style={{ color: colors.primary, fontSize: `${Math.max(6.2, bankPt * 0.96)}pt`, unicodeBidi: "isolate" }}>
                  {renderBilingualRuns("Bank Transfer Information (بيانات التحويل):")}
                </div>
                <div>Bank: <span className="font-semibold text-slate-900">{fixBankNameTypo(brand.bank_name || "")}</span></div>
                <div>Account: <span className="font-semibold text-slate-900">{brand.bank_account_name || brand.legal_name}</span></div>
                <div>IBAN: <span className="font-semibold text-slate-900">{normalizeIbanAscii(brand.iban || "")}</span></div>
                <div>SWIFT: <span className="font-semibold text-slate-900">{normalizeIbanAscii(brand.swift_bic || "")}</span></div>
              </>
            )}
          </div>
        );
      }

      case "payment_terms": {
        const isDenseTerms = elem.height <= 22;
        const termsPadding = isDenseTerms ? "p-1" : "p-1.5";
        const termsPt = resolvePt(elem.fontSize, isDenseTerms ? 7.8 : 8.5);

        const page1ClauseSections = getTickedSectionsByPlacement(
          data.clauses_snapshot,
          "page1",
          { excludePaymentTermsSync: true }
        );
        const showPaymentTermsOnPage1 = !textOverflowPlan.itemPageText?.hidePaymentTermsOnPage1;

        // When text overflow (or explicit Page 2 toggle) is active, use the partitioned text for the item page
        const effectiveTermsText = !showPaymentTermsOnPage1
          ? ""
          : textOverflowPlan.hasTextOverflow
          ? (textOverflowPlan.itemPageText?.payment_terms || "")
          : (data.payment_terms || "");
        const rawEffectiveNotes = textOverflowPlan.hasTextOverflow
          ? (textOverflowPlan.itemPageText?.notes || "")
          : (data.notes || "");
        const effectiveNotesText =
          !textOverflowPlan.itemPageText?.hideNotes &&
          rawEffectiveNotes.trim() &&
          rawEffectiveNotes.trim() !== effectiveTermsText.trim()
            ? rawEffectiveNotes
            : "";
        const rawTermsCond = textOverflowPlan.hasTextOverflow
          ? (textOverflowPlan.itemPageText?.terms_conditions || "")
          : (data.terms_conditions || "");
        const effectiveTermsCondText =
          !textOverflowPlan.itemPageText?.hideTermsConditions &&
          rawTermsCond.trim() &&
          rawTermsCond.trim() !== effectiveTermsText.trim()
            ? rawTermsCond.trim()
            : "";
        const showCustomOnItemPage = textOverflowPlan.hasTextOverflow
          ? Boolean(textOverflowPlan.isExplicitPage2 && !textOverflowPlan.itemPageText?.hideCustomSection)
          : true;
        const customHeadline = showCustomOnItemPage
          ? (data.custom_headline || data.subject || "").trim()
          : "";
        const customBodyText = showCustomOnItemPage
          ? (data.custom_text || "").trim()
          : "";

        // If all sections are empty and overflow is active, nothing to show on item page
        if (
          textOverflowPlan.hasTextOverflow &&
          !effectiveTermsText &&
          !effectiveNotesText &&
          !effectiveTermsCondText &&
          !customHeadline &&
          !customBodyText &&
          page1ClauseSections.length === 0
        ) {
          return null;
        }

        // Parse payment terms into separate lines/bullets (stripping stray lone * markers)
        const rawTerms = effectiveTermsText;
        const termsLines = rawTerms
          ? rawTerms
              .split(/\r?\n/)
              .map((t) => t.trim().replace(/^[-•*➢]\s*/, "").replace(/^\*$/, "").trim())
              .filter(Boolean)
          : [];

        const hasBulletedTerms =
          termsLines.length > 0 &&
          !(termsLines.length === 1 && termsLines[0] === "No additional remarks.");

        const isStandardInvoiceOrQuotation = [
          "quotation",
          "proforma_invoice",
          "tax_invoice",
          "purchase_order",
        ].includes(layout.documentType);

        const isCompactCombinedCard =
          (Boolean(customHeadline || customBodyText) || page1ClauseSections.length > 0) &&
          (termsLines.length >= 3 || Boolean(effectiveTermsCondText));

        // Hide Payment Terms / custom block cleanly when everything is empty on standard documents
        if (
          !elem.customText &&
          isStandardInvoiceOrQuotation &&
          !hasBulletedTerms &&
          !customHeadline &&
          !customBodyText &&
          !effectiveTermsCondText &&
          page1ClauseSections.length === 0 &&
          (!effectiveNotesText || effectiveNotesText === "No additional remarks.")
        ) {
          return null;
        }

        if (layout.documentType === "customer_statement") {
          return (
            <div
              className={`w-full h-full leading-snug select-text flex flex-col justify-center items-center text-center ${termsPadding}`}
              style={{
                color: elem.color || "#0F172A",
                ...elementAppearance(elem),
                fontSize: `${termsPt}pt`,
              }}
            >
              {elem.customText ? (
                <div className="whitespace-pre-line leading-snug select-text font-medium" style={{ fontSize: `${termsPt}pt` }}>
                  {replaceTokens(elem.customText)}
                </div>
              ) : (
                <div className="space-y-0.5">
                  <div className="text-slate-800">
                    Your account balance is {fmtAED(data.total_amount)}. Please make your payment to cover the balance by the due date.
                  </div>
                  <div className="font-bold text-slate-900">
                    Make all checks payable to {brand.legal_name || brand.name}
                  </div>
                  <div className="font-extrabold text-[10pt] text-slate-900 pt-0.5">
                    Thank you for your business!
                  </div>
                </div>
              )}
            </div>
          );
        }

        return (
          <div
            className={`w-full h-full leading-snug select-text ${termsPadding}`}
            style={{
              color: elem.color || colors.muted,
              ...elementAppearance(elem),
              fontSize: `${termsPt}pt`,
            }}
          >
            {elem.customText ? (
              <div className="whitespace-pre-line leading-snug select-text" style={{ fontSize: `${termsPt}pt` }}>
                {replaceTokens(elem.customText)}
              </div>
            ) : hasBulletedTerms && isStandardInvoiceOrQuotation ? (
              <div className="flex flex-col justify-start text-left">
                {/* ➢ Payment Terms: ALWAYS rendered FIRST above Custom Section / Terms & Conditions */}
                <div
                  className={`font-bold flex items-center gap-1.5 ${isCompactCombinedCard ? "mb-0.5" : "mb-1"}`}
                  style={{
                    color: colors.primary,
                    fontSize: `${Math.max(6.3, isCompactCombinedCard ? termsPt * 0.88 : termsPt * 0.98)}pt`,
                    lineHeight: 1.16,
                  }}
                >
                  <span className="text-slate-800 text-[10px] leading-none select-none">➢</span>
                  <span className="underline underline-offset-2">Payment Terms:</span>
                </div>

                {/* Bulleted lines underneath */}
                <ul
                  className={`${termsLines.length >= 4 || isCompactCombinedCard ? "space-y-[1px]" : "space-y-0.5"} pl-3.5 list-disc text-slate-900`}
                  style={{
                    fontSize: `${
                      isCompactCombinedCard
                        ? Math.min(termsPt * 0.84, 7.0)
                        : termsLines.length >= 4
                        ? Math.min(termsPt * 0.92, 7.6)
                        : termsPt * 0.95
                    }pt`,
                    lineHeight: isCompactCombinedCard ? 1.14 : termsLines.length >= 4 ? 1.2 : 1.26,
                  }}
                >
                  {termsLines.map((term, i) => (
                    <li key={i} className="pl-0.5" dir="auto">
                      {renderBilingualRuns(term)}
                    </li>
                  ))}
                </ul>

                {(customHeadline || customBodyText) && (
                  <div
                    data-quotation-custom-box="true"
                    className={`${isCompactCombinedCard ? "mt-1 px-1.5 py-0.5" : "mt-1.5 px-2 py-1"} rounded border border-slate-200/90 bg-slate-50/70`}
                    dir="auto"
                  >
                    {customHeadline && (
                      <div
                        className="font-bold underline underline-offset-2 mb-0.5"
                        style={{ color: colors.primary, fontSize: `${Math.max(6.2, isCompactCombinedCard ? termsPt * 0.88 : termsPt * 0.96)}pt`, lineHeight: 1.16 }}
                      >
                        {renderBilingualRuns(customHeadline)}
                      </div>
                    )}
                    {customBodyText && (
                      <div
                        className="whitespace-pre-wrap text-slate-800"
                        style={{
                          fontSize: `${isCompactCombinedCard ? Math.min(termsPt * 0.82, 6.9) : termsPt * 0.9}pt`,
                          lineHeight: isCompactCombinedCard ? 1.14 : 1.22,
                        }}
                      >
                        {renderBilingualRuns(customBodyText)}
                      </div>
                    )}
                  </div>
                )}

                {/* Tickable Quotation Clauses assigned to Page 1 (excluding Payment Terms sync dupes) */}
                {page1ClauseSections.length > 0 && (
                  <div className={isCompactCombinedCard ? "mt-1" : "mt-1.5"}>
                    <QuotationClausesBlock
                      sections={page1ClauseSections}
                      globalStyle={data.clauses_snapshot?.globalStyle}
                      placement="page1"
                      defaultHeadingColor={colors.primary}
                      renderText={renderBilingualRuns}
                    />
                  </div>
                )}

                {/* Distinct Terms & Conditions (Optional) when not moved to Page 2 */}
                {effectiveTermsCondText && (
                  <div
                    data-quotation-terms-box="true"
                    className={`${isCompactCombinedCard ? "mt-0.5 pt-0.5" : "mt-1 pt-1"} border-t border-slate-200 text-slate-800`}
                    style={{
                      fontSize: `${Math.max(5.8, isCompactCombinedCard ? Math.min(termsPt * 0.8, 6.7) : termsPt * 0.86)}pt`,
                      lineHeight: 1.16,
                    }}
                    dir="auto"
                  >
                    <span className="font-bold text-slate-900">Terms &amp; Conditions: </span>
                    <span className="whitespace-pre-wrap">{renderBilingualRuns(effectiveTermsCondText)}</span>
                  </div>
                )}

                {/* Additional notes/remarks if any */}
                {effectiveNotesText && effectiveNotesText !== "No additional remarks." && (
                  <div
                    className={`${isCompactCombinedCard ? "mt-0.5 pt-0.5" : "mt-1 pt-1"} border-t border-slate-200 text-slate-600`}
                    style={{ fontSize: `${Math.max(5.5, termsPt * 0.82)}pt`, lineHeight: 1.16 }}
                    dir="auto"
                  >
                    <span className="font-semibold text-slate-700">Remarks: </span>
                    <span className="whitespace-pre-wrap">{renderBilingualRuns(effectiveNotesText)}</span>
                  </div>
                )}
              </div>
            ) : isStandardInvoiceOrQuotation ? (
              <div className="flex flex-col justify-start text-left">
                {(customHeadline || customBodyText) && (
                  <div
                    data-quotation-custom-box="true"
                    className="mb-1 rounded border border-slate-200/90 bg-slate-50/70 px-2 py-1"
                    dir="auto"
                  >
                    {customHeadline && (
                      <div className="font-bold underline underline-offset-2 mb-0.5" style={{ color: colors.primary, fontSize: `${Math.max(6.5, termsPt * 0.96)}pt`, lineHeight: 1.2 }}>
                        {renderBilingualRuns(customHeadline)}
                      </div>
                    )}
                    {customBodyText && (
                      <div className="whitespace-pre-wrap text-slate-800 leading-snug" style={{ fontSize: `${termsPt * 0.92}pt` }}>
                        {renderBilingualRuns(customBodyText)}
                      </div>
                    )}
                  </div>
                )}
                {page1ClauseSections.length > 0 && (
                  <div className="mb-1">
                    <QuotationClausesBlock
                      sections={page1ClauseSections}
                      globalStyle={data.clauses_snapshot?.globalStyle}
                      placement="page1"
                      defaultHeadingColor={colors.primary}
                      renderText={renderBilingualRuns}
                    />
                  </div>
                )}
                {effectiveTermsCondText && (
                  <div
                    data-quotation-terms-box="true"
                    className="mb-1 text-slate-800"
                    style={{ fontSize: `${Math.max(6, termsPt * 0.9)}pt`, lineHeight: 1.2 }}
                    dir="auto"
                  >
                    <span className="font-bold text-slate-900">Terms &amp; Conditions: </span>
                    <span className="whitespace-pre-wrap">{renderBilingualRuns(effectiveTermsCondText)}</span>
                  </div>
                )}
                {effectiveNotesText && effectiveNotesText !== "No additional remarks." && (
                  <div className="text-slate-700" style={{ fontSize: `${Math.max(6, termsPt * 0.9)}pt` }} dir="auto">
                    <span className="font-bold text-slate-900">Remarks: </span>
                    <span className="whitespace-pre-wrap">{renderBilingualRuns(effectiveNotesText)}</span>
                  </div>
                )}
              </div>
            ) : (
              <>
                {(customHeadline || customBodyText) && (
                  <div className="mb-1.5 rounded border border-slate-200/90 bg-slate-50/70 px-2 py-1" dir="auto">
                    {customHeadline && (
                      <div className="font-bold underline underline-offset-2 mb-0.5" style={{ color: colors.primary, fontSize: `${Math.max(6.5, termsPt * 0.96)}pt` }}>
                        {renderBilingualRuns(customHeadline)}
                      </div>
                    )}
                    {customBodyText && (
                      <div className="whitespace-pre-line text-slate-700 leading-snug" style={{ fontSize: `${termsPt * 0.92}pt` }}>
                        {renderBilingualRuns(customBodyText)}
                      </div>
                    )}
                  </div>
                )}
                <div className="font-bold text-slate-800 mb-0.5" style={{ fontSize: `${Math.max(6, termsPt * 0.95)}pt` }}>
                  {layout.documentType === "delivery_note"
                    ? "Delivery Notes & Condition:"
                    : layout.documentType === "receipt_voucher"
                    ? "Payment Method & Receipt Purpose:"
                    : layout.documentType === "employee_payment_voucher"
                    ? "Payment Purpose & Method:"
                    : layout.documentType === "salary_statement"
                    ? "Payroll Notes & Bank Reference:"
                    : layout.documentType === "project_handover"
                    ? "Handover Scope & Completion Remarks:"
                    : layout.documentType === "work_method_statement"
                    ? "Method, Scope & Safety Notes:"
                    : layout.documentType === "measurement_sheet"
                    ? "Measurement Notes & Compliance:"
                    : "Terms & Remarks:"}
                </div>
                <div dir="auto" className="whitespace-pre-line">{renderBilingualRuns(effectiveNotesText || "No additional remarks.")}</div>
                {effectiveTermsText && <div className="mt-0.5 italic" dir="auto">{renderBilingualRuns(effectiveTermsText)}</div>}
              </>
            )}
          </div>
        );
      }

      case "company_signature": {
        const sigSrc = elem.imageSrc || brand.assets.signature;
        const sigPt = resolvePt(elem.fontSize, 8);
        return (
          <div
            className="w-full h-full flex flex-col items-center justify-between text-center select-none overflow-visible"
            style={{
              backgroundColor: elem.backgroundColor || "#FFFFFF",
              border: `${elem.borderWidth !== undefined ? elem.borderWidth : 1}px solid ${elem.borderColor || colors.border}`,
              borderRadius: `${elem.borderRadius !== undefined ? elem.borderRadius : 4}px`,
              padding: elem.padding !== undefined ? `${elem.padding}mm` : "2mm 2.5mm",
              opacity: elem.opacity ?? 1,
              boxSizing: "border-box",
              ...elementAppearance(elem),
            }}
          >
            <div className="font-bold uppercase tracking-wider text-slate-800" style={{ color: colors.primary, fontSize: `${sigPt}pt`, lineHeight: 1.2 }}>
              {elem.customText || "COMPANY AUTHORIZED SIGNATURE"}
            </div>
            {/* Real uploaded signature only without distortion */}
            <div className="relative w-full flex-1 flex items-center justify-center overflow-hidden my-1 min-h-[14mm]">
              {sigSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={sigSrc}
                  alt="Authorized Signature"
                  className="max-h-full max-w-full object-contain"
                  style={{ width: "auto", height: "auto" }}
                />
              ) : (
                <div className="w-28 border-b-2 border-slate-300" />
              )}
            </div>
            <div
              data-signature-label="true"
              className="w-full border-t border-slate-300 pt-1 text-slate-800 font-semibold whitespace-nowrap text-center"
              style={{
                fontSize: "7.0pt",
                lineHeight: 1.2,
                alignSelf: "flex-start",
                minWidth: "max-content",
              }}
            >
              For, {brand.legal_name || brand.name}
            </div>
          </div>
        );
      }

      case "company_stamp": {
        const stampSrc = elem.imageSrc || brand.assets.stamp;
        const stampPt = resolvePt(elem.fontSize, 8);
        return (
          <div
            className={`w-full h-full flex flex-col items-center justify-between text-center select-none overflow-hidden ${elem.padding !== undefined ? "" : "p-1.5"}`}
            style={{
              backgroundColor: elem.backgroundColor,
              border: elem.borderWidth ? `${elem.borderWidth}px solid ${elem.borderColor || colors.border}` : undefined,
              borderRadius: elem.borderRadius ? `${elem.borderRadius}px` : undefined,
              padding: elem.padding !== undefined ? `${elem.padding}mm` : undefined,
              opacity: elem.opacity ?? 1,
              ...elementAppearance(elem),
            }}
          >
            {elem.customText && (
              <div className="font-bold uppercase tracking-wider" style={{ color: colors.primary, fontSize: `${stampPt}pt` }}>
                {elem.customText}
              </div>
            )}
            <div className="relative w-full flex-1 flex items-center justify-center overflow-hidden">
              {stampSrc ? (
                <Image
                  src={stampSrc}
                  alt="Official Company Stamp"
                  width={80}
                  height={80}
                  className="max-h-full max-w-full"
                  style={{ width: "auto", height: "auto", objectFit: elem.imageFit || "contain" }}
                  unoptimized
                />
              ) : (
                <div className="w-16 h-16 rounded-full border border-dashed border-slate-300 flex items-center justify-center text-[8px] text-slate-400 text-center p-1">
                  Official Stamp
                </div>
              )}
            </div>
            {elem.customText && (
              <div className="w-full border-t border-slate-300 pt-0.5 text-slate-500" style={{ fontSize: `${Math.max(5.5, stampPt * 0.9)}pt` }}>
                Official Stamp / Seal
              </div>
            )}
          </div>
        );
      }

      case "building_image": {
        const bldgSrc = elem.imageSrc || brand.assets.building;
        return (
          <div
            className="w-full h-full flex items-center justify-center select-none overflow-hidden"
            style={{
              backgroundColor: elem.backgroundColor,
              border: elem.borderWidth ? `${elem.borderWidth}px solid ${elem.borderColor || colors.border}` : undefined,
              borderRadius: elem.borderRadius ? `${elem.borderRadius}px` : undefined,
              opacity: elem.opacity ?? 1,
              ...elementAppearance(elem),
            }}
          >
            {bldgSrc ? (
              <Image
                src={bldgSrc}
                alt="Company Premises"
                width={180}
                height={100}
                className="max-h-full max-w-full"
                style={{ width: "auto", height: "auto", objectFit: elem.imageFit || "cover" }}
                unoptimized
              />
            ) : (
              <div className="w-full h-full border border-dashed border-slate-300 flex items-center justify-center text-[10px] text-slate-400">
                Building / Premises Image
              </div>
            )}
          </div>
        );
      }

      case "company_trn": {
        const trnPt = resolvePt(elem.fontSize, 9);
        return (
          <div
            className="w-full h-full flex items-center select-text"
            style={{
              justifyContent:
                elem.textAlign === "center"
                  ? "center"
                  : elem.textAlign === "right"
                  ? "flex-end"
                  : "flex-start",
              fontSize: `${trnPt}pt`,
              color: elem.color || colors.primary,
              backgroundColor: elem.backgroundColor,
              border: elem.borderWidth ? `${elem.borderWidth}px solid ${elem.borderColor || colors.border}` : undefined,
              borderRadius: elem.borderRadius ? `${elem.borderRadius}px` : undefined,
              opacity: elem.opacity ?? 1,
              ...elementAppearance(elem),
            }}
          >
            {elem.customText ? (
              <span>{replaceTokens(elem.customText)}</span>
            ) : (
              <>
                <span className="font-semibold mr-1">TRN:</span>
                <span className="font-mono font-bold">{brand.trn}</span>
              </>
            )}
          </div>
        );
      }

      case "footer": {
        const footerPt = resolvePt(elem.fontSize, 7.5);
        const hasCustom = Boolean(elem.customText && elem.customText.trim());
        const formattedCustomText = hasCustom ? replaceTokens(elem.customText!) : "";

        return (
          <div
            data-document-footer="true"
            className="w-full flex flex-col justify-center select-text overflow-visible"
            style={{
              textAlign: elem.textAlign || "center",
              alignItems:
                elem.textAlign === "left"
                  ? "flex-start"
                  : elem.textAlign === "right"
                  ? "flex-end"
                  : "center",
              color: elem.color || colors.footerText || "#334155",
              fontSize: `${footerPt}pt`,
              fontWeight: elem.fontWeight === "bold" ? 700 : elem.fontWeight === "semibold" ? 600 : elem.fontWeight === "medium" ? 500 : 400,
              fontStyle: elem.fontStyle || "normal",
              fontFamily: elem.fontFamily || "inherit",
              letterSpacing: elem.letterSpacing !== undefined ? `${elem.letterSpacing}px` : undefined,
              lineHeight: elem.lineHeight ? elem.lineHeight : 1.35,
              backgroundColor: elem.backgroundColor || colors.footerBg || "transparent",
              borderTop: `1px solid ${elem.borderColor || colors.border || "#CBD5E1"}`,
              borderRight: "none",
              borderBottom: "none",
              borderLeft: "none",
              borderRadius: "0px",
              opacity: elem.opacity ?? 1,
              padding: "2.5mm 2mm 2mm 2mm",
              boxSizing: "border-box",
              height: "auto",
            }}
          >
            {hasCustom ? (
              layout.documentType === "customer_statement" && formattedCustomText.includes("\n") ? (
                <div className="w-full flex flex-col items-center justify-center space-y-0.5 text-center select-text">
                  {formattedCustomText.split("\n").map((line, idx) => (
                    idx === 0 ? (
                      <div key={idx} className="w-full py-0.5 border-t border-b border-slate-300 font-medium text-slate-800" style={{ fontSize: `${footerPt}pt` }}>
                        {line}
                      </div>
                    ) : (
                      <div key={idx} className="w-full text-slate-600 leading-tight" style={{ fontSize: `${footerPt}pt` }}>
                        {line}
                      </div>
                    )
                  ))}
                </div>
              ) : (
                <div className="w-full leading-normal" style={{ whiteSpace: "pre-wrap" }}>
                  {formattedCustomText}
                </div>
              )
            ) : (
              <>
                <div
                  className="w-full flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 font-medium text-slate-700"
                  style={{ fontSize: "7.2pt", lineHeight: 1.35 }}
                >
                  {brand.phone && (
                    <span className="inline-flex flex-wrap items-center justify-center gap-x-1">
                      {getCompanyPhoneSegments(brand.phone).map((seg, i, arr) => (
                        <React.Fragment key={i}>
                          <span className="whitespace-nowrap">
                            {seg.label ? `${seg.label} ${seg.number}` : seg.number}
                          </span>
                          {i < arr.length - 1 && <span>/</span>}
                        </React.Fragment>
                      ))}
                    </span>
                  )}
                  {brand.email && <span className="whitespace-nowrap">&bull; Email: {brand.email}</span>}
                  {brand.website && <span className="whitespace-nowrap">&bull; Web: {brand.website}</span>}
                </div>
                <div
                  className="text-slate-500 font-normal"
                  style={{ fontSize: "6.6pt", lineHeight: 1.35, marginTop: "1.3mm" }}
                >
                  {usesVat
                    ? "This is a computer-generated document issued in accordance with UAE VAT regulations."
                    : "This is a computer-generated business document and does not require a physical signature unless stated."}
                </div>
              </>
            )}
            {resolvedTotalPages > 1 && !formattedCustomText.includes("{page_number}") && (
              <div className="mt-1 text-slate-500 text-center" style={{ fontSize: "6.5pt", fontVariantNumeric: "tabular-nums" }}>
                Page {pageNumber} of {resolvedTotalPages}
              </div>
            )}
          </div>
        );
      }

      case "custom_text": {
        const textPt = resolvePt(elem.fontSize, 11);
        return (
          <div
            className="w-full h-full flex items-center select-text p-1"
            dir="auto"
            style={{
              justifyContent:
                elem.textAlign === "center"
                  ? "center"
                  : elem.textAlign === "right"
                  ? "flex-end"
                  : "flex-start",
              fontSize: `${textPt}pt`,
              fontWeight: elem.fontWeight === "bold" ? 700 : elem.fontWeight === "semibold" ? 600 : elem.fontWeight === "extrabold" ? 800 : 400,
              fontStyle: elem.fontStyle || "normal",
              fontFamily: elem.fontFamily || "inherit",
              letterSpacing: elem.letterSpacing !== undefined ? `${elem.letterSpacing}px` : undefined,
              lineHeight: elem.lineHeight ? elem.lineHeight : undefined,
              color: elem.color || colors.text,
              backgroundColor: elem.backgroundColor,
              border: elem.borderWidth ? `${elem.borderWidth}px solid ${elem.borderColor || colors.border}` : undefined,
              borderRadius: elem.borderRadius ? `${elem.borderRadius}px` : undefined,
              opacity: elem.opacity ?? 1,
              ...elementAppearance(elem),
            }}
          >
            {elem.customText ? renderBilingualRuns(replaceTokens(elem.customText)) : "Custom Text Element"}
          </div>
        );
      }

      case "custom_image": {
        const src = elem.imageSrc;
        if (!src) {
          return (
            <div className="w-full h-full flex flex-col items-center justify-center border border-dashed border-slate-300 rounded text-slate-400 text-[10px]">
              <ImageIcon size={18} className="mb-1 text-slate-300" />
              <span>Empty Image</span>
            </div>
          );
        }
        return (
          <div
            className="w-full h-full overflow-hidden"
            style={{
              backgroundColor: elem.backgroundColor,
              border: elem.borderWidth ? `${elem.borderWidth}px solid ${elem.borderColor || colors.border}` : undefined,
              borderRadius: elem.borderRadius ? `${elem.borderRadius}px` : undefined,
              opacity: elem.opacity ?? 1,
              ...elementAppearance(elem),
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={elem.label || "Custom Image"}
              className="w-full h-full"
              style={{
                objectFit: elem.imageFit || "contain",
              }}
            />
          </div>
        );
      }

      case "divider":
        return (
          <div
            className="h-full w-full"
            style={{
              borderTop: `${elem.borderWidth || 1}px solid ${elem.borderColor || colors.border}`,
              opacity: elem.opacity ?? 1,
            }}
          />
        );

      default:
        return (
          <div className="w-full h-full p-1 text-xs text-slate-400 border border-dashed">
            {elem.label}
          </div>
        );
    }
  }

  // =========================================================================
  // TEXT CONTINUATION PAGE RENDERING
  // If this is a text overflow continuation page, render a simplified layout
  // with the text chunks and optionally signatures/footer.
  // =========================================================================
  if (isTextContinuationPage && textContinuationPageInfo) {
    const pageW = layout.page.widthMm;
    const pageH = layout.page.heightMm;
    const topMrg = layout.page?.margins?.top || 10;
    const leftMrg = layout.page?.margins?.left || 12;
    const rightMrg = layout.page?.margins?.right || 12;
    const bottomMrg = layout.page?.margins?.bottom || 8;
    const contentW = pageW - leftMrg - rightMrg;
    // Footer element for position reference
    const footerEl = layout.elements.find((el) => el.visible && el.type === 'footer');
    const footerY = footerEl ? footerEl.y : pageH - bottomMrg - 14;
    const footerH = footerEl ? footerEl.height : 7;
    // Signature elements for reference
    const sigEl = layout.elements.find((el) => el.visible && el.type === 'company_signature');
    const stampEl = layout.elements.find((el) => el.visible && el.type === 'company_stamp');
    // Signature area: above footer
    const sigAreaBottom = footerY - 2;
    const sigH = sigEl ? sigEl.height : 24;
    const sigAreaTop = sigAreaBottom - sigH;
    // Content area: below title bar, above signature (or footer)
    const textAreaTop = textOverflowPlan.isExplicitPage2 ? topMrg + 14 : topMrg + 10;
    const textAreaBottom = textContinuationPageInfo.showSignatures ? sigAreaTop - 4 : footerY - 5;
    const termsPt = textOverflowPlan.isExplicitPage2 ? 9.0 : 8.5;

    return (
      <div
        data-doc-type={layout.documentType}
        data-orientation={layout.page.orientation || "portrait"}
        data-print-mode={printSettings.colorMode}
        data-print-contrast={printSettings.borderContrast}
        data-continuation-page={textContinuationPageInfo.pageNumber}
        data-document-filename={autoPdfFilename}
        data-document-title={autoPdfTitle}
        className={`dynamic-document-page print-a4-sheet relative box-border select-none overflow-hidden bg-white shadow-2xl transition-all`}
        style={{
          width: `${pageW}mm`,
          minHeight: `${pageH}mm`,
          height: `${pageH}mm`,
          transform: scale !== 1 ? `scale(${scale})` : undefined,
          transformOrigin: "top center",
          backgroundColor: layout.page.background || "#FFFFFF",
          color: colors.text || "#334155",
          fontFamily: "'Inter', 'Noto Sans Arabic', 'Segoe UI Arabic', Arial, Helvetica, sans-serif",
          ["--doc-primary" as string]: colors.primary,
          ["--doc-accent" as string]: colors.accent,
          ["--doc-text" as string]: colors.text,
          ["--doc-muted" as string]: colors.muted,
          ["--doc-border" as string]: colors.border,
        }}
      >
        {/* Page Borders */}
        <PageDecorativeBorders
          layout={layout}
          isDesignerPreview={false}
          elements={effectiveGeometry.elements}
        />

        {/* Continuation Header Bar */}
        <div
          className="absolute flex items-center justify-between px-3.5"
          style={{
            left: `${leftMrg}mm`,
            top: `${topMrg}mm`,
            width: `${contentW}mm`,
            height: textOverflowPlan.isExplicitPage2 ? "10mm" : "9mm",
            backgroundColor: colors.titleBg,
            borderRadius: "3px",
            color: colors.titleText,
          }}
        >
          <div className="flex items-center gap-2 font-bold uppercase tracking-wider truncate" style={{ fontSize: "8.5pt" }}>
            <span>{brand.legal_name || brand.name}</span>
            <span className="opacity-60">&bull;</span>
            <span>{data.title || (DOCUMENT_TYPE_OPTIONS.find((d) => d.id === layout.documentType)?.defaultTitle || "DOCUMENT")}</span>
          </div>
          <div className="text-right font-bold shrink-0 whitespace-nowrap" style={{ fontSize: "7.8pt", color: colors.titleText }}>
            REF: {data.document_number}{!footerEl ? ` • Page ${textContinuationPageInfo.pageNumber} of ${textOverflowPlan.totalDocumentPages}` : ""}
          </div>
        </div>

        {/* Text Content Area */}
        <div
          className="absolute overflow-hidden space-y-3"
          style={{
            left: `${leftMrg}mm`,
            top: `${textAreaTop}mm`,
            width: `${contentW}mm`,
            height: `${Math.max(10, textAreaBottom - textAreaTop)}mm`,
            fontSize: `${termsPt}pt`,
            lineHeight: 1.48,
            color: colors.text || "#1E293B",
          }}
        >
          {textContinuationPageInfo.page2Title && (
            <div
              className="font-extrabold uppercase tracking-wide pb-1 border-b-2"
              style={{
                color: colors.primary,
                borderColor: colors.accent || colors.primary,
                fontSize: "10.5pt",
              }}
              dir="auto"
            >
              {renderBilingualRuns(textContinuationPageInfo.page2Title)}
            </div>
          )}

          {textContinuationPageInfo.clauseSections &&
            textContinuationPageInfo.clauseSections.length > 0 && (
              <QuotationClausesBlock
                sections={textContinuationPageInfo.clauseSections}
                globalStyle={data.clauses_snapshot?.globalStyle}
                placement="page2"
                defaultHeadingColor={colors.primary}
                renderText={renderBilingualRuns}
              />
            )}

          {textContinuationPageInfo.sections.map((section) => (
            <div
              key={section.elementId}
              className={
                textOverflowPlan.isExplicitPage2
                  ? "rounded border bg-white px-4 py-3.5 shadow-xs"
                  : "mb-2"
              }
              style={
                textOverflowPlan.isExplicitPage2
                  ? { borderColor: colors.border || "#CBD5E1" }
                  : undefined
              }
            >
              {section.label && (
                <div
                  className={
                    textOverflowPlan.isExplicitPage2
                      ? "font-bold mb-2 pb-1 border-b border-slate-200 underline underline-offset-4"
                      : "font-bold mb-1"
                  }
                  style={{
                    color: colors.primary,
                    fontSize: textOverflowPlan.isExplicitPage2 ? "10pt" : `${termsPt * 0.95}pt`,
                    lineHeight: 1.3,
                  }}
                  dir="auto"
                >
                  {renderBilingualRuns(section.label)}
                </div>
              )}
              {section.textChunks.map((chunk, ci) => (
                <div
                  key={ci}
                  className={`${
                    section.preserveWhitespace || textOverflowPlan.isExplicitPage2
                      ? "whitespace-pre-wrap"
                      : "whitespace-pre-line"
                  } leading-relaxed text-slate-800`}
                  style={{ fontSize: `${termsPt}pt`, lineHeight: 1.5 }}
                  dir="auto"
                >
                  {renderBilingualRuns(chunk)}
                </div>
              ))}
            </div>
          ))}
        </div>

        {/* Signatures on last continuation page */}
        {textContinuationPageInfo.showSignatures && (
          <>
            {/* Company Signature */}
            {sigEl && (
              <div
                className="absolute flex flex-col items-center justify-between text-center select-none overflow-visible"
                style={{
                  left: `${sigEl.x}mm`,
                  top: `${sigAreaTop}mm`,
                  width: `${sigEl.width}mm`,
                  height: `${sigH}mm`,
                  backgroundColor: sigEl.backgroundColor || "#FFFFFF",
                  border: `1px solid ${sigEl.borderColor || colors.border}`,
                  borderRadius: `${sigEl.borderRadius ?? 4}px`,
                  padding: sigEl.padding !== undefined ? `${sigEl.padding}mm` : "2mm 2.5mm",
                  boxSizing: "border-box",
                }}
              >
                <div className="font-bold uppercase tracking-wider text-slate-800" style={{ color: colors.primary, fontSize: "8pt", lineHeight: 1.2 }}>
                  {sigEl.customText || "COMPANY AUTHORIZED SIGNATURE"}
                </div>
                <div className="relative w-full flex-1 flex items-center justify-center overflow-hidden my-1 min-h-[14mm]">
                  {brand.assets.signature ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={brand.assets.signature} alt="Authorized Signature" className="max-h-full max-w-full object-contain" style={{ width: "auto", height: "auto" }} />
                  ) : (
                    <div className="w-28 border-b-2 border-slate-300" />
                  )}
                </div>
                <div
                  data-signature-label="true"
                  className="w-full border-t border-slate-300 pt-1 text-slate-800 font-semibold whitespace-nowrap text-center"
                  style={{ fontSize: "7.0pt", lineHeight: 1.2, alignSelf: "flex-start", minWidth: "max-content" }}
                >
                  For, {brand.legal_name || brand.name}
                </div>
              </div>
            )}

            {/* Company Stamp */}
            {stampEl && (
              <div
                className="absolute flex flex-col items-center justify-between text-center select-none overflow-hidden p-1.5"
                style={{
                  left: `${stampEl.x}mm`,
                  top: `${sigAreaTop}mm`,
                  width: `${stampEl.width}mm`,
                  height: `${sigH}mm`,
                  backgroundColor: stampEl.backgroundColor,
                  border: stampEl.borderWidth ? `${stampEl.borderWidth}px solid ${stampEl.borderColor || colors.border}` : undefined,
                  borderRadius: stampEl.borderRadius ? `${stampEl.borderRadius}px` : undefined,
                  opacity: stampEl.opacity ?? 1,
                }}
              >
                {stampEl.customText && (
                  <div className="font-bold uppercase tracking-wider" style={{ color: colors.primary, fontSize: "8pt" }}>
                    {stampEl.customText}
                  </div>
                )}
                <div className="relative w-full flex-1 flex items-center justify-center overflow-hidden">
                  {brand.assets.stamp ? (
                    <Image
                      src={brand.assets.stamp}
                      alt="Official Company Stamp"
                      width={80}
                      height={80}
                      className="max-h-full max-w-full"
                      style={{ width: "auto", height: "auto", objectFit: stampEl.imageFit || "contain" }}
                      unoptimized
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-full border border-dashed border-slate-300 flex items-center justify-center text-[8px] text-slate-400 text-center p-1">
                      Official Stamp
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {/* Footer */}
        {footerEl && (
          <div
            data-document-footer="true"
            className="absolute flex items-center overflow-visible"
            style={{
              left: `${footerEl.x}mm`,
              top: `${footerY}mm`,
              width: `${footerEl.width}mm`,
              minHeight: `${footerH}mm`,
              height: "auto",
              padding: "2.5mm 2mm 2mm 2mm",
              backgroundColor: footerEl.backgroundColor || "transparent",
              borderTop: `1px solid ${footerEl.borderColor || colors.border || "#CBD5E1"}`,
              borderRight: "none",
              borderBottom: "none",
              borderLeft: "none",
              borderRadius: "0px",
              color: footerEl.color || colors.footerText || "#334155",
              fontSize: "7.0pt",
              lineHeight: 1.35,
              opacity: footerEl.opacity ?? 1,
            }}
          >
            <span className="flex-1 text-left leading-[1.35]">
              {textOverflowPlan.isExplicitPage2 ? `REF: ${data.document_number}  •  ` : ""}
              {footerEl.customText ? replaceTokens(footerEl.customText) : (
                <>
                  <span>{brand.legal_name || brand.name}</span>
                  {brand.phone && (
                    <span>
                      {" "}&bull;{" "}
                      {getCompanyPhoneSegments(brand.phone).map((seg, i, arr) => (
                        <React.Fragment key={i}>
                          <span className="whitespace-nowrap">
                            {seg.label ? `${seg.label} ${seg.number}` : seg.number}
                          </span>
                          {i < arr.length - 1 && " / "}
                        </React.Fragment>
                      ))}
                    </span>
                  )}
                </>
              )}
            </span>
            <span className="text-right font-semibold shrink-0 whitespace-nowrap" style={{ fontSize: "6.5pt" }}>Page {textContinuationPageInfo.pageNumber} of {textOverflowPlan.totalDocumentPages}</span>
          </div>
        )}
      </div>
    );
  }

  // A4 dimensions: 210mm x 297mm (or 297mm x 210mm in landscape)
  return (
    <div
      ref={pageContainerRef}
      data-doc-type={layout.documentType}
      data-designer-preview={isDesignerPreview ? "true" : undefined}
      data-orientation={layout.page.orientation || "portrait"}
      data-print-mode={printSettings.colorMode}
      data-print-contrast={printSettings.borderContrast}
      data-document-filename={autoPdfFilename}
      data-document-title={autoPdfTitle}
      className={`dynamic-document-page print-a4-sheet relative box-border select-none overflow-hidden bg-white shadow-2xl transition-all ${
        isDesignerPreview ? "cursor-default" : ""
      }`}
      style={{
        width: `${layout.page.widthMm}mm`,
        minHeight: `${layout.page.heightMm}mm`,
        height: `${layout.page.heightMm}mm`,
        transform: scale !== 1 ? `scale(${scale})` : undefined,
        transformOrigin: "top center",
        backgroundColor: layout.page.background || "#FFFFFF",
        color: colors.text || "#334155",
        fontFamily: "'Inter', 'Noto Sans Arabic', 'Segoe UI Arabic', Arial, Helvetica, sans-serif",
        // CSS Custom variables mapped from layout branding
        ["--doc-primary" as string]: colors.primary,
        ["--doc-accent" as string]: colors.accent,
        ["--doc-text" as string]: colors.text,
        ["--doc-muted" as string]: colors.muted,
        ["--doc-border" as string]: colors.border,
      }}
    >
      {/* Decorative Page Borders Layer (Vector SVG, Print-accurate) */}
      <PageDecorativeBorders
        layout={layout}
        isDesignerPreview={isDesignerPreview}
        elements={effectiveGeometry.elements}
      />
      {/* Dynamic Document Elements */}
      {/* Render all visible layout elements with dynamic flow-aware geometry */}
      {effectiveGeometry.elements
        .filter((elem) => {
          if (!elem.visible || elem.effectiveVisible === false) return false;
          return true;
        })
        .sort((a, b) => a.zIndex - b.zIndex)
        .map((elem) => {
          const isManual = (layout.layoutMode || "manual") === "manual";
          const isZone2Card = ["customer_info", "supplier_info", "project_info", "doc_meta"].includes(elem.type);
          const posX = (isDesignerPreview || isManual) ? elem.x : (elem.effectiveX ?? elem.x);
          const posY = isDesignerPreview
            ? elem.y
            : isManual
            ? (elem.isFollower || isZone2Card) && elem.effectiveY !== undefined
              ? elem.effectiveY
              : elem.y
            : (elem.effectiveY ?? elem.y);
          let width = (isDesignerPreview || isManual) ? elem.width : (elem.effectiveWidth ?? elem.width);
          // Prevent amount_in_words from touching/overlapping totals when both share the same row
          if (elem.type === "amount_in_words") {
            const totalsBeside = effectiveGeometry.elements.find(
              (other) =>
                other.type === "totals" &&
                other.visible &&
                other.effectiveVisible !== false &&
                Math.abs(((other.effectiveY ?? other.y) as number) - posY) <= 6
            );
            if (totalsBeside) {
              const totalsX = (isDesignerPreview || isManual)
                ? totalsBeside.x
                : (totalsBeside.effectiveX ?? totalsBeside.x);
              if (totalsX > posX + 30 && posX + width > totalsX - 3) {
                width = Math.max(30, totalsX - posX - 3);
              }
            }
          }
          const height = isDesignerPreview
            ? elem.height
            : isManual
            ? ((isZone2Card || (layout.documentType === "quotation" && elem.isFollower)) && elem.effectiveHeight !== undefined
                ? elem.effectiveHeight
                : elem.height)
            : (elem.effectiveHeight ?? elem.height);

          return (
            <div
              key={elem.id}
              data-element-id={elem.id}
              data-element-type={elem.type}
              data-base-top={`${posY}mm`}
              data-base-height={
                elem.type === "line_items" ||
                ["company_name_en", "company_name_ar", "company_address"].includes(elem.type)
                  ? "auto"
                  : `${height}mm`
              }
              className={`absolute ${isDesignerPreview ? "pointer-events-none" : ""}`}
              style={{
                left: `${posX}mm`,
                top: `${posY}mm`,
                width: `${width}mm`,
                height:
                  elem.type === "line_items"
                    ? "auto"
                    : ["company_name_en", "company_name_ar", "company_address"].includes(elem.type)
                    ? "auto"
                    : `${height}mm`,
                minHeight:
                  ["company_name_en", "company_name_ar", "company_address"].includes(elem.type)
                    ? `${height}mm`
                    : undefined,
                zIndex: elem.zIndex,
              }}
            >
              {renderElementContent(elem)}
            </div>
          );
        })}
    </div>
  );
}

export default memo(DynamicDocumentRenderer);
