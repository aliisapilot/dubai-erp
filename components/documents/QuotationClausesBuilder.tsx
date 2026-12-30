"use client";

import React, { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  Copy,
  IndentIncrease,
  IndentDecrease,
  RotateCcw,
  BookmarkPlus,
  Star,
  Pencil,
  Check,
  X,
  ClipboardPaste,
  SlidersHorizontal,
  Database,
  HardDrive,
} from "lucide-react";
import {
  BULLET_STYLE_OPTIONS,
  DENSITY_OPTIONS,
  DEFAULT_GLOBAL_CLAUSE_STYLE,
  ClauseBulletStyle,
  ClauseDensity,
  ClauseStyleConfig,
  QuotationClauseItem,
  QuotationClausePreset,
  QuotationClauseSection,
  QuotationClausesState,
  LibraryStorageSource,
  cloneClausesState,
  createClauseId,
  createStarterClausesState,
  formatClauseItemText,
  splitBulkClauseLines,
} from "@/lib/quotationClauses";

interface QuotationClausesBuilderProps {
  value: QuotationClausesState;
  onChange: (next: QuotationClausesState, paymentSyncInfo?: { prev: QuotationClauseItem[]; next: QuotationClauseItem[] }) => void;
  presets: QuotationClausePreset[];
  defaultPresetId?: string | null;
  storageSource: LibraryStorageSource;
  disabled?: boolean;
  onSaveNewPreset: (name: string, clauses: QuotationClausesState) => Promise<void> | void;
  onUpdatePreset: (presetId: string, clauses: QuotationClausesState) => Promise<void> | void;
  onRenamePreset: (presetId: string, newName: string) => Promise<void> | void;
  onDeletePreset: (presetId: string) => Promise<void> | void;
  onSetDefaultPreset: (presetId: string | null) => Promise<void> | void;
  onResetFactoryDefaults: () => Promise<void> | void;
}

