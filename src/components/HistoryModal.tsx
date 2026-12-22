import { X, Download, Archive, FileText, FolderCheck, Copy, Share2 } from 'lucide-react';
import type { SavedDocument } from '../types';
import { exportHistoryAsZip, triggerDownload } from '../lib/storage';
import { getStrings, type Lang } from '../lib/i18n';

interface HistoryModalProps {
  lang: Lang;
  open: boolean;
  items: SavedDocument[];
  onClose: () => void;
  onCopyText: (text: string) => void;
  onShareDoc?: (doc: SavedDocument) => void;
}

export function HistoryModal({ lang, open, items, onClose, onCopyText, onShareDoc }: HistoryModalProps) {
  if (!open) return null;
  const t = getStrings(lang);

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-[#E4E6E8] shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4E6E8] flex items-center justify-between bg-[#F7F7F5]">
          <div>
            <h2 className="font-semibold text-[15px] text-[#14171A]">
              {t.historyHeading(items.length)}
            </h2>
            <p className="text-[11.5px] text-[#6B7280]">{t.historySub}</p>
          </div>
          <div className="flex items-center gap-2">
            {items.length > 0 && (
              <button
                onClick={() => exportHistoryAsZip(items)}
                className="px-3 py-1.5 rounded-lg bg-[#14171A] text-white text-[12px] font-semibold hover:bg-[#2A2F35] flex items-center gap-1.5 cursor-pointer"
              >
                <Archive className="w-3.5 h-3.5" />
                {t.exportAllZip}
              </button>
            )}
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[#E5E7EB] text-[#4B5563] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
          {items.length === 0 ? (
            <div className="py-16 text-center text-[#6B7280] text-[13px]">
              {t.historyEmpty}
            </div>
          ) : (
            items.map((doc) => (
              <div
                key={doc.id}
                className="p-3.5 rounded-xl border border-[#E4E6E8] bg-[#FAFBF9] flex items-start justify-between gap-3"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#D93829] shrink-0" />
                    <span className="font-semibold text-[13px] text-[#14171A] truncate">
                      {doc.filename}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#6B7280]">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#E4E6E8] text-[#14171A] font-medium">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: doc.categoryColor }}
                      />
                      {doc.categoryName}
                    </span>
                    <span className="font-mono-num">{doc.pageCount} pg</span>
                    <span>·</span>
                    <span className="font-mono-num font-medium text-[#1E6B45]">{doc.sizeKb} KB</span>
                    <span>·</span>
                    <span>{new Date(doc.savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    {doc.savedToFolder && (
                      <span className="inline-flex items-center gap-1 text-[#1E6B45]">
                        <FolderCheck className="w-3 h-3" />
                        {t.savedToFolder}
                      </span>
                    )}
                  </div>
                  {doc.ocrSnippet && (
                    <div className="text-[11px] text-[#4B5563] line-clamp-2 bg-white px-2.5 py-1.5 rounded border border-[#EFEFEF]">
                      {doc.ocrSnippet}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {doc.ocrSnippet && (
                    <button
                      onClick={() => onCopyText(doc.ocrSnippet!)}
                      title="Copy OCR text"
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E4E6E8] text-[12px] font-medium text-[#4B5563] hover:text-[#14171A] flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{t.copyOcrBtn}</span>
                    </button>
                  )}
                  {onShareDoc && (
                    <button
                      onClick={() => onShareDoc(doc)}
                      title="Share PDF"
                      className="px-2.5 py-1.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[12px] font-medium text-[#1D4ED8] hover:bg-[#DBEAFE] flex items-center gap-1 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Share</span>
                    </button>
                  )}
                  <button
                    onClick={() => triggerDownload(doc.pdfBlobUrl, doc.filename)}
                    title="Download PDF"
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E4E6E8] text-[12px] font-medium text-[#14171A] hover:bg-[#F3F4F6] flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    PDF
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
