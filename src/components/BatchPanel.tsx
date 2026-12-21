import {
  FileCheck2,
  Trash2,
  Sparkles,
  FileSearch,
  QrCode,
  ArrowUp,
  ArrowDown,
  Crop,
  MoreVertical,
  Loader2,
  PenTool,
} from 'lucide-react';
import type { Category, ScannedPage } from '../types';
import { getStrings, type Lang } from '../lib/i18n';
import { Tip } from './Tip';

interface BatchPanelProps {
  lang: Lang;
  activeCategory: Category;
  categories: Category[];
  pages: ScannedPage[];
  filename: string;
  ocrEnabled: boolean;
  ocrRunning: boolean;
  ocrProgress: number;
  aiBusy: boolean;
  hasGeminiKey: boolean;
  isSaving: boolean;
  aiSummary: string | null;
  aiSuggestedCategory: string | null;
  onChangeFilename: (val: string) => void;
  onSelectCategory: (id: string) => void;
  onToggleOcr: () => void;
  onTriggerAiName: () => void;
  onAcceptAiCategory: (catName: string) => void;
  onMovePageOrder: (index: number, dir: -1 | 1) => void;
  onEditPage: (pageId: string) => void;
  onCropPage: (pageId: string) => void;
  onPageContextMenu: (e: React.MouseEvent, pageId: string) => void;
  onSaveBatch: () => void;
  onClearBatch: () => void;
}

