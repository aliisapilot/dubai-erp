"use client";

import React, { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  Copy,
  Pencil,
  Check,
  X,
  RotateCcw,
  Search,
  Sparkles,
} from "lucide-react";
import {
  SpecSnippet,
  createClauseId,
  createStarterSpecSnippets,
  descriptionContainsSnippet,
  insertSnippetIntoDescription,
  removeSnippetFromDescription,
} from "@/lib/quotationClauses";

interface SpecSnippetsPopoverProps {
  description: string;
  onDescriptionChange: (nextDescription: string) => void;
  snippets: SpecSnippet[];
  onSnippetsChange: (nextSnippets: SpecSnippet[]) => void;
  disabled?: boolean;
}

export default function SpecSnippetsPopover({
  description,
  onDescriptionChange,
  snippets,
  onSnippetsChange,
  disabled = false,
}: SpecSnippetsPopoverProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCategory, setEditCategory] = useState("");
  const [editText, setEditText] = useState("");
  const [adding, setAdding] = useState(false);
  const [newCategory, setNewCategory] = useState("");
  const [newText, setNewText] = useState("");

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const s of snippets) {
      if (s.category?.trim()) set.add(s.category.trim());
    }
    return ["All", ...Array.from(set)];
  }, [snippets]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return snippets.filter((s) => {
      if (activeCategory !== "All" && (s.category || "").trim() !== activeCategory) return false;
      if (!q) return true;
      return `${s.category || ""} ${s.text}`.toLowerCase().includes(q);
    });
  }, [snippets, search, activeCategory]);

  const activeCount = useMemo(
    () => snippets.filter((s) => descriptionContainsSnippet(description, s.text)).length,
    [snippets, description]
  );

  const handleToggleSnippet = (snippet: SpecSnippet) => {
    if (descriptionContainsSnippet(description, snippet.text)) {
      onDescriptionChange(removeSnippetFromDescription(description, snippet.text));
    } else {
      onDescriptionChange(insertSnippetIntoDescription(description, snippet.text));
    }
  };

  const handleAdd = () => {
    const text = newText.trim();
    if (!text) return;
    onSnippetsChange([
      ...snippets,
      { id: createClauseId("sn"), category: newCategory.trim() || undefined, text },
    ]);
    setNewCategory("");
    setNewText("");
    setAdding(false);
  };

  const handleStartEdit = (s: SpecSnippet) => {
    setEditingId(s.id);
    setEditCategory(s.category || "");
    setEditText(s.text);
  };

  const handleSaveEdit = () => {
    if (!editingId || !editText.trim()) return;
    onSnippetsChange(
      snippets.map((s) =>
        s.id !== editingId
          ? s
          : { ...s, category: editCategory.trim() || undefined, text: editText.trim() }
      )
    );
    setEditingId(null);
  };

  const handleMove = (id: string, dir: -1 | 1) => {
    const idx = snippets.findIndex((s) => s.id === id);
    const target = idx + dir;
    if (idx === -1 || target < 0 || target >= snippets.length) return;
    const copy = [...snippets];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    onSnippetsChange(copy);
  };

  const handleDuplicate = (id: string) => {
    const idx = snippets.findIndex((s) => s.id === id);
    if (idx === -1) return;
    const copy = [...snippets];
    copy.splice(idx + 1, 0, { ...copy[idx], id: createClauseId("sn") });
    onSnippetsChange(copy);
  };

  const handleDelete = (id: string) => {
    onSnippetsChange(snippets.filter((s) => s.id !== id));
  };

  const handleReset = () => {
    if (!window.confirm("Reset Spec Snippets library back to starter snippets?")) return;
    onSnippetsChange(createStarterSpecSnippets());
    setActiveCategory("All");
  };

  return (
    <div className="mt-1 font-sans">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={disabled}
        className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-amber-200 hover:border-amber-400/70 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
      >
        <Sparkles size={10} className="text-amber-400" />
        <span>Spec Snippets</span>
        {activeCount > 0 && (
          <span className="rounded bg-amber-500/25 px-1 text-[9px] text-amber-100">
            {activeCount}
          </span>
        )}
        {open ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
      </button>

      {open && (
        <div className="mt-1.5 rounded-lg border border-slate-700 bg-slate-950/95 p-2 space-y-2 text-[11px] shadow-xl">
          {/* Search & Category Filter */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="relative flex-1 min-w-[120px]">
              <Search size={11} className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search snippets..."
                className="w-full rounded border border-slate-700 bg-slate-800 pl-6 pr-2 py-1 text-[10px] text-white focus:border-amber-400 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setAdding((v) => !v)}
              className="inline-flex items-center gap-0.5 rounded border border-emerald-500/45 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
            >
              <Plus size={10} />
              <span>New</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-0.5 rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300 hover:text-white cursor-pointer"
              title="Reset Starter Snippets"
            >
              <RotateCcw size={10} />
            </button>
          </div>

          <div className="flex flex-wrap gap-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`rounded-full px-2 py-0.5 text-[9px] font-semibold cursor-pointer ${
                  activeCategory === cat
                    ? "bg-amber-400 text-slate-950"
                    : "border border-slate-700 bg-slate-800 text-slate-300 hover:text-white"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {adding && (
            <div className="rounded border border-emerald-500/35 bg-slate-900 p-2 space-y-1.5">
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  placeholder="Category (Steel, Fabric...)"
                  className="w-32 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[10px] text-white"
                />
                <input
                  type="text"
                  value={newText}
                  onChange={(e) => setNewText(e.target.value)}
                  placeholder="Snippet wording..."
                  className="flex-1 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[10px] text-white"
                />
              </div>
              <div className="flex justify-end gap-1">
                <button
                  type="button"
                  onClick={() => setAdding(false)}
                  className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleAdd}
                  className="rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white cursor-pointer"
                >
                  Add Snippet
                </button>
              </div>
            </div>
          )}

          {/* Snippet List */}
          <div className="max-h-56 overflow-y-auto space-y-1 pr-0.5">
            {filtered.length === 0 ? (
              <div className="text-[10px] text-slate-400 italic py-2 text-center">
                No matching snippets.
              </div>
            ) : (
              filtered.map((s) => {
                const isChecked = descriptionContainsSnippet(description, s.text);
                const isEditing = editingId === s.id;
                const realIdx = snippets.findIndex((x) => x.id === s.id);
                return (
                  <div
                    key={s.id}
                    className={`rounded border px-1.5 py-1 flex items-start gap-1.5 ${
                      isChecked
                        ? "border-amber-400/50 bg-amber-500/10"
                        : "border-slate-800 bg-slate-900/70"
                    }`}
                  >
                    {isEditing ? (
                      <div className="flex-1 space-y-1">
                        <div className="flex gap-1">
                          <input
                            type="text"
                            value={editCategory}
                            onChange={(e) => setEditCategory(e.target.value)}
                            placeholder="Category"
                            className="w-24 rounded border border-slate-600 bg-slate-800 px-1.5 py-0.5 text-[10px] text-white"
                          />
                          <input
                            type="text"
                            value={editText}
                            onChange={(e) => setEditText(e.target.value)}
                            className="flex-1 rounded border border-slate-600 bg-slate-800 px-1.5 py-0.5 text-[10px] text-white"
                          />
                        </div>
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            onClick={handleSaveEdit}
                            className="rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-slate-950 cursor-pointer"
                          >
                            <Check size={10} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] text-slate-200 cursor-pointer"
                          >
                            <X size={10} />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleSnippet(s)}
                          className="mt-0.5 h-3 w-3 accent-amber-400 shrink-0 cursor-pointer"
                        />
                        <div
                          className="flex-1 min-w-0 cursor-pointer text-[10px] leading-snug text-slate-100"
                          onClick={() => handleToggleSnippet(s)}
                        >
                          {s.category && (
                            <span className="mr-1 inline-block rounded border border-slate-600 bg-slate-800 px-1 text-[9px] font-semibold text-amber-300">
                              [{s.category}]
                            </span>
                          )}
                          <span>{s.text}</span>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            disabled={realIdx <= 0}
                            onClick={() => handleMove(s.id, -1)}
                            className="rounded p-0.5 text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer"
                            title="Move up"
                          >
                            <ChevronUp size={10} />
                          </button>
                          <button
                            type="button"
                            disabled={realIdx >= snippets.length - 1}
                            onClick={() => handleMove(s.id, 1)}
                            className="rounded p-0.5 text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer"
                            title="Move down"
                          >
                            <ChevronDown size={10} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartEdit(s)}
                            className="rounded p-0.5 text-slate-400 hover:text-amber-300 cursor-pointer"
                            title="Edit snippet"
                          >
                            <Pencil size={10} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicate(s.id)}
                            className="rounded p-0.5 text-slate-400 hover:text-white cursor-pointer"
                            title="Duplicate snippet"
                          >
                            <Copy size={10} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(s.id)}
                            className="rounded p-0.5 text-rose-300 hover:text-rose-200 cursor-pointer"
                            title="Delete snippet"
                          >
                            <Trash2 size={10} />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
