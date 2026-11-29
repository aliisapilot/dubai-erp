"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  X, Share2, Printer, ZoomIn, ZoomOut, Scan, ExternalLink,
  Loader2, Check, AlertCircle, Download, Pencil
} from "lucide-react";
import Link from "next/link";
import { MobilePortalDocument, shareDocument } from "@/lib/mobilePortalTypes";
import {
  fetchDocumentForPdf,
  getAuthorizedMobileDocumentUrl,
  logDocumentAccess,
} from "@/lib/mobilePortalService";
import { CompanyDocInfo } from "@/components/documents/DocHeader";
import { getDocumentPreviewScale } from "@/lib/documentPreview";
import { generateDocumentPdfFilename } from "@/lib/documentFilename";
import { deliverPdfBlob, exportDocumentToPdf } from "@/lib/exportDocumentPdf";
import CanonicalPdfPreview, { CanonicalPdfReadyInfo, hashDocumentDomHtml } from "@/components/documents/CanonicalPdfPreview";

// Template imports
import TaxInvoiceTemplate, { TaxInvoiceData } from "@/components/documents/TaxInvoiceTemplate";
import QuotationTemplate, { QuotationData } from "@/components/documents/QuotationTemplate";
import ProformaInvoiceTemplate, { ProformaInvoiceData } from "@/components/documents/ProformaInvoiceTemplate";
import DeliveryNoteTemplate, { DeliveryNoteData } from "@/components/documents/DeliveryNoteTemplate";
import PurchaseOrderTemplate, { PurchaseOrderData } from "@/components/documents/PurchaseOrderTemplate";
import SupplierBillTemplate, { SupplierBillData } from "@/components/documents/SupplierBillTemplate";
import ChequePrintTemplate from "@/components/cheques/ChequePrintTemplate";
import { ChequeRecord } from "@/lib/chequeTypes";

interface MobilePdfModalProps {
  document: MobilePortalDocument;
  company: CompanyDocInfo | null;
  onClose: () => void;
  initialAction?: "download" | "share" | "print" | null;
}