export function BatchPanel({
  lang,
  activeCategory,
  categories,
  pages,
  filename,
  ocrEnabled,
  ocrRunning,
  ocrProgress,
  aiBusy,
  hasGeminiKey,
  isSaving,
  aiSummary,
  aiSuggestedCategory,
  onChangeFilename,
  onSelectCategory,
  onToggleOcr,
  onTriggerAiName,
  onAcceptAiCategory,
  onMovePageOrder,
  onEditPage,
  onCropPage,
  onPageContextMenu,
  onSaveBatch,
  onClearBatch,
}: BatchPanelProps) {
  const t = getStrings(lang);
  const totalKb = pages.reduce((acc, p) => acc + p.sizeKb, 0);
  const allBarcodes = Array.from(new Set(pages.flatMap((p) => p.barcodes || [])));

  return (
    <aside
      data-tour="batch-panel"
      className="w-[340px] lg:w-[370px] shrink-0 bg-white border-l border-[#E4E6E8] flex flex-col overflow-hidden select-none"
    >
      {/* Active Category & Document Header */}
      <div className="p-3.5 border-b border-[#E4E6E8] space-y-2.5 bg-[#FAFBF9]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6B7280]">
            {t.activeCategoryFolder}
          </span>
          <span className="text-[10.5px] text-[#6B7280]">
            {t.pageQueued(pages.length)}
          </span>
        </div>

        {/* Category Selector Chips */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {categories.map((cat) => {
            const active = cat.id === activeCategory.id;
            return (
              <button
                key={cat.id}
                onClick={() => onSelectCategory(cat.id)}
                className={`px-2.5 py-1 rounded-full text-[11.5px] font-medium flex items-center gap-1.5 border transition-all cursor-pointer ${
                  active
                    ? 'bg-[#14171A] text-white border-[#14171A] shadow-2xs'
                    : 'bg-white text-[#4B5563] border-[#E4E6E8] hover:border-[#9CA3AF]'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: cat.color }}
                />
                <span className="max-w-[120px] truncate">{cat.name}</span>
              </button>
            );
          })}
        </div>

        {/* Editable PDF Filename + AI Smart Name Button */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-[10.5px] font-medium text-[#6B7280]">{t.pdfFilename}</label>
            <Tip text={t.tips.aiSmartName} placement="bottom">
              <button
                onClick={onTriggerAiName}
                disabled={pages.length === 0 || aiBusy}
                className="text-[11px] font-medium text-[#D93829] hover:text-[#B82C20] disabled:opacity-40 flex items-center gap-1 cursor-pointer"
              >
                {aiBusy ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Sparkles className="w-3 h-3" />
                )}
                <span>{aiBusy ? t.aiAnalyzing : t.aiSmartName}</span>
              </button>
            </Tip>
          </div>
          <div className="flex items-center rounded-lg border border-[#D8DCE0] bg-white overflow-hidden focus-within:border-[#D93829]">
            <input
              type="text"
              value={filename}
              onChange={(e) => onChangeFilename(e.target.value)}
              className="flex-1 min-w-0 px-2.5 py-1.5 text-[12px] font-mono-num text-[#14171A] focus:outline-none"
            />
            <span className="px-2 text-[11px] font-mono-num text-[#9CA3AF] bg-[#F7F7F5] border-l border-[#EFEFEF] py-1.5">
              .pdf
            </span>
          </div>
        </div>

        {/* AI Suggestion Banner */}
        {aiSummary && (
          <div className="p-2 rounded-lg bg-[#FFF5F4] border border-[#F4C7C3] text-[11px] space-y-1">
            <div className="text-[#14171A] leading-snug">{aiSummary}</div>
            {aiSuggestedCategory && aiSuggestedCategory !== activeCategory.name && (
              <button
                onClick={() => onAcceptAiCategory(aiSuggestedCategory)}
                className="text-[11px] font-semibold text-[#D93829] hover:underline cursor-pointer"
              >
                Switch category to &ldquo;{aiSuggestedCategory}&rdquo; →
              </button>
            )}
          </div>
        )}

        {/* Barcode / QR Chip */}
        {allBarcodes.length > 0 && (
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F0F9F4] border border-[#C6E8D5] text-[11px] text-[#1E6B45]">
            <QrCode className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate font-mono-num">{allBarcodes.join(' · ')}</span>
          </div>
        )}

        {/* Searchable OCR Toggle */}
        <div className="flex items-center justify-between pt-0.5">
          <label className="flex items-center gap-2 text-[11.5px] text-[#374151] cursor-pointer">
            <input
              type="checkbox"
              checked={ocrEnabled}
              onChange={onToggleOcr}
              className="accent-[#D93829]"
            />
            <FileSearch className="w-3.5 h-3.5 text-[#4B5563]" />
            <span>{t.searchablePdfOcr}</span>
          </label>
          {ocrRunning && (
            <span className="text-[10.5px] font-mono-num text-[#D93829] font-semibold">
              OCR {ocrProgress}%
            </span>
          )}
        </div>
      </div>

      {/* Scanned Pages Grid */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5 bg-[#F7F7F5]/60">
        {pages.length === 0 ? (
          <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center px-4 text-[#6B7280]">
            <div className="w-11 h-11 rounded-xl bg-white border border-[#E4E6E8] flex items-center justify-center mb-3 shadow-2xs">
              <FileCheck2 className="w-5 h-5 text-[#9CA3AF]" />
            </div>
            <div className="font-medium text-[13px] text-[#14171A] mb-1">
              {t.readyContinuousTitle}
            </div>
            <p className="text-[11.5px] leading-relaxed">
              {t.readyContinuousBody(activeCategory.name)}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {pages.map((p, idx) => (
              <div
                key={p.id}
                onDoubleClick={() => onEditPage(p.id)}
                onContextMenu={(e) => onPageContextMenu(e, p.id)}
                title={t.doubleClickHint}
                className="group relative bg-white rounded-xl border border-[#E4E6E8] overflow-hidden shadow-2xs hover:border-[#14171A]/40 transition-all cursor-zoom-in"
              >
                <div className="aspect-[3/4] bg-[#EFEFEF] flex items-center justify-center overflow-hidden p-1">
                  <img
                    src={p.processedDataUrl}
                    alt={`Page ${idx + 1}`}
                    className="max-w-full max-h-full object-contain shadow-2xs"
                  />
                </div>

                {/* Page Index & Compact KB Badge */}
                <div className="px-2 py-1.5 border-t border-[#EFEFEF] flex items-center justify-between text-[10.5px]">
                  <span className="font-mono-num font-semibold text-[#14171A]">
                    #{idx + 1}
                    {p.label ? ` · ${p.label}` : ''}
                  </span>
                  <span className="font-mono-num text-[#1E6B45] bg-[#F0F9F4] px-1.5 py-0.5 rounded">
                    {p.sizeKb} KB
                  </span>
                </div>

                {/* Hover Quick Actions with clear labels */}
                <div
                  onDoubleClick={(e) => e.stopPropagation()}
                  className="absolute top-1.5 right-1.5 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <button
                    onClick={() => onEditPage(p.id)}
                    title={t.doubleClickHint}
                    className="h-6 px-1.5 rounded-md bg-[#D93829] text-white text-[10px] font-semibold flex items-center gap-1 hover:bg-[#B82C20] cursor-pointer shadow-xs"
                  >
                    <PenTool className="w-3 h-3" />
                    <span>{t.editBtn}</span>
                  </button>
                  {idx > 0 && (
                    <button
                      onClick={() => onMovePageOrder(idx, -1)}
                      title="Move earlier"
                      className="h-6 px-1.5 rounded-md bg-black/75 text-white flex items-center justify-center hover:bg-black cursor-pointer"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                  )}
                  {idx < pages.length - 1 && (
                    <button
                      onClick={() => onMovePageOrder(idx, 1)}
                      title="Move later"
                      className="h-6 px-1.5 rounded-md bg-black/75 text-white flex items-center justify-center hover:bg-black cursor-pointer"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    onClick={() => onCropPage(p.id)}
                    title="Adjust 4-corner crop"
                    className="h-6 px-1.5 rounded-md bg-black/75 text-white text-[10px] font-medium flex items-center gap-1 hover:bg-black cursor-pointer"
                  >
                    <Crop className="w-3 h-3" />
                    <span>{t.cropBtn}</span>
                  </button>
                  <button
                    onClick={(e) => onPageContextMenu(e, p.id)}
                    title="More page options (Right-Click)"
                    className="h-6 px-1.5 rounded-md bg-black/75 text-white text-[10px] font-medium flex items-center gap-0.5 hover:bg-black cursor-pointer"
                  >
                    <MoreVertical className="w-3 h-3" />
                    <span>{t.menuBtn}</span>
                  </button>
                </div>

                {p.ocr && (
                  <span
                    title="OCR text embedded"
                    className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#14171A]/80 text-white text-[9px] font-mono-num font-semibold"
                  >
                    OCR
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Sticky Footer: Total Size + Save PDF */}
      <div className="p-3.5 border-t border-[#E4E6E8] bg-white space-y-2">
        <div className="flex items-center justify-between text-[11.5px]">
          <span className="text-[#6B7280]">{t.estPdfSize}</span>
          <span className="font-mono-num font-semibold text-[#14171A]">
            {pages.length} {pages.length === 1 ? 'page' : 'pages'} ·{' '}
            <span className="text-[#1E6B45]">
              {totalKb >= 1024 ? `${(totalKb / 1024).toFixed(2)} MB` : `~${totalKb} KB`}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Tip text={t.tips.clearBatch}>
            <button
              onClick={onClearBatch}
              disabled={pages.length === 0 || isSaving}
              className="h-10 px-3 rounded-xl border border-[#E4E6E8] bg-white text-[12px] font-medium text-[#4B5563] hover:text-[#B82C20] hover:border-[#F4C7C3] disabled:opacity-35 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t.clearBtn}</span>
            </button>
          </Tip>

          <Tip text={t.tips.savePdf} className="flex-1">
            <button
              onClick={onSaveBatch}
              disabled={pages.length === 0 || isSaving}
              className="w-full h-10 px-4 rounded-xl bg-[#14171A] hover:bg-[#2A2F35] text-white text-[13px] font-semibold flex items-center justify-center gap-2 disabled:opacity-40 transition-colors cursor-pointer"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileCheck2 className="w-4 h-4 text-[#48BB78]" />
              )}
              <span>{isSaving ? t.buildingPdf : t.finishSavePdf}</span>
            </button>
          </Tip>
        </div>
      </div>
    </aside>
  );
}
