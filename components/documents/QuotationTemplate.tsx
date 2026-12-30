"use client";
import { usePersistedDocumentDesign, DesignLoadState } from "./usePersistedDocumentDesign";

import DynamicDocumentRenderer, { getDocumentPageCount, MockDocumentData } from "./DynamicDocumentRenderer";

import React from "react";
import DocHeader, { CompanyDocInfo } from "./DocHeader";
import DocFooter from "./DocFooter";
import DocSignatureArea from "./DocSignatureArea";
import { numberToWordsEnglish, numberToWordsArabic } from "@/lib/amountInWords";
import { fmtAED, fmtDate } from "@/lib/helpers";
import { stripCustomPartyTags } from "@/lib/documentCustomer";

import DocumentContainer from "./DocumentContainer";
import { getBrandConfig, getCompanyPhoneSegments } from "@/lib/brandConfig";
import type { QuotationClausesState } from "@/lib/quotationClauses";
import { getTickedSectionsByPlacement, isPaymentTermsSectionOnPage2 } from "@/lib/quotationClauses";
import QuotationClausesBlock from "./QuotationClausesBlock";

export type QuotationLineItem = {
  id?: string;
  description: string;
  quantity: number;
  unit?: string | null;
  unit_price: number;
  discount_percent?: number;
  discount_pct?: number;
  discount_amount?: number;
  taxable_amount?: number;
  vat_rate: number;
  vat_amount: number;
  line_total: number;
};

export type QuotationData = {
  id?: string;
  quotation_number: string;
  quotation_date: string;
  expiry_date?: string | null;
  customer_name: string;
  customer_trn?: string | null;
  customer_address?: string | null;
  contact_person?: string | null;
  contact_number?: string | null;
  contact_email?: string | null;
  project_name?: string | null;
  project_number?: string | null;
  subject?: string | null;
  custom_headline?: string | null;
  custom_text?: string | null;
  custom_section_on_page_2?: boolean | null;
  terms_on_page_2?: boolean | null;
  notes_on_page_2?: boolean | null;
  clauses_snapshot?: QuotationClausesState | null;
  scope_of_work?: string | null;
  price_validity?: string | null;
  supply_time?: string | null;
  delivery_terms?: string | null;
  payment_terms?: string | null;
  terms?: string | null;
  terms_conditions?: string | null;
  notes?: string | null;
  status?: string | null;
  subtotal: number;
  vat_amount: number;
  total_amount: number;
  items: QuotationLineItem[];
};

type QuotationProps = {
  company: CompanyDocInfo | null;
  quotation: QuotationData;
  onClose?: () => void;
};