export default function QuotationClausesBuilder({
  value,
  onChange,
  presets,
  defaultPresetId,
  storageSource,
  disabled = false,
  onSaveNewPreset,
  onUpdatePreset,
  onRenamePreset,
  onDeletePreset,
  onSetDefaultPreset,
  onResetFactoryDefaults,
}: QuotationClausesBuilderProps) {
  const [expanded, setExpanded] = useState(false);
  const [showStylePanel, setShowStylePanel] = useState(false);
  const [openSectionStyles, setOpenSectionStyles] = useState<Record<string, boolean>>({});
  const [bulkPasteOpen, setBulkPasteOpen] = useState<Record<string, boolean>>({});
  const [bulkPasteText, setBulkPasteText] = useState<Record<string, string>>({});
  const [deletedSectionUndo, setDeletedSectionUndo] = useState<{
    section: QuotationClauseSection;
    index: number;
  } | null>(null);

  // Preset UI state
  const [selectedPresetId, setSelectedPresetId] = useState<string>("");
  const [isNamingNewPreset, setIsNamingNewPreset] = useState(false);
  const [newPresetName, setNewPresetName] = useState("");
  const [isRenamingPreset, setIsRenamingPreset] = useState(false);
  const [renamePresetValue, setRenamePresetValue] = useState("");

  const totalTicked = value.sections.reduce(
    (sum, s) => sum + s.items.filter((i) => i.checked && formatClauseItemText(i)).length,
    0
  );
  const page2Ticked = value.sections
    .filter((s) => s.placement === "page2")
    .reduce((sum, s) => sum + s.items.filter((i) => i.checked && formatClauseItemText(i)).length, 0);

  const updateSections = (
    updater: (sections: QuotationClauseSection[]) => QuotationClauseSection[],
    syncPayment = false
  ) => {
    const prevPt = value.sections.find((s) => s.isPaymentTermsSync)?.items || [];
    const nextSections = updater(value.sections);
    const nextPt = nextSections.find((s) => s.isPaymentTermsSync)?.items || [];
    onChange(
      { ...value, sections: nextSections },
      syncPayment ? { prev: prevPt, next: nextPt } : undefined
    );
  };

  const handleGlobalStylePatch = (patch: Partial<ClauseStyleConfig>) => {
    onChange({
      ...value,
      globalStyle: { ...DEFAULT_GLOBAL_CLAUSE_STYLE, ...value.globalStyle, ...patch },
    });
  };

  const handleSelectAll = () => {
    updateSections(
      (secs) =>
        secs.map((s) => ({
          ...s,
          items: s.items.map((it) => ({ ...it, checked: true })),
        })),
      true
    );
  };

  const handleClearAll = () => {
    updateSections(
      (secs) =>
        secs.map((s) => ({
          ...s,
          items: s.items.map((it) => ({ ...it, checked: false })),
        })),
      true
    );
  };

  const handleMoveAllPlacement = (placement: "page1" | "page2") => {
    updateSections((secs) =>
      secs.map((s) => {
        if (placement === "page2") {
          const hasTicked = s.items.some((i) => i.checked);
          return hasTicked ? { ...s, placement: "page2" } : s;
        }
        return { ...s, placement: "page1" };
      })
    );
  };

  const handleResetStarter = () => {
    if (!window.confirm("Reset all clause sections & items back to the factory starter list (all unticked)?")) {
      return;
    }
    const prevPt = value.sections.find((s) => s.isPaymentTermsSync)?.items || [];
    const starter = createStarterClausesState();
    const nextPt = starter.sections.find((s) => s.isPaymentTermsSync)?.items || [];
    onChange(starter, { prev: prevPt, next: nextPt });
    setSelectedPresetId("");
  };

  const handleAddSection = () => {
    const newSec: QuotationClauseSection = {
      id: createClauseId("sec"),
      title: "New Section",
      placement: "page1",
      items: [{ id: createClauseId("it"), label: "", text: "", checked: true, indent: 0 }],
    };
    updateSections((secs) => [...secs, newSec]);
  };

  const handleDuplicateSection = (idx: number) => {
    updateSections((secs) => {
      const src = secs[idx];
      const dup: QuotationClauseSection = {
        ...src,
        id: createClauseId("sec"),
        title: `${src.title} (Copy)`,
        isPaymentTermsSync: false,
        style: src.style ? { ...src.style } : undefined,
        items: src.items.map((it) => ({ ...it, id: createClauseId("it") })),
      };
      const copy = [...secs];
      copy.splice(idx + 1, 0, dup);
      return copy;
    });
  };

  const handleDeleteSection = (idx: number) => {
    const target = value.sections[idx];
    if (!target) return;
    if (!window.confirm(`Delete section "${target.title}"? You can undo immediately.`)) return;
    setDeletedSectionUndo({ section: target, index: idx });
    updateSections((secs) => secs.filter((_, i) => i !== idx), Boolean(target.isPaymentTermsSync));
  };

  const handleUndoDeleteSection = () => {
    if (!deletedSectionUndo) return;
    updateSections((secs) => {
      const copy = [...secs];
      const insertAt = Math.min(deletedSectionUndo.index, copy.length);
      copy.splice(insertAt, 0, deletedSectionUndo.section);
      return copy;
    }, Boolean(deletedSectionUndo.section.isPaymentTermsSync));
    setDeletedSectionUndo(null);
  };

  const handleMoveSection = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= value.sections.length) return;
    updateSections((secs) => {
      const copy = [...secs];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const handleSectionToggleAll = (secId: string, checked: boolean) => {
    const sec = value.sections.find((s) => s.id === secId);
    updateSections(
      (secs) =>
        secs.map((s) =>
          s.id !== secId ? s : { ...s, items: s.items.map((it) => ({ ...it, checked })) }
        ),
      Boolean(sec?.isPaymentTermsSync)
    );
  };

  const handleSectionPatch = (secId: string, patch: Partial<QuotationClauseSection>) => {
    updateSections((secs) => secs.map((s) => (s.id === secId ? { ...s, ...patch } : s)));
  };

  const handleSectionStylePatch = (secId: string, patch: Partial<ClauseStyleConfig> | null) => {
    updateSections((secs) =>
      secs.map((s) =>
        s.id !== secId
          ? s
          : { ...s, style: patch === null ? undefined : { ...(s.style || {}), ...patch } }
      )
    );
  };

  const handleItemPatch = (secId: string, itemId: string, patch: Partial<QuotationClauseItem>) => {
    const sec = value.sections.find((s) => s.id === secId);
    updateSections(
      (secs) =>
        secs.map((s) =>
          s.id !== secId
            ? s
            : { ...s, items: s.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)) }
        ),
      Boolean(sec?.isPaymentTermsSync)
    );
  };

  const handleAddItem = (secId: string) => {
    const sec = value.sections.find((s) => s.id === secId);
    updateSections(
      (secs) =>
        secs.map((s) =>
          s.id !== secId
            ? s
            : {
                ...s,
                items: [
                  ...s.items,
                  { id: createClauseId("it"), label: "", text: "", checked: true, indent: 0 },
                ],
              }
        ),
      Boolean(sec?.isPaymentTermsSync)
    );
  };

  const handleDuplicateItem = (secId: string, itemIdx: number) => {
    const sec = value.sections.find((s) => s.id === secId);
    updateSections(
      (secs) =>
        secs.map((s) => {
          if (s.id !== secId) return s;
          const src = s.items[itemIdx];
          const copy = [...s.items];
          copy.splice(itemIdx + 1, 0, { ...src, id: createClauseId("it") });
          return { ...s, items: copy };
        }),
      Boolean(sec?.isPaymentTermsSync)
    );
  };

  const handleDeleteItem = (secId: string, itemId: string) => {
    const sec = value.sections.find((s) => s.id === secId);
    updateSections(
      (secs) =>
        secs.map((s) =>
          s.id !== secId ? s : { ...s, items: s.items.filter((it) => it.id !== itemId) }
        ),
      Boolean(sec?.isPaymentTermsSync)
    );
  };

  const handleMoveItem = (secId: string, itemIdx: number, dir: -1 | 1) => {
    updateSections((secs) =>
      secs.map((s) => {
        if (s.id !== secId) return s;
        const target = itemIdx + dir;
        if (target < 0 || target >= s.items.length) return s;
        const copy = [...s.items];
        const [moved] = copy.splice(itemIdx, 1);
        copy.splice(target, 0, moved);
        return { ...s, items: copy };
      })
    );
  };

  const handleApplyBulkPaste = (secId: string) => {
    const raw = bulkPasteText[secId] || "";
    const parsed = splitBulkClauseLines(raw);
    if (parsed.length === 0) return;
    const sec = value.sections.find((s) => s.id === secId);
    updateSections(
      (secs) =>
        secs.map((s) =>
          s.id !== secId
            ? s
            : {
                ...s,
                items: [
                  ...s.items,
                  ...parsed.map((line) => ({
                    id: createClauseId("it"),
                    label: "",
                    text: line,
                    checked: true,
                    indent: 0 as const,
                  })),
                ],
              }
        ),
      Boolean(sec?.isPaymentTermsSync)
    );
    setBulkPasteText((prev) => ({ ...prev, [secId]: "" }));
    setBulkPasteOpen((prev) => ({ ...prev, [secId]: false }));
  };

  const activePreset = presets.find((p) => p.id === selectedPresetId) || null;

  const handleLoadPreset = (presetId: string) => {
    setSelectedPresetId(presetId);
    const found = presets.find((p) => p.id === presetId);
    if (!found) return;
    const prevPt = value.sections.find((s) => s.isPaymentTermsSync)?.items || [];
    const cloned = cloneClausesState(found.clauses);
    const nextPt = cloned.sections.find((s) => s.isPaymentTermsSync)?.items || [];
    onChange(cloned, { prev: prevPt, next: nextPt });
  };

  const handleConfirmSaveNewPreset = async () => {
    const trimmed = newPresetName.trim();
    if (!trimmed) return;
    await onSaveNewPreset(trimmed, cloneClausesState(value));
    setNewPresetName("");
    setIsNamingNewPreset(false);
  };

  const handleConfirmRenamePreset = async () => {
    if (!activePreset || !renamePresetValue.trim()) return;
    await onRenamePreset(activePreset.id, renamePresetValue.trim());
    setIsRenamingPreset(false);
  };

  return (
    <div className="rounded-xl border border-slate-700/80 bg-slate-950/70 overflow-hidden">
      {/* Collapsible Header */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between gap-2 px-4 py-3 text-left bg-slate-900/90 hover:bg-slate-800/80 transition cursor-pointer"
      >
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
            Quotation Clauses &amp; Terms Builder
          </span>
          <span className="rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-200">
            {totalTicked} ticked
          </span>
          {page2Ticked > 0 && (
            <span className="rounded-full border border-amber-400/50 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
              {page2Ticked} on Page 2
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
              storageSource === "supabase"
                ? "border border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                : "border border-sky-500/35 bg-sky-500/10 text-sky-300"
            }`}
            title={
              storageSource === "supabase"
                ? "Reusable library synced with Supabase company_quotation_settings"
                : "Reusable library stored in browser localStorage fallback (migration not yet applied)"
            }
          >
            {storageSource === "supabase" ? <Database size={10} /> : <HardDrive size={10} />}
            <span>{storageSource === "supabase" ? "Cloud Synced" : "Local Library"}</span>
          </span>
        </div>
        <span className="text-slate-300 shrink-0">
          {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </span>
      </button>

      {expanded && (
        <div className="p-3.5 space-y-3 border-t border-slate-800">
          {/* Top Action Toolbar */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={disabled}
              onClick={handleSelectAll}
              className="rounded-md border border-slate-600 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-100 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
            >
              Select All
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={handleClearAll}
              className="rounded-md border border-slate-600 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-100 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
            >
              Clear All
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => handleMoveAllPlacement("page2")}
              className="rounded-md border border-amber-500/45 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25 disabled:opacity-40 cursor-pointer"
            >
              Move all ticked → Page 2
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => handleMoveAllPlacement("page1")}
              className="rounded-md border border-slate-600 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
            >
              Move all → Page 1
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => setShowStylePanel((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                showStylePanel
                  ? "border-amber-400 bg-amber-500/20 text-amber-200"
                  : "border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700"
              }`}
            >
              <SlidersHorizontal size={11} />
              <span>Styles &amp; Page 2</span>
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={handleResetStarter}
              className="ml-auto inline-flex items-center gap-1 rounded-md border border-slate-600 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:text-white hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <RotateCcw size={11} />
              <span>Reset Starter Items</span>
            </button>
          </div>

          {/* Named Presets Bar */}
          <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
                Presets:
              </span>
              <select
                value={selectedPresetId}
                onChange={(e) => handleLoadPreset(e.target.value)}
                disabled={disabled}
                className="flex-1 min-w-[160px] rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-white focus:border-amber-400 focus:outline-none"
              >
                <option value="">— Load Saved Preset —</option>
                {presets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.id === defaultPresetId ? `★ ${p.name} (Default)` : p.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  setIsNamingNewPreset(true);
                  setIsRenamingPreset(false);
                }}
                className="inline-flex items-center gap-1 rounded-md border border-emerald-500/45 bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40 cursor-pointer"
              >
                <BookmarkPlus size={12} />
                <span>Save New</span>
              </button>

              {activePreset && (
                <>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onUpdatePreset(activePreset.id, cloneClausesState(value))}
                    className="rounded-md border border-slate-600 bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-100 hover:bg-slate-700 cursor-pointer"
                  >
                    Update
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setRenamePresetValue(activePreset.name);
                      setIsRenamingPreset(true);
                      setIsNamingNewPreset(false);
                    }}
                    className="rounded-md border border-slate-600 bg-slate-800 p-1 text-slate-200 hover:bg-slate-700 cursor-pointer"
                    title="Rename Preset"
                  >
                    <Pencil size={12} />
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      onSetDefaultPreset(
                        activePreset.id === defaultPresetId ? null : activePreset.id
                      )
                    }
                    className={`rounded-md border p-1 cursor-pointer ${
                      activePreset.id === defaultPresetId
                        ? "border-amber-400 bg-amber-500/20 text-amber-300"
                        : "border-slate-600 bg-slate-800 text-slate-300 hover:text-amber-300"
                    }`}
                    title={
                      activePreset.id === defaultPresetId
                        ? "Remove Default"
                        : "Set as Default for New Quotations"
                    }
                  >
                    <Star size={12} />
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      if (window.confirm(`Delete preset "${activePreset.name}"?`)) {
                        onDeletePreset(activePreset.id);
                        setSelectedPresetId("");
                      }
                    }}
                    className="rounded-md border border-rose-500/45 bg-rose-500/15 p-1 text-rose-200 hover:bg-rose-500/25 cursor-pointer"
                    title="Delete Preset"
                  >
                    <Trash2 size={12} />
                  </button>
                </>
              )}

              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  if (window.confirm("Reset company presets & spec snippets back to factory defaults?")) {
                    onResetFactoryDefaults();
                    setSelectedPresetId("");
                  }
                }}
                className="rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-[10px] font-medium text-slate-400 hover:text-slate-100 cursor-pointer"
                title="Reset Company Library to Factory Defaults"
              >
                Factory Reset
              </button>
            </div>

            {isNamingNewPreset && (
              <div className="flex items-center gap-1.5 pt-1">
                <input
                  type="text"
                  value={newPresetName}
                  onChange={(e) => setNewPresetName(e.target.value)}
                  placeholder='e.g. "Shade Structure Standard" or "Rental Tent"'
                  className="flex-1 rounded-md border border-slate-600 bg-slate-800 px-2.5 py-1 text-xs text-white focus:border-amber-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleConfirmSaveNewPreset}
                  className="rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-500 cursor-pointer"
                >
                  <Check size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsNamingNewPreset(false)}
                  className="rounded-md bg-slate-700 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-600 cursor-pointer"
                >
                  <X size={13} />
                </button>
              </div>
            )}

            {isRenamingPreset && activePreset && (
              <div className="flex items-center gap-1.5 pt-1">
                <input
                  type="text"
                  value={renamePresetValue}
                  onChange={(e) => setRenamePresetValue(e.target.value)}
                  className="flex-1 rounded-md border border-slate-600 bg-slate-800 px-2.5 py-1 text-xs text-white focus:border-amber-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleConfirmRenamePreset}
                  className="rounded-md bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setIsRenamingPreset(false)}
                  className="rounded-md bg-slate-700 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          {/* Global Style & Page 2 Settings Panel */}
          {showStylePanel && (
            <div className="rounded-lg border border-amber-500/30 bg-slate-900/90 p-3 space-y-2.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Heading Style</div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1 text-[11px] text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={value.globalStyle.headingBold}
                        onChange={(e) => handleGlobalStylePatch({ headingBold: e.target.checked })}
                        className="accent-amber-400"
                      />
                      Bold
                    </label>
                    <label className="inline-flex items-center gap-1 text-[11px] text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={value.globalStyle.headingUnderline}
                        onChange={(e) => handleGlobalStylePatch({ headingUnderline: e.target.checked })}
                        className="accent-amber-400"
                      />
                      Underline
                    </label>
                    <label className="inline-flex items-center gap-1 text-[11px] text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={value.globalStyle.headingVisible}
                        onChange={(e) => handleGlobalStylePatch({ headingVisible: e.target.checked })}
                        className="accent-amber-400"
                      />
                      Show
                    </label>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Heading Color</div>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={value.globalStyle.headingColor || "#0f172a"}
                      onChange={(e) => handleGlobalStylePatch({ headingColor: e.target.value })}
                      className="h-6 w-8 rounded border border-slate-600 bg-slate-800 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => handleGlobalStylePatch({ headingColor: "" })}
                      className="text-[10px] text-slate-300 underline hover:text-white cursor-pointer"
                    >
                      Use doc color
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">Bullet</div>
                    <select
                      value={value.globalStyle.bulletStyle}
                      onChange={(e) =>
                        handleGlobalStylePatch({ bulletStyle: e.target.value as ClauseBulletStyle })
                      }
                      className="w-full rounded border border-slate-700 bg-slate-800 px-1.5 py-1 text-[11px] text-white"
                    >
                      {BULLET_STYLE_OPTIONS.map((b) => (
                        <option key={b.value} value={b.value}>
                          {b.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">Density</div>
                    <select
                      value={value.globalStyle.density}
                      onChange={(e) =>
                        handleGlobalStylePatch({ density: e.target.value as ClauseDensity })
                      }
                      className="w-full rounded border border-slate-700 bg-slate-800 px-1.5 py-1 text-[11px] text-white"
                    >
                      {DENSITY_OPTIONS.map((d) => (
                        <option key={d.value} value={d.value}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-end">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Page 2 Section Title (Optional)
                  </label>
                  <input
                    type="text"
                    value={value.page2Title || ""}
                    onChange={(e) => onChange({ ...value, page2Title: e.target.value })}
                    placeholder="e.g. Terms, Exclusions & Schedule"
                    className="w-full rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3 pb-1">
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(value.includeTermsOnPage2)}
                      onChange={(e) =>
                        onChange({ ...value, includeTermsOnPage2: e.target.checked })
                      }
                      className="accent-amber-400"
                    />
                    Include Terms &amp; Conditions on Page 2
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(value.includeNotesOnPage2)}
                      onChange={(e) =>
                        onChange({ ...value, includeNotesOnPage2: e.target.checked })
                      }
                      className="accent-amber-400"
                    />
                    Include Notes on Page 2
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* Undo Deleted Section Toast */}
          {deletedSectionUndo && (
            <div className="flex items-center justify-between rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-200">
              <span>Deleted section &ldquo;{deletedSectionUndo.section.title}&rdquo;.</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleUndoDeleteSection}
                  className="font-bold underline hover:text-white cursor-pointer"
                >
                  Undo
                </button>
                <button
                  type="button"
                  onClick={() => setDeletedSectionUndo(null)}
                  className="text-slate-300 hover:text-white cursor-pointer"
                >
                  <X size={13} />
                </button>
              </div>
            </div>
          )}

          {/* Sections List */}
          <div className="space-y-2.5">
            {value.sections.map((sec, sIdx) => {
              const allChecked = sec.items.length > 0 && sec.items.every((it) => it.checked);
              const checkedCount = sec.items.filter((it) => it.checked).length;
              const styleOpen = Boolean(openSectionStyles[sec.id]);
              const bulkOpen = Boolean(bulkPasteOpen[sec.id]);

              return (
                <div
                  key={sec.id}
                  className="rounded-lg border border-slate-700/90 bg-slate-900/75 p-2.5 space-y-2"
                >
                  {/* Section Header Row */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={allChecked}
                      onChange={(e) => handleSectionToggleAll(sec.id, e.target.checked)}
                      disabled={disabled}
                      className="h-3.5 w-3.5 accent-amber-400 cursor-pointer shrink-0"
                      title={`Select/deselect all items in ${sec.title}`}
                    />
                    <input
                      type="text"
                      value={sec.title}
                      onChange={(e) => handleSectionPatch(sec.id, { title: e.target.value })}
                      disabled={disabled}
                      className="flex-1 min-w-[130px] rounded border border-slate-700 bg-slate-800 px-2 py-1 text-xs font-bold text-white focus:border-amber-400 focus:outline-none"
                    />
                    <span className="text-[10px] text-slate-400 shrink-0">
                      {checkedCount}/{sec.items.length}
                    </span>

                    {/* Per-section Page 1 / Page 2 Toggle */}
                    <div className="flex rounded-md border border-slate-700 overflow-hidden shrink-0">
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => handleSectionPatch(sec.id, { placement: "page1" })}
                        className={`px-2 py-0.5 text-[10px] font-semibold cursor-pointer ${
                          sec.placement === "page1"
                            ? "bg-slate-200 text-slate-900"
                            : "bg-slate-800 text-slate-400 hover:text-white"
                        }`}
                      >
                        Page 1
                      </button>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => handleSectionPatch(sec.id, { placement: "page2" })}
                        className={`px-2 py-0.5 text-[10px] font-semibold cursor-pointer ${
                          sec.placement === "page2"
                            ? "bg-amber-400 text-slate-950"
                            : "bg-slate-800 text-slate-400 hover:text-white"
                        }`}
                      >
                        Page 2
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() =>
                        setOpenSectionStyles((p) => ({ ...p, [sec.id]: !p[sec.id] }))
                      }
                      className={`rounded border p-1 cursor-pointer ${
                        styleOpen || sec.style
                          ? "border-amber-400/70 bg-amber-500/15 text-amber-200"
                          : "border-slate-700 bg-slate-800 text-slate-300 hover:text-white"
                      }`}
                      title="Section style override"
                    >
                      <SlidersHorizontal size={12} />
                    </button>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => setBulkPasteOpen((p) => ({ ...p, [sec.id]: !p[sec.id] }))}
                      className={`inline-flex items-center gap-0.5 rounded border px-1.5 py-0.5 text-[10px] font-semibold cursor-pointer ${
                        bulkOpen
                          ? "border-amber-400 bg-amber-500/20 text-amber-200"
                          : "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                      }`}
                      title="Bulk paste multi-line items"
                    >
                      <ClipboardPaste size={11} />
                      <span>Bulk</span>
                    </button>
                    <button
                      type="button"
                      disabled={disabled || sIdx === 0}
                      onClick={() => handleMoveSection(sIdx, -1)}
                      className="rounded border border-slate-700 bg-slate-800 p-1 text-slate-200 hover:bg-slate-700 disabled:opacity-30 cursor-pointer"
                      title="Move section up"
                    >
                      <ChevronUp size={12} />
                    </button>
                    <button
                      type="button"
                      disabled={disabled || sIdx === value.sections.length - 1}
                      onClick={() => handleMoveSection(sIdx, 1)}
                      className="rounded border border-slate-700 bg-slate-800 p-1 text-slate-200 hover:bg-slate-700 disabled:opacity-30 cursor-pointer"
                      title="Move section down"
                    >
                      <ChevronDown size={12} />
                    </button>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => handleDuplicateSection(sIdx)}
                      className="rounded border border-slate-700 bg-slate-800 p-1 text-slate-200 hover:bg-slate-700 cursor-pointer"
                      title="Duplicate section"
                    >
                      <Copy size={12} />
                    </button>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => handleDeleteSection(sIdx)}
                      className="rounded border border-rose-500/40 bg-rose-500/15 p-1 text-rose-200 hover:bg-rose-500/25 cursor-pointer"
                      title="Delete section"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>

                  {/* Per-Section Style Override Popover */}
                  {styleOpen && (
                    <div className="rounded border border-slate-700 bg-slate-950/90 p-2 flex flex-wrap items-center gap-2.5 text-[11px] text-slate-200">
                      <label className="inline-flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sec.style?.headingBold ?? value.globalStyle.headingBold}
                          onChange={(e) =>
                            handleSectionStylePatch(sec.id, { headingBold: e.target.checked })
                          }
                          className="accent-amber-400"
                        />
                        Bold
                      </label>
                      <label className="inline-flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sec.style?.headingUnderline ?? value.globalStyle.headingUnderline}
                          onChange={(e) =>
                            handleSectionStylePatch(sec.id, { headingUnderline: e.target.checked })
                          }
                          className="accent-amber-400"
                        />
                        Underline
                      </label>
                      <label className="inline-flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sec.style?.headingVisible ?? value.globalStyle.headingVisible}
                          onChange={(e) =>
                            handleSectionStylePatch(sec.id, { headingVisible: e.target.checked })
                          }
                          className="accent-amber-400"
                        />
                        Show Heading
                      </label>
                      <input
                        type="color"
                        value={sec.style?.headingColor || value.globalStyle.headingColor || "#0f172a"}
                        onChange={(e) =>
                          handleSectionStylePatch(sec.id, { headingColor: e.target.value })
                        }
                        className="h-5 w-7 rounded border border-slate-600 bg-slate-800 cursor-pointer"
                        title="Override heading color"
                      />
                      <select
                        value={sec.style?.bulletStyle ?? ""}
                        onChange={(e) =>
                          handleSectionStylePatch(sec.id, {
                            bulletStyle: e.target.value
                              ? (e.target.value as ClauseBulletStyle)
                              : undefined,
                          })
                        }
                        className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] text-white"
                      >
                        <option value="">Default bullet</option>
                        {BULLET_STYLE_OPTIONS.map((b) => (
                          <option key={b.value} value={b.value}>
                            {b.label}
                          </option>
                        ))}
                      </select>
                      <select
                        value={sec.style?.density ?? ""}
                        onChange={(e) =>
                          handleSectionStylePatch(sec.id, {
                            density: e.target.value ? (e.target.value as ClauseDensity) : undefined,
                          })
                        }
                        className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] text-white"
                      >
                        <option value="">Default density</option>
                        {DENSITY_OPTIONS.map((d) => (
                          <option key={d.value} value={d.value}>
                            {d.label}
                          </option>
                        ))}
                      </select>
                      {sec.style && (
                        <button
                          type="button"
                          onClick={() => handleSectionStylePatch(sec.id, null)}
                          className="ml-auto text-[10px] text-amber-300 underline hover:text-white cursor-pointer"
                        >
                          Clear override
                        </button>
                      )}
                    </div>
                  )}

                  {/* Bulk Paste Area */}
                  {bulkOpen && (
                    <div className="rounded border border-amber-500/30 bg-slate-950/90 p-2 space-y-1.5">
                      <textarea
                        rows={3}
                        value={bulkPasteText[sec.id] || ""}
                        onChange={(e) =>
                          setBulkPasteText((prev) => ({ ...prev, [sec.id]: e.target.value }))
                        }
                        placeholder="Paste multiple lines here — each line becomes a separate tickable clause..."
                        className="w-full rounded border border-slate-700 bg-slate-800 px-2 py-1.5 text-[11px] text-white focus:border-amber-400 focus:outline-none"
                      />
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setBulkPasteOpen((p) => ({ ...p, [sec.id]: false }))}
                          className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApplyBulkPaste(sec.id)}
                          className="rounded bg-amber-500 px-2.5 py-0.5 text-[10px] font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                        >
                          Add Pasted Lines
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Items List */}
                  <div className="space-y-1.5">
                    {sec.items.map((item, iIdx) => {
                      const isNested = (item.indent || 0) === 1;
                      return (
                        <div
                          key={item.id}
                          className={`flex items-center gap-1.5 ${isNested ? "pl-5" : ""}`}
                        >
                          <input
                            type="checkbox"
                            checked={item.checked}
                            onChange={(e) =>
                              handleItemPatch(sec.id, item.id, { checked: e.target.checked })
                            }
                            disabled={disabled}
                            className="h-3.5 w-3.5 accent-amber-400 shrink-0 cursor-pointer"
                          />
                          <input
                            type="text"
                            value={item.label || ""}
                            onChange={(e) =>
                              handleItemPatch(sec.id, item.id, { label: e.target.value })
                            }
                            disabled={disabled}
                            placeholder="Bold prefix"
                            className="w-28 shrink-0 rounded border border-slate-700/80 bg-slate-800/80 px-1.5 py-1 text-[11px] font-semibold text-amber-200 placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                          />
                          <input
                            type="text"
                            value={item.text}
                            onChange={(e) =>
                              handleItemPatch(sec.id, item.id, { text: e.target.value })
                            }
                            disabled={disabled}
                            placeholder="Clause body text..."
                            className="flex-1 min-w-0 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                          />
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              disabled={disabled}
                              onClick={() =>
                                handleItemPatch(sec.id, item.id, { indent: isNested ? 0 : 1 })
                              }
                              className="rounded border border-slate-700 bg-slate-800 p-1 text-slate-200 hover:bg-slate-700 cursor-pointer"
                              title={isNested ? "Outdent (top-level)" : "Indent (sub-bullet)"}
                            >
                              {isNested ? <IndentDecrease size={11} /> : <IndentIncrease size={11} />}
                            </button>
                            <button
                              type="button"
                              disabled={disabled || iIdx === 0}
                              onClick={() => handleMoveItem(sec.id, iIdx, -1)}
                              className="rounded border border-slate-700 bg-slate-800 p-1 text-slate-200 hover:bg-slate-700 disabled:opacity-30 cursor-pointer"
                              title="Move item up"
                            >
                              <ChevronUp size={11} />
                            </button>
                            <button
                              type="button"
                              disabled={disabled || iIdx === sec.items.length - 1}
                              onClick={() => handleMoveItem(sec.id, iIdx, 1)}
                              className="rounded border border-slate-700 bg-slate-800 p-1 text-slate-200 hover:bg-slate-700 disabled:opacity-30 cursor-pointer"
                              title="Move item down"
                            >
                              <ChevronDown size={11} />
                            </button>
                            <button
                              type="button"
                              disabled={disabled}
                              onClick={() => handleDuplicateItem(sec.id, iIdx)}
                              className="rounded border border-slate-700 bg-slate-800 p-1 text-slate-200 hover:bg-slate-700 cursor-pointer"
                              title="Duplicate item"
                            >
                              <Copy size={11} />
                            </button>
                            <button
                              type="button"
                              disabled={disabled}
                              onClick={() => handleDeleteItem(sec.id, item.id)}
                              className="rounded border border-rose-500/40 bg-rose-500/15 p-1 text-rose-200 hover:bg-rose-500/25 cursor-pointer"
                              title="Delete item"
                            >
                              <Trash2 size={11} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {!disabled && (
                    <button
                      type="button"
                      onClick={() => handleAddItem(sec.id)}
                      className="inline-flex items-center gap-1 rounded border border-dashed border-slate-600 px-2 py-0.5 text-[10px] font-semibold text-slate-300 hover:border-amber-400 hover:text-amber-200 cursor-pointer"
                    >
                      <Plus size={11} />
                      <span>Add Clause Line</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {!disabled && (
            <button
              type="button"
              onClick={handleAddSection}
              className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-amber-400/60 bg-amber-500/10 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 hover:text-white transition cursor-pointer"
            >
              <Plus size={13} />
              <span>Add Custom Section</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
