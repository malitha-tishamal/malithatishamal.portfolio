"use client";

import React from "react";
import { TechItem, TechCategory } from "@/types/techstack";
import { getTechInfo, getTechBrandColor } from "@/data/techDescriptions";
import { sanitizeHtml } from "@/utils/sanitize";
import { DetailModal } from "@/components/SharedComponent/DetailModal";

interface TechDetailModalProps {
  item: TechItem | null;
  category?: TechCategory;
  onClose: () => void;
}

const PROFICIENCY_LABELS: Record<number, string> = {
  1: "Beginner",
  2: "Elementary",
  3: "Intermediate",
  4: "Advanced",
  5: "Expert / Core Specialty",
};

export const TechDetailModal: React.FC<TechDetailModalProps> = ({
  item,
  category,
  onClose,
}) => {
  if (!item) return null;

  const accentColor = getTechBrandColor(item.name, category?.color);
  const fallback = getTechInfo(item.name);
  const displayShort = item.shortDescription || fallback.shortDescription;
  const displayDesc = item.description || fallback.description;
  const displayExp = item.experienceYears || fallback.experienceYears;
  const displayUrl = item.officialUrl || fallback.officialUrl;
  const displayProjects =
    item.projectsUsed && item.projectsUsed.length > 0
      ? item.projectsUsed
      : fallback.projectsUsed || [];

  return (
    <DetailModal
      open
      onClose={onClose}
      title={item.name}
      widthClass="max-w-lg"
      header={
        <div
          className="flex min-w-0 flex-1 items-center gap-4"
          style={{
            background: `linear-gradient(135deg, ${accentColor}12 0%, transparent 100%)`,
          }}
        >
          {/* Tech Icon Container */}
          <div
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border bg-white shadow-sm dark:bg-darkmode"
            style={{ borderColor: `${accentColor}40` }}
          >
            {item.iconType === "devicon" ? (
              <i className={`${item.iconValue} text-4xl`} />
            ) : item.iconType === "url" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.iconValue} alt={item.name} className="h-10 w-10 object-contain" />
            ) : (
              <span className="text-4xl">{item.iconValue}</span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <span
                className="rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wide"
                style={{
                  backgroundColor: `${accentColor}20`,
                  color: accentColor,
                  borderColor: `${accentColor}40`,
                }}
              >
                {category?.name || "Technology"}
              </span>
              {displayExp && (
                <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-[11px] font-semibold text-gray-600 dark:bg-darkmode dark:text-gray-300">
                  ⏱️ {displayExp}
                </span>
              )}
            </div>
            <h2 className="text-2xl font-extrabold text-dark dark:text-white">
              {item.name}
            </h2>
          </div>
        </div>
      }
      footer={
        <>
          <span className="text-[11px] text-gray-400">
            Click outside or press Esc to close
          </span>
          <div className="flex items-center gap-2">
            {displayUrl && (
              <a
                href={displayUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:opacity-95"
                style={{ backgroundColor: accentColor }}
              >
                <span>Documentation / Site</span>
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl bg-gray-200 px-4 py-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-300 dark:bg-darkmode dark:text-gray-300 dark:hover:bg-dark_border"
            >
              Close
            </button>
          </div>
        </>
      }
    >
      <div className="space-y-5">
        {/* Proficiency Meter */}
        <div className="rounded-2xl border border-gray-100 bg-gray-50/80 p-4 dark:border-dark_border dark:bg-darkmode/60">
          <div className="mb-2 flex items-center justify-between text-xs font-semibold">
            <span className="text-[11px] tracking-wider text-gray-500 uppercase">
              Skill Proficiency
            </span>
            <span className="font-bold text-dark dark:text-white">
              {PROFICIENCY_LABELS[item.proficiency ?? 3]} ({item.proficiency ?? 3}/5)
            </span>
          </div>
          <div className="flex h-2 gap-1.5">
            {[1, 2, 3, 4, 5].map((lvl) => (
              <div
                key={lvl}
                className="flex-1 rounded-full transition-all"
                style={{
                  backgroundColor:
                    lvl <= (item.proficiency ?? 3) ? accentColor : "rgba(156, 163, 175, 0.25)",
                }}
              />
            ))}
          </div>
        </div>

        {/* Short Description */}
        {displayShort && (
          <div className="rounded-2xl border border-primary/15 bg-primary/5 p-3.5 text-sm leading-relaxed font-medium text-gray-700 dark:bg-primary/10 dark:text-gray-300">
            💡 {displayShort}
          </div>
        )}

        {/* Detailed Description */}
        {displayDesc && (
          <div>
            <h4 className="mb-2 text-xs font-bold tracking-wider text-gray-500 uppercase">
              Overview &amp; Practical Experience
            </h4>
            <div
              className="prose prose-sm max-w-none text-sm leading-relaxed text-gray-700 dark:prose-invert dark:text-gray-300 [&_a]:text-primary [&_a]:underline [&_blockquote]:border-l-4 [&_blockquote]:border-primary/50 [&_blockquote]:pl-3 [&_blockquote]:italic [&_h1]:text-base [&_h1]:font-bold [&_h2]:text-sm [&_h2]:font-bold [&_li]:mb-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-5"
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(displayDesc) }}
            />
          </div>
        )}

        {/* Projects Used In */}
        {displayProjects && displayProjects.length > 0 && (
          <div>
            <h4 className="mb-2 text-xs font-bold tracking-wider text-gray-500 uppercase">
              Applied in Projects &amp; Work
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {displayProjects.map((proj: string, i: number) => (
                <span
                  key={i}
                  className="rounded-xl border border-border/80 bg-gray-100 px-3 py-1 text-xs font-medium text-gray-700 dark:border-dark_border dark:bg-darkmode dark:text-gray-300"
                >
                  🚀 {proj}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </DetailModal>
  );
};