export default function QuotationTemplate({
  company,
  quotation,
  onClose,
}: QuotationProps) {
  const design = usePersistedDocumentDesign(company?.id, 'quotation');
  const customLayout = design.layout;
  if (!design.ready) return <DesignLoadState error={design.error} retry={design.retry} />;

  const resolvedPaymentTerms =
    stripCustomPartyTags(quotation.payment_terms || quotation.terms || quotation.terms_conditions) || undefined;
  const paymentTermsLines = resolvedPaymentTerms
    ? resolvedPaymentTerms
        .split(/\r?\n/)
        .map((t) => t.trim().replace(/^[-•*➢]\s*/, "").replace(/^\*$/, "").trim())
        .filter((t) => Boolean(t) && t !== "No additional remarks.")
    : [];
  const resolvedNotes = stripCustomPartyTags(quotation.notes) || undefined;
  const resolvedCustomHeadline =
    stripCustomPartyTags(quotation.custom_headline || quotation.subject) || undefined;
  const resolvedCustomText = stripCustomPartyTags(quotation.custom_text) || undefined;
  const resolvedSupplyTime = quotation.supply_time?.trim() || undefined;
  const rawTermsCond = stripCustomPartyTags(quotation.terms_conditions || quotation.terms) || undefined;
  const resolvedTermsCond =
    rawTermsCond && rawTermsCond !== resolvedPaymentTerms ? rawTermsCond : undefined;
  const customSectionOnPage2 = Boolean(quotation.custom_section_on_page_2);
  const termsOnPage2 = Boolean(
    quotation.terms_on_page_2 || quotation.clauses_snapshot?.includeTermsOnPage2
  );
  const notesOnPage2 = Boolean(
    quotation.notes_on_page_2 || quotation.clauses_snapshot?.includeNotesOnPage2
  );
  const page1ClauseSections = getTickedSectionsByPlacement(
    quotation.clauses_snapshot,
    "page1",
    { excludePaymentTermsSync: true }
  );
  const page2ClauseSections = getTickedSectionsByPlacement(quotation.clauses_snapshot, "page2");
  const ptMovedToPage2 = isPaymentTermsSectionOnPage2(quotation.clauses_snapshot);
  const moveCustomToPage2 = customSectionOnPage2 && Boolean(resolvedCustomHeadline || resolvedCustomText);
  const moveTermsToPage2 = termsOnPage2 && Boolean(resolvedTermsCond);
  const moveNotesToPage2 = notesOnPage2 && Boolean(resolvedNotes && resolvedNotes !== resolvedPaymentTerms);
  const hasFallbackPage2 =
    moveCustomToPage2 || moveTermsToPage2 || moveNotesToPage2 || page2ClauseSections.length > 0;
  const sanitizedCompany = company
    ? {
        ...company,
        bank_name: company.bank_name
          ? company.bank_name.replace(/\bMushreq\s+Bank\s+PSC\b/gi, "Mashreq Bank PSC")
          : company.bank_name,
      }
    : company;

  const rendererData: MockDocumentData = {
    document_number: quotation.quotation_number,
    document_date: quotation.quotation_date,
    due_date: quotation.expiry_date || undefined,
    status: quotation.status || undefined,
    customer_name: quotation.customer_name,
    customer_trn: quotation.customer_trn || undefined,
    customer_address: quotation.customer_address || undefined,
    contact_person: quotation.contact_person || undefined,
    contact_number: quotation.contact_number || undefined,
    contact_email: quotation.contact_email || undefined,
    project_name: quotation.project_name || undefined,
    project_number: quotation.project_number || undefined,
    scope_of_work: quotation.scope_of_work || undefined,
    supply_time: resolvedSupplyTime,
    custom_headline: resolvedCustomHeadline,
    custom_text: resolvedCustomText,
    custom_section_on_page_2: customSectionOnPage2,
    terms_on_page_2: termsOnPage2,
    notes_on_page_2: notesOnPage2,
    clauses_snapshot: quotation.clauses_snapshot || null,
    items: quotation.items.map((it) => ({
      description: it.description,
      quantity: it.quantity,
      unit: it.unit || "Nos",
      unit_price: it.unit_price,
      discount: it.discount_pct || it.discount_percent || 0,
      vat_rate: it.vat_rate,
      vat_amount: it.vat_amount,
      line_total: it.line_total,
    })),
    subtotal: quotation.subtotal,
    vat_amount: quotation.vat_amount,
    total_amount: quotation.total_amount,
    payment_terms: resolvedPaymentTerms,
    terms_conditions: resolvedTermsCond,
    notes: resolvedNotes && resolvedNotes !== resolvedPaymentTerms ? resolvedNotes : undefined,
  };
  const totalPages = customLayout
    ? getDocumentPageCount(customLayout, rendererData.items.length, rendererData.items, rendererData)
    : hasFallbackPage2
    ? 2
    : 1;
  const effectiveTitle =
    customLayout?.numberingConfig?.customTitle ||
    customLayout?.elements?.find((e) => e.type === "doc_title")?.customText ||
    "QUOTATION";
  const effectiveTitleAr =
    customLayout?.numberingConfig?.customTitleAr ||
    "عرض أسعار";

  return (
    <DocumentContainer
      docTypeLabel={effectiveTitle}
      docNumber={quotation.quotation_number}
      status={quotation.status}
      onClose={onClose}
      company={company ?? undefined}
      noPadding={Boolean(customLayout)}
      showWatermark={!customLayout}
      totalPages={totalPages}
      hideControls={true}
      partyName={quotation.customer_name}
      documentDate={quotation.quotation_date}
    >
      {customLayout ? (
        <div className="flex flex-col gap-6 print:gap-0">
          {Array.from({ length: totalPages }, (_, index) => (
            <DynamicDocumentRenderer
              key={index}
              layout={customLayout}
              company={sanitizedCompany}
              data={rendererData}
              isDesignerPreview={false}
              scale={1}
              pageNumber={index + 1}
              totalPages={totalPages}
            />
          ))}
        </div>
      ) : (
        <>
      <DocHeader
          company={company}
          docTitle={effectiveTitle}
          arabicTitle={effectiveTitleAr}
          docNumber={quotation.quotation_number}
          docDate={quotation.quotation_date}
        />

        {/* Customer & Document Information */}
        <div className="grid grid-cols-2 gap-[4mm] mt-3 mb-[4.5mm] text-[8.9pt]">
          <div className="rounded border border-slate-300 bg-slate-50/60 px-[4mm] py-[3.5mm]">
            <div className="font-bold text-slate-900 uppercase text-[8.2pt] mb-1.5 border-b border-slate-300 pb-[5px] flex justify-between items-center leading-[1.2]">
              <span>Client Details (بيانات العميل):</span>
              <span className="text-slate-500 font-semibold leading-none">Buyer</span>
            </div>
            <div className="space-y-0.5 leading-[1.28] text-slate-800">
              <div className="text-[9.4pt] font-bold text-slate-900">{quotation.customer_name}</div>
              {quotation.customer_trn && (
                <div>
                  <span className="text-slate-500">TRN:</span>{" "}
                  <span className="font-bold text-slate-900 tabular-nums">{quotation.customer_trn}</span>
                </div>
              )}
              {quotation.customer_address && (
                <div><span className="text-slate-500">Address:</span> {quotation.customer_address}</div>
              )}
              {quotation.contact_person && (
                <div>
                  <span className="text-slate-500">Attn:</span> {quotation.contact_person}
                  {quotation.contact_number ? ` (${quotation.contact_number})` : ""}
                </div>
              )}
              {quotation.contact_email && (
                <div><span className="text-slate-500">Email:</span> {quotation.contact_email}</div>
              )}
            </div>
          </div>

          <div className="rounded border border-slate-300 bg-slate-50/60 px-[4mm] py-[3.5mm]">
            <div className="font-bold text-slate-900 uppercase text-[8.2pt] mb-1.5 border-b border-slate-300 pb-[5px] flex justify-between items-center leading-[1.2]">
              <span>Document Reference (البيانات):</span>
              <span className="text-blue-700 font-bold leading-none tabular-nums">{quotation.quotation_number}</span>
            </div>
            <div className="grid grid-cols-2 gap-x-2 gap-y-1 leading-[1.28] text-slate-800">
              <div>
                <span className="text-slate-500">Date: </span>
                <span className="font-semibold text-slate-900">{fmtDate(quotation.quotation_date)}</span>
              </div>
              <div>
                <span className="text-slate-500">Valid Until: </span>
                <span className="font-semibold text-slate-900">{quotation.price_validity || (quotation.expiry_date ? fmtDate(quotation.expiry_date) : "30 Days")}</span>
              </div>
              {resolvedSupplyTime && (
                <div className="col-span-2">
                  <span className="text-slate-500">Supply / Operation Time: </span>
                  <span className="font-semibold text-slate-900">{resolvedSupplyTime}</span>
                </div>
              )}
              {quotation.project_number && (
                <div className="col-span-2 mt-0.5 pt-1 border-t border-slate-200/80">
                  <span className="text-slate-500">Project / Job: </span>
                  <span className="font-bold text-slate-900">{quotation.project_number} {quotation.project_name ? `— ${quotation.project_name}` : ""}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Subject / Scope / Custom Headline & Text */}
        {((!moveCustomToPage2 && (resolvedCustomHeadline || resolvedCustomText)) || quotation.scope_of_work) && (
          <div className="mb-3 rounded border border-slate-200 bg-slate-50/30 p-2.5 text-xs text-slate-700 space-y-1">
            {!moveCustomToPage2 && resolvedCustomHeadline && <div className="font-bold text-slate-900">{resolvedCustomHeadline}</div>}
            {!moveCustomToPage2 && resolvedCustomText && <div className="whitespace-pre-wrap">{resolvedCustomText}</div>}
            {quotation.scope_of_work && <div><span className="font-semibold text-slate-900">Scope of Work:</span> {quotation.scope_of_work}</div>}
          </div>
        )}

        {/* Items Table */}
        <div className="my-3 overflow-hidden rounded-md border border-slate-300">
          <table className="w-full text-[8.5pt] text-left border-collapse" style={{ tableLayout: "fixed" }}>
            <thead className="bg-slate-900 text-white font-semibold">
              <tr>
                <th className="py-2 px-1 text-center align-middle w-[4%] whitespace-nowrap">#</th>
                <th className="py-2 px-2 text-left align-middle w-[46%]">Item Description / <span dir="rtl" className="font-arabic">البيان</span></th>
                <th className="py-2 px-1 text-center align-middle w-[8%] whitespace-nowrap">Qty</th>
                <th className="py-2 px-1 text-center align-middle w-[7%] whitespace-nowrap">Unit</th>
                <th className="py-2 px-1 text-center align-middle w-[11%] whitespace-nowrap">Rate (AED)</th>
                <th className="py-2 px-1 text-center align-middle w-[10%] whitespace-nowrap">VAT (5%)</th>
                <th className="py-2 px-1 text-center align-middle w-[14%] whitespace-nowrap">Total (AED)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300 bg-white">
              {quotation.items.map((item, idx) => (
                <tr key={idx} className={idx % 2 === 1 ? "bg-slate-50/70" : "bg-white"}>
                  <td className="py-2 px-1 text-center align-middle text-[8.8pt] text-slate-800 tabular-nums">{idx + 1}</td>
                  <td className="py-2 px-2 text-left align-middle text-[8.5pt] leading-[1.3] text-slate-800 whitespace-pre-wrap">{item.description}</td>
                  <td className="py-2 px-1 text-center align-middle text-[8.8pt] text-slate-800 tabular-nums">{item.quantity}</td>
                  <td className="py-2 px-1 text-center align-middle text-[8.8pt] text-slate-800">{item.unit || "Nos"}</td>
                  <td className="py-2 px-1 text-center align-middle text-[8.8pt] text-slate-800 tabular-nums">{Number(item.unit_price).toFixed(2)}</td>
                  <td className="py-2 px-1 text-center align-middle text-[8.8pt] text-slate-800 tabular-nums">{Number(item.vat_amount).toFixed(2)}</td>
                  <td className="py-2 px-1 text-center align-middle text-[9.2pt] font-bold text-slate-900 tabular-nums whitespace-nowrap">{Number(item.line_total).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Calculations & Words */}
        <div className="grid grid-cols-12 gap-4 my-4">
          <div className="col-span-7 space-y-2 text-xs">
            <div className="rounded border border-slate-200 bg-slate-50/50 p-3 space-y-1.5">
              <div className="font-bold text-slate-900">Amount in Words:</div>
              <div className="text-slate-900 italic font-semibold">{numberToWordsEnglish(quotation.total_amount)}</div>
              <div className="text-slate-900 font-arabic text-right dir-rtl font-semibold text-[13px] pt-1 border-t border-slate-200/60">
                {numberToWordsArabic(quotation.total_amount)}
              </div>
            </div>

            {((!ptMovedToPage2 && paymentTermsLines.length > 0) ||
              page1ClauseSections.length > 0 ||
              (!moveTermsToPage2 && resolvedTermsCond)) && (
              <div className="rounded border border-slate-200 bg-slate-50/30 p-2.5 text-[11px] text-slate-800 space-y-1.5">
                {!ptMovedToPage2 && paymentTermsLines.length > 0 && (
                  <div>
                    <div className="font-bold text-slate-900 text-xs mb-1 flex items-center gap-1.5">
                      <span aria-hidden="true">➢</span>
                      <span className="underline underline-offset-2">Payment Terms:</span>
                    </div>
                    <ul className="list-disc pl-4 space-y-0.5 leading-snug">
                      {paymentTermsLines.map((line, i) => (
                        <li key={i} dir="auto">{line}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {page1ClauseSections.length > 0 && (
                  <QuotationClausesBlock
                    sections={page1ClauseSections}
                    globalStyle={quotation.clauses_snapshot?.globalStyle}
                    placement="page1"
                  />
                )}
                {!moveTermsToPage2 && resolvedTermsCond && (
                  <div className={(!ptMovedToPage2 && paymentTermsLines.length > 0) || page1ClauseSections.length > 0 ? "pt-1.5 border-t border-slate-200" : ""} dir="auto">
                    <span className="font-bold text-slate-900">Terms &amp; Conditions: </span>
                    <span className="whitespace-pre-wrap">{resolvedTermsCond}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="col-span-5">
            <div className="rounded border border-slate-200 overflow-hidden text-xs">
              <div className="flex justify-between py-2 px-3 bg-slate-50/60 border-b border-slate-200">
                <span className="text-slate-600">Subtotal (Excl. VAT):</span>
                <span className="font-mono font-semibold">{fmtAED(quotation.subtotal)}</span>
              </div>
              <div className="flex justify-between py-2 px-3 border-b border-slate-200">
                <span className="text-slate-600">VAT Total (5%):</span>
                <span className="font-mono font-semibold text-amber-700">{fmtAED(quotation.vat_amount)}</span>
              </div>
              <div className="flex justify-between py-2.5 px-3 bg-blue-50/60 border-b border-blue-200 font-bold text-slate-900 text-sm">
                <span>Total Offer (المجموع):</span>
                <span className="font-mono text-blue-900">{fmtAED(quotation.total_amount)}</span>
              </div>
            </div>
          </div>
        </div>

      <DocSignatureArea
        preparedByTitle="COMPANY AUTHORIZED SIGNATURE & STAMP"
        receivedByTitle="CLIENT ACKNOWLEDGEMENT"
        signatureSrc={company?.signature_url || undefined}
        stampSrc={company?.stamp_url || undefined}
        companyName={company?.legal_name || company?.name}
        clientName={quotation.customer_name}
        date={quotation.quotation_date}
      />

      <DocFooter company={sanitizedCompany} showBankDetails={true} />
      {hasFallbackPage2 && (
        <div
          className="mt-6 border-t border-slate-300 pt-5 space-y-4 text-xs text-slate-800"
          style={{ breakBefore: "page", pageBreakBefore: "always" }}
        >
          <div className="flex items-center justify-between rounded bg-slate-900 px-4 py-2.5 text-white">
            <div className="font-bold uppercase tracking-wider">
              {sanitizedCompany?.legal_name || sanitizedCompany?.name || "COMPANY"} • {effectiveTitle}
            </div>
            <div className="font-bold whitespace-nowrap">REF: {quotation.quotation_number}</div>
          </div>

          {quotation.clauses_snapshot?.page2Title?.trim() && (
            <div className="font-extrabold uppercase tracking-wide text-sm text-slate-900 border-b-2 border-slate-900 pb-1">
              {quotation.clauses_snapshot.page2Title.trim()}
            </div>
          )}

          {page2ClauseSections.length > 0 && (
            <QuotationClausesBlock
              sections={page2ClauseSections}
              globalStyle={quotation.clauses_snapshot?.globalStyle}
              placement="page2"
            />
          )}

          {moveCustomToPage2 && (
            <div className="rounded border border-slate-300 bg-white px-4 py-3.5 space-y-2">
              {resolvedCustomHeadline && (
                <div className="font-bold text-sm text-slate-900 underline underline-offset-4 border-b border-slate-200 pb-1">
                  {resolvedCustomHeadline}
                </div>
              )}
              {resolvedCustomText && (
                <div className="whitespace-pre-wrap leading-relaxed text-slate-800">{resolvedCustomText}</div>
              )}
            </div>
          )}

          {moveTermsToPage2 && resolvedTermsCond && (
            <div className="rounded border border-slate-300 bg-white px-4 py-3.5 space-y-2">
              <div className="font-bold text-sm text-slate-900 underline underline-offset-4 border-b border-slate-200 pb-1">
                Terms &amp; Conditions
              </div>
              <div className="whitespace-pre-wrap leading-relaxed text-slate-800">{resolvedTermsCond}</div>
            </div>
          )}

          {moveNotesToPage2 && resolvedNotes && (
            <div className="rounded border border-slate-300 bg-white px-4 py-3.5 space-y-2">
              <div className="font-bold text-sm text-slate-900 underline underline-offset-4 border-b border-slate-200 pb-1">
                Remarks / Notes
              </div>
              <div className="whitespace-pre-wrap leading-relaxed text-slate-800">{resolvedNotes}</div>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-slate-300 pt-[2.5mm] pb-[2mm] text-[7pt] leading-[1.35] text-slate-600 gap-2">
            <span>
              REF: {quotation.quotation_number} • {sanitizedCompany?.legal_name || sanitizedCompany?.name}
              {" "}•{" "}
              {getCompanyPhoneSegments(getBrandConfig(sanitizedCompany).phone).map((seg, i, arr) => (
                <React.Fragment key={i}>
                  <span className="whitespace-nowrap">
                    {seg.label ? `${seg.label} ${seg.number}` : seg.number}
                  </span>
                  {i < arr.length - 1 && " / "}
                </React.Fragment>
              ))}
            </span>
            <span className="font-semibold shrink-0 whitespace-nowrap">Page 2 of 2</span>
          </div>
        </div>
      )}
        </>
      )}
    </DocumentContainer>
  );
}
