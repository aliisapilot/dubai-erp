"use client";

import React from "react";
import {
  QuotationClauseSection,
  ClauseStyleConfig,
  ClausePlacement,
  getBulletGlyph,
  getClauseDensityMetrics,
  resolveEffectiveClauseStyle,
} from "@/lib/quotationClauses";

interface QuotationClausesBlockProps {
  sections: QuotationClauseSection[];
  globalStyle?: ClauseStyleConfig;
  placement: ClausePlacement;
  defaultHeadingColor?: string;
  renderText?: (text: string) => React.ReactNode;
  className?: string;
}

/**
 * Shared renderer for ticked Quotation Clauses sections on both Page 1 and Page 2.
 * Used identically across DynamicDocumentRenderer (Instant Preview, Canonical PDF,
 * Print/PDF export) and QuotationTemplate (non-customLayout fallback).
 */
export default function QuotationClausesBlock({
  sections,
  globalStyle,
  placement,
  defaultHeadingColor = "#0F172A",
  renderText,
  className = "",
}: QuotationClausesBlockProps) {
  if (!sections || sections.length === 0) return null;

  const isPage2 = placement === "page2";
  const formatText = (val: string) => (renderText ? renderText(val) : val);

  return (
    <div
      data-quotation-clauses-block="true"
      data-clause-placement={placement}
      className={className}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: isPage2 ? "10px" : "4px",
      }}
    >
      {sections.map((section) => {
        if (!section.items || section.items.length === 0) return null;
        const style = resolveEffectiveClauseStyle(globalStyle, section.style);
        const metrics = getClauseDensityMetrics(style.density, isPage2);
        const headingColor = style.headingColor?.trim() || defaultHeadingColor;

        // Track sequential index for numbered bullets at each indent level
        let topIdx = 0;
        let subIdx = 0;

        return (
          <div
            key={section.id}
            data-clause-section-id={section.id}
            data-clause-section-title={section.title}
            style={{
              backgroundColor: isPage2 ? "#FFFFFF" : "rgba(248, 250, 252, 0.72)",
              border: isPage2 ? "1px solid #CBD5E1" : "1px solid rgba(203, 213, 225, 0.85)",
              borderRadius: isPage2 ? "4px" : "3px",
              padding: `${metrics.padY}px ${metrics.padX}px`,
              fontSize: `${metrics.fontPt}pt`,
              lineHeight: metrics.lineHeight,
              color: "#1E293B",
            }}
          >
            {style.headingVisible && section.title.trim() && (
              <div
                style={{
                  color: headingColor,
                  fontSize: `${metrics.headingPt}pt`,
                  fontWeight: style.headingBold ? 700 : 500,
                  textDecoration: style.headingUnderline ? "underline" : "none",
                  textUnderlineOffset: isPage2 ? "3px" : "2px",
                  lineHeight: 1.2,
                  marginBottom: isPage2 ? "6px" : "2px",
                  paddingBottom: isPage2 ? "3px" : undefined,
                  borderBottom: isPage2 ? "1px solid #E2E8F0" : undefined,
                }}
                dir="auto"
              >
                {formatText(section.title)}
              </div>
            )}

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: `${metrics.itemGapPx}px`,
              }}
            >
              {section.items.map((item) => {
                const isNested = (item.indent || 0) === 1;
                const currentIndex = isNested ? subIdx++ : (subIdx = 0, topIdx++);
                const marker = getBulletGlyph(style.bulletStyle, currentIndex);
                const label = (item.label || "").trim();
                const body = (item.text || "").trim();
                const isParentHeader = isNested === false && Boolean(label) && !body;

                return (
                  <div
                    key={item.id}
                    data-clause-item-indent={isNested ? "1" : "0"}
                    dir="auto"
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: style.bulletStyle === "none" ? "0px" : "5px",
                      paddingLeft: isNested ? (isPage2 ? "18px" : "13px") : "0px",
                      fontSize: `${isNested ? Math.max(6.2, metrics.fontPt * 0.96) : metrics.fontPt}pt`,
                      lineHeight: metrics.lineHeight,
                    }}
                  >
                    {marker && (
                      <span
                        aria-hidden="true"
                        style={{
                          flexShrink: 0,
                          fontWeight: 700,
                          color: isNested ? "#475569" : headingColor,
                          minWidth: style.bulletStyle === "number" ? "14px" : "9px",
                          display: "inline-block",
                        }}
                      >
                        {isNested && style.bulletStyle === "diamond" ? "•" : marker}
                      </span>
                    )}
                    <span style={{ flex: "1 1 0%", minWidth: 0, whiteSpace: "pre-wrap" }}>
                      {label && (
                        <strong
                          style={{
                            fontWeight: 700,
                            color: "#0F172A",
                            marginRight: body ? "4px" : undefined,
                            textDecoration: isParentHeader && isPage2 ? "none" : undefined,
                          }}
                        >
                          {formatText(label)}
                        </strong>
                      )}
                      {body && <span>{formatText(body)}</span>}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