export default function MobilePdfModal({ document, company, onClose, initialAction = null }: MobilePdfModalProps) {
  const [fullDoc, setFullDoc] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [scale, setScale] = useState(0.45);
  const [docBaseWidth, setDocBaseWidth] = useState(794);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [sharedNotice, setSharedNotice] = useState(false);
  const [exportingAction, setExportingAction] = useState<"download" | "share" | "print" | null>(null);
  const [iosFallbackUrl, setIosFallbackUrl] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [isPreviewUpdating, setIsPreviewUpdating] = useState(true);
  const [exportError, setExportError] = useState<{
    message: string;
    action: "download" | "share" | "print";
  } | null>(null);
  const pageRef = useRef<HTMLDivElement | null>(null);
  const previewSurfaceRef = useRef<HTMLDivElement>(null);
  const readyPdfRef = useRef<CanonicalPdfReadyInfo | null>(null);
  const initialActionTriggeredRef = useRef(false);

  const computedFile = useMemo(() => {
    const rec = (fullDoc || {}) as Record<string, unknown>;
    const partyName =
      (rec.customer_name as string | undefined) ||
      (rec.supplier_name as string | undefined) ||
      document.partyName ||
      "Customer";
    const docNum =
      (rec.invoice_number as string | undefined) ||
      (rec.quotation_number as string | undefined) ||
      (rec.proforma_number as string | undefined) ||
      (rec.delivery_number as string | undefined) ||
      (rec.delivery_note_number as string | undefined) ||
      (rec.po_number as string | undefined) ||
      (rec.purchase_order_number as string | undefined) ||
      (rec.bill_number as string | undefined) ||
      document.documentNumber;

    return generateDocumentPdfFilename({
      docType: document.category,
      docNumber: docNum,
      partyName,
      customerName: rec.customer_name as string | undefined,
      supplierName: rec.supplier_name as string | undefined,
      projectName: (rec.custom_project_name || rec.project_name) as string | undefined,
      scopeOfWork: rec.scope_of_work as string | undefined,
      subject: rec.subject as string | undefined,
      workDescription: rec.work_description as string | undefined,
      notes: (rec.notes as string | undefined) || document.notes,
      items: Array.isArray(rec.items) ? (rec.items as Array<{ description?: string | null }>) : undefined,
      date:
        (rec.invoice_date as string | undefined) ||
        (rec.quotation_date as string | undefined) ||
        (rec.proforma_date as string | undefined) ||
        (rec.delivery_date as string | undefined) ||
        (rec.po_date as string | undefined) ||
        (rec.order_date as string | undefined) ||
        (rec.bill_date as string | undefined) ||
        document.date,
    });
  }, [fullDoc, document]);

  const editHref = useMemo(() => {
    switch (document.category) {
      case "tax_invoice":
        return `/tax-invoices?edit=${encodeURIComponent(document.id)}`;
      case "quotation":
        return `/quotations?edit=${encodeURIComponent(document.id)}`;
      case "proforma":
        return `/proforma-invoices?edit=${encodeURIComponent(document.id)}`;
      case "delivery_note":
        return `/delivery-notes?edit=${encodeURIComponent(document.id)}`;
      case "purchase_order":
        return `/purchase-orders?edit=${encodeURIComponent(document.id)}`;
      default:
        return null;
    }
  }, [document]);

  const fitToWidth = useCallback((targetWidth = docBaseWidth) => {
    const availableWidth = (previewSurfaceRef.current?.clientWidth || window.innerWidth) - 24;
    setScale(getDocumentPreviewScale(availableWidth, targetWidth, 0.92));
  }, [docBaseWidth]);

  useEffect(() => {
    fitToWidth(docBaseWidth);
    const onResize = () => fitToWidth(docBaseWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [docBaseWidth, fitToWidth]);

  useEffect(() => {
    const previousOverflow = globalThis.document.body.style.overflow;
    globalThis.document.body.style.overflow = "hidden";
    const handleKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", handleKey);
    return () => {
      globalThis.document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [onClose]);

  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      setLoading(true);
      setError("");
      try {
        if (document.category === "company_file") {
          const url = await getAuthorizedMobileDocumentUrl(document);
          if (isMounted) setFileUrl(url);
          return;
        }

        const data = await fetchDocumentForPdf(document.category, document.id);
        if (!data) throw new Error("This document is not available for preview.");
        if (isMounted) {
          setFullDoc(data);
          // Log access
          void logDocumentAccess({
            documentType: document.category,
            documentId: document.id,
            documentRef: document.documentNumber,
            action: "preview_pdf",
          });
        }
      } catch (err) {
        console.error("Failed to load document for PDF preview:", err);
        if (isMounted) setError(err instanceof Error ? err.message : "The document could not be opened.");
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadData();
    return () => {
      isMounted = false;
    };
  }, [document]);

  const runServerPdfAction = useCallback(async (action: "download" | "share" | "print") => {
    if (!pageRef.current) return;
    setExportingAction(action);
    setIosFallbackUrl(null);
    setInfoNotice(null);
    setExportError(null);
    try {
      const scope = pageRef.current;
      const currentHash = hashDocumentDomHtml(scope.innerHTML || "");
      const ready = readyPdfRef.current;
      const canReuseReadyBlob =
        Boolean(ready) &&
        !isPreviewUpdating &&
        Boolean(currentHash) &&
        ready!.domHash === currentHash &&
        ready!.filename === computedFile.filename;

      const res = canReuseReadyBlob
        ? await deliverPdfBlob({
            blob: ready!.blob,
            filename: ready!.filename,
            action,
          })
        : await exportDocumentToPdf({
            filename: computedFile.filename,
            scopeElement: scope,
            action,
          });

      if (res.method === "ios-fallback" && res.fallbackUrl) {
        setIosFallbackUrl(res.fallbackUrl);
      } else if (action === "print" && res.fallbackUrl) {
        setIosFallbackUrl(res.fallbackUrl);
      } else if (action === "share" && res.method === "download") {
        setInfoNotice(`Downloaded "${res.filename}" — attach this PDF to share.`);
      }

      if (action === "share" && res.method === "share" && !res.cancelled) {
        setSharedNotice(true);
        setTimeout(() => setSharedNotice(false), 2500);
      }
      if (action !== "print" && !res.cancelled) {
        void logDocumentAccess({
          documentType: document.category,
          documentId: document.id,
          documentRef: document.documentNumber,
          action,
        });
      }
    } catch (err) {
      console.error(`Mobile PDF ${action} failed:`, err);
      setExportError({
        message: err instanceof Error ? err.message : "Failed to generate PDF from server renderer.",
        action,
      });
    } finally {
      setExportingAction(null);
    }
  }, [computedFile.filename, document.category, document.id, document.documentNumber, isPreviewUpdating]);

  async function handleNativeShare() {
    if (document.category !== "company_file") {
      await runServerPdfAction("share");
      return;
    }

    const res = await shareDocument({
      title: computedFile.title,
      text: `${document.categoryLabel} ${document.documentNumber} for ${document.partyName} (Dubai ERP).`,
      url: window.location.href,
    });

    if (res.shared) {
      setSharedNotice(true);
      setTimeout(() => setSharedNotice(false), 2500);
      void logDocumentAccess({
        documentType: document.category,
        documentId: document.id,
        documentRef: document.documentNumber,
        action: "share",
      });
    }
  }

  async function handleDownloadPdf() {
    if (document.category === "company_file" && fileUrl) {
      const a = globalThis.document.createElement("a");
      a.href = fileUrl;
      a.download = computedFile.filename;
      a.rel = "noopener";
      a.click();
      return;
    }
    await runServerPdfAction("download");
  }

  function renderDocumentTemplate() {
    if (!fullDoc) return null;

    switch (document.category) {
      case "tax_invoice":
        return <TaxInvoiceTemplate invoice={fullDoc as TaxInvoiceData} company={company} />;
      case "quotation":
        return <QuotationTemplate quotation={fullDoc as QuotationData} company={company} />;
      case "proforma":
        return <ProformaInvoiceTemplate proforma={fullDoc as ProformaInvoiceData} company={company} />;
      case "delivery_note":
        return <DeliveryNoteTemplate deliveryNote={fullDoc as DeliveryNoteData} company={company} />;
      case "purchase_order":
        return <PurchaseOrderTemplate po={fullDoc as PurchaseOrderData} company={company} />;
      case "supplier_bill":
        return <SupplierBillTemplate bill={fullDoc as SupplierBillData} company={company} />;
      case "cheque":
        return <ChequePrintTemplate mode="voucher" cheque={fullDoc as ChequeRecord} company={company} />;
      default:
        return (
          <div className="p-8 text-center text-slate-800">
            Preview not available for this file type.
          </div>
        );
    }
  }

  return (
    <div
      className="mobile-pdf-modal print-modal-container fixed inset-0 z-50 flex h-[100dvh] flex-col bg-slate-950 text-white pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${document.documentNumber}`}
      data-document-filename={computedFile.filename}
      data-document-title={computedFile.title}
    >
      {/* Top Controls Bar */}
      <header className="flex shrink-0 items-center justify-between gap-1.5 border-b border-slate-800 bg-slate-900 px-2 py-2 pt-[calc(0.5rem+env(safe-area-inset-top))] sm:px-4">
        <div className="flex items-center gap-1.5 min-w-0 flex-1 pr-1">
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-300 hover:bg-slate-800 hover:text-white"
            aria-label="Close preview"
          >
            <X size={20} />
          </button>
          <div className="min-w-0 flex-1">
            <span className="font-mono font-bold text-xs text-white block truncate">
              {document.documentNumber}
            </span>
            <span className="text-[10px] text-slate-400 block truncate">
              {(fullDoc as { customer_name?: string; supplier_name?: string } | null)?.customer_name ||
                (fullDoc as { supplier_name?: string } | null)?.supplier_name ||
                document.partyName}
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1 shrink-0">
          {editHref && (
            <Link
              href={editHref}
              onClick={onClose}
              className="flex h-11 items-center gap-1 rounded-xl border border-amber-500/40 bg-amber-500/15 px-2.5 text-xs font-bold text-amber-300 hover:bg-amber-500/25"
              title="Edit Document"
            >
              <Pencil size={14} />
              <span className="hidden min-[400px]:inline">Edit</span>
            </Link>
          )}

          {/* Fit / Zoom controls */}
          {document.category !== "company_file" && <button
            type="button"
            onClick={() => setScale((s) => Math.max(0.35, s - 0.08))}
            className="hidden h-11 w-11 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white sm:flex"
            title="Zoom Out"
          >
            <ZoomOut size={16} />
          </button>}
          {document.category !== "company_file" && <span className="hidden w-9 text-center font-mono text-[10px] text-slate-400 sm:block">
            {Math.round(scale * 100)}%
          </span>}
          {document.category !== "company_file" && <button
            type="button"
            onClick={() => setScale((s) => Math.min(1.0, s + 0.08))}
            className="hidden h-11 w-11 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white sm:flex"
            title="Zoom In"
          >
            <ZoomIn size={16} />
          </button>}

          {document.category !== "company_file" && <button
            type="button"
            onClick={() => fitToWidth(docBaseWidth)}
            className="hidden min-[380px]:flex h-11 w-10 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white"
            aria-label="Fit page to width"
            title="Fit page to width"
          >
            <Scan size={16} />
          </button>}

          {/* Download A4 PDF */}
          <button
            type="button"
            disabled={loading || exportingAction !== null}
            onClick={() => void handleDownloadPdf()}
            className="flex min-h-11 items-center gap-1 rounded-xl bg-blue-600 px-2.5 sm:px-3 text-xs font-bold text-white shadow-xs disabled:opacity-50"
            title={`Download ${computedFile.filename}`}
          >
            {exportingAction === "download" ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
            <span className="hidden min-[360px]:inline">PDF</span>
          </button>

          {/* Native File Share */}
          <button
            type="button"
            disabled={loading || exportingAction !== null}
            onClick={() => void handleNativeShare()}
            className="flex min-h-11 items-center gap-1 rounded-xl bg-emerald-600 px-2.5 sm:px-3 text-xs font-bold text-white shadow-xs disabled:opacity-50"
            title="Share or Save to Files"
          >
            {exportingAction === "share" ? (
              <Loader2 size={14} className="animate-spin" />
            ) : sharedNotice ? (
              <Check size={14} />
            ) : (
              <Share2 size={14} />
            )}
            <span className="hidden sm:inline">Share</span>
          </button>

          {/* Print */}
          <button
            type="button"
            disabled={loading || exportingAction !== null}
            onClick={async () => {
              if (document.category === "company_file" && fileUrl) {
                window.open(fileUrl, "_blank", "noopener");
                return;
              }
              await runServerPdfAction("print");
            }}
            className="flex h-11 w-10 sm:w-11 items-center justify-center rounded-xl text-slate-200 hover:bg-slate-800 hover:text-white disabled:opacity-50"
            aria-label="Print or save as PDF"
            title="Print or open PDF"
          >
            {exportingAction === "print" ? <Loader2 size={16} className="animate-spin" /> : <Printer size={16} />}
          </button>
        </div>
      </header>
      {exportError && (
        <div className="flex items-center justify-between gap-2 border-b border-rose-500/40 bg-rose-950/95 px-3 py-2 text-xs text-rose-100">
          <span className="min-w-0 flex-1">{exportError.message}</span>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => void runServerPdfAction(exportError.action)}
              className="rounded-lg bg-rose-600 px-3 py-1 font-bold text-white hover:bg-rose-500"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => setExportError(null)}
              className="p-1 text-rose-300 hover:text-white"
              aria-label="Dismiss error"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}
      {infoNotice && (
        <div className="flex items-center justify-between gap-2 border-b border-blue-500/40 bg-blue-950/90 px-3 py-2 text-xs text-blue-100">
          <span className="truncate">{infoNotice}</span>
          <button
            type="button"
            onClick={() => setInfoNotice(null)}
            className="p-1 text-blue-300 hover:text-white"
            aria-label="Dismiss notice"
          >
            <X size={14} />
          </button>
        </div>
      )}
      {iosFallbackUrl && (
        <div className="flex items-center justify-between gap-2 border-b border-blue-500/40 bg-blue-950/90 px-3 py-2 text-xs text-blue-100">
          <span className="truncate">Tap Open PDF, then Share → Save to Files ({computedFile.filename})</span>
          <a
            href={iosFallbackUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 rounded-lg bg-blue-600 px-3 py-1 font-bold text-white"
          >
            Open PDF
          </a>
        </div>
      )}

      {/* Main Preview Surface with Responsive Scale Container */}
      <div ref={previewSurfaceRef} className="mobile-pdf-print-surface flex flex-1 items-start justify-center overflow-auto bg-slate-900/60 p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] custom-scrollbar sm:p-4">
        {loading ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-400 py-20">
            <Loader2 className="animate-spin text-emerald-400 mb-2" size={26} />
            <p className="text-xs">Rendering Document PDF...</p>
          </div>
        ) : error ? (
          <div className="mx-auto mt-16 max-w-sm rounded-2xl border border-rose-900/60 bg-rose-950/30 p-6 text-center">
            <AlertCircle className="mx-auto mb-3 text-rose-400" size={30} />
            <p className="text-sm font-bold text-white">Unable to open document</p>
            <p className="mt-1 text-xs leading-5 text-slate-300">{error}</p>
          </div>
        ) : document.category === "company_file" && fileUrl ? (
          <div className="flex h-full w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-white">
            <iframe src={fileUrl} title={document.documentNumber} className="min-h-0 flex-1 border-0" />
            <a href={fileUrl} target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center justify-center gap-2 border-t border-slate-200 bg-white px-4 text-sm font-bold text-emerald-700">
              <ExternalLink size={16} /> Open full PDF in device viewer
            </a>
          </div>
        ) : (
          <CanonicalPdfPreview
            filename={computedFile.filename}
            revisionKey={`${document.category}|${document.id}|${computedFile.filename}|${Boolean(fullDoc)}`}
            scale={scale}
            debounceMs={80}
            onScopeElement={(el) => {
              pageRef.current = el;
            }}
            onUpdatingChange={setIsPreviewUpdating}
            onPdfReady={(info) => {
              readyPdfRef.current = info;
              const nextW = info.isLandscape ? 1123 : 794;
              setDocBaseWidth((prev) => (prev === nextW ? prev : nextW));
              if (initialAction && !initialActionTriggeredRef.current) {
                initialActionTriggeredRef.current = true;
                void deliverPdfBlob({
                  blob: info.blob,
                  filename: info.filename,
                  action: initialAction,
                }).then((res) => {
                  if (res.method === "ios-fallback" && res.fallbackUrl) {
                    setIosFallbackUrl(res.fallbackUrl);
                  } else if (initialAction === "print" && res.fallbackUrl) {
                    setIosFallbackUrl(res.fallbackUrl);
                  } else if (initialAction === "share" && res.method === "download") {
                    setInfoNotice(`Downloaded "${res.filename}" — attach this PDF to share.`);
                  } else if (initialAction === "share" && res.method === "share" && !res.cancelled) {
                    setSharedNotice(true);
                    setTimeout(() => setSharedNotice(false), 2500);
                  }
                  if (initialAction !== "print" && !res.cancelled) {
                    void logDocumentAccess({
                      documentType: document.category,
                      documentId: document.id,
                      documentRef: document.documentNumber,
                      action: initialAction,
                    });
                  }
                });
              }
            }}
          >
            {renderDocumentTemplate()}
          </CanonicalPdfPreview>
        )}
      </div>
    </div>
  );
}
