import { useMemo, useState } from 'react';
import {
  X,
  Share2,
  Users,
  FileText,
  Copy,
  Check,
  Mail,
  MessageCircle,
  Lock,
  Archive,
  FolderSync,
  Loader2,
} from 'lucide-react';
import type {
  AppSettings,
  Category,
  CompressionProfileId,
  FilterMode,
  SavedDocument,
  ScannedPage,
} from '../types';
import type { Lang } from '../lib/i18n';
import {
  buildShareAccessUrl,
  openEmailShare,
  openWhatsAppShare,
  sharePdfBlobOutside,
} from '../lib/share';
import { exportHistoryAsZip } from '../lib/storage';

interface ShareModalProps {
  lang: Lang;
  open: boolean;
  categories: Category[];
  activeCategory: Category;
  filter: FilterMode;
  compression: CompressionProfileId;
  settings: AppSettings;
  pages: ScannedPage[];
  filename: string;
  history: SavedDocument[];
  onClose: () => void;
  onBuildCurrentPdfBlob: () => Promise<Blob | null>;
  onShareSavedDoc: (doc: SavedDocument) => Promise<void>;
  onToast: (msg: string, tone?: 'ok' | 'info' | 'err') => void;
}

export function ShareModal({
  lang,
  open,
  categories,
  activeCategory,
  filter,
  compression,
  settings,
  pages,
  filename,
  history,
  onClose,
  onBuildCurrentPdfBlob,
  onShareSavedDoc,
  onToast,
}: ShareModalProps) {
  const [tab, setTab] = useState<'access' | 'docs'>('access');
  const [sharedBy, setSharedBy] = useState('');
  const [lockCategories, setLockCategories] = useState(true);
  const [copied, setCopied] = useState(false);
  const [busyShare, setBusyShare] = useState(false);

  const shareUrl = useMemo(
    () =>
      buildShareAccessUrl({
        v: 1,
        categories,
        lang,
        filter,
        compression,
        timerIntervalSec: settings.timerIntervalSec,
        filenamePattern: settings.filenamePattern,
        locked: lockCategories,
        sharedBy: sharedBy.trim() || undefined,
      }),
    [
      categories,
      compression,
      filter,
      lang,
      lockCategories,
      settings.filenamePattern,
      settings.timerIntervalSec,
      sharedBy,
    ]
  );

  if (!open) return null;

  const isBm = lang === 'bm';

  const accessMessage = isBm
    ? `Hi! Guna link DocScanner GK222 ni untuk scan dokumen (${categories.length} category dah siap set${lockCategories ? ', Staff Mode ON' : ''}):\n${shareUrl}`
    : `Hi! Open this DocScanner GK222 link to start scanning with our team's exact setup (${categories.length} categories ready${lockCategories ? ', Staff/Intern Mode locked' : ''}):\n${shareUrl}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      onToast(isBm ? 'Link access dah copy!' : 'Access link copied!', 'ok');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onToast(isBm ? 'Sila highlight & copy link secara manual.' : 'Please copy the link manually.', 'info');
    }
  };

  const handleShareCurrentBatch = async (channel: 'os' | 'whatsapp' | 'email') => {
    if (pages.length === 0 || busyShare) return;
    setBusyShare(true);
    try {
      const blob = await onBuildCurrentPdfBlob();
      if (!blob) return;
      const pdfName = `${filename}.pdf`;
      const summary = isBm
        ? `Dokumen scan (${activeCategory.name}): ${pdfName} (${pages.length} page)`
        : `Scanned document (${activeCategory.name}): ${pdfName} (${pages.length} ${pages.length === 1 ? 'page' : 'pages'})`;

      if (channel === 'os') {
        const res = await sharePdfBlobOutside(blob, pdfName, pdfName, summary);
        onToast(
          res === 'shared'
            ? isBm
              ? 'Share sheet dibuka!'
              : 'Share dialog opened!'
            : isBm
              ? `PDF "${pdfName}" dah download — ready untuk attach & share!`
              : `Downloaded "${pdfName}" — ready to attach & share!`,
          'ok'
        );
      } else {
        await sharePdfBlobOutside(blob, pdfName, pdfName, summary);
        if (channel === 'whatsapp') {
          openWhatsAppShare(
            isBm
              ? `Hi, saya attach fail PDF scan: ${pdfName} (${activeCategory.name}, ${pages.length} page).`
              : `Hi, sharing scanned PDF: ${pdfName} (${activeCategory.name}, ${pages.length} pages).`
          );
        } else {
          openEmailShare(
            `[DocScanner] ${activeCategory.name} — ${pdfName}`,
            isBm
              ? `Hi,\n\nSila rujuk fail PDF yang baru di-download (${pdfName}, ${pages.length} page) untuk di-attach.\n\nTerima kasih.`
              : `Hi,\n\nPlease find the attached scanned PDF (${pdfName}, ${pages.length} pages, Category: ${activeCategory.name}).\n\nThank you.`
          );
        }
        onToast(
          isBm
            ? `PDF "${pdfName}" dah download — drag/attach je dalam ${channel === 'whatsapp' ? 'WhatsApp' : 'Email'}!`
            : `Downloaded "${pdfName}" — attach it in ${channel === 'whatsapp' ? 'WhatsApp' : 'Email'}!`,
          'ok'
        );
      }
    } finally {
      setBusyShare(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl border border-[#E4E6E8] shadow-2xl w-full max-w-xl max-h-[88vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#E4E6E8] flex items-center justify-between bg-[#F7F7F5]">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-[#2563EB]" />
            <h2 className="font-semibold text-[15px] text-[#14171A]">
              {isBm ? 'Share Access & Kongsi Dokumen' : 'Share Access & Documents'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[#E5E7EB] text-[#4B5563] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-[#EFEFEF] flex items-center gap-2 bg-white">
          <button
            onClick={() => setTab('access')}
            className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'access'
                ? 'bg-[#2563EB] text-white shadow-2xs'
                : 'bg-[#F2F3F4] text-[#4B5563] hover:text-[#14171A]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>{isBm ? 'Share Access (Staff / Intern)' : 'Share Access (Staff / Intern)'}</span>
          </button>
          <button
            onClick={() => setTab('docs')}
            className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'docs'
                ? 'bg-[#2563EB] text-white shadow-2xs'
                : 'bg-[#F2F3F4] text-[#4B5563] hover:text-[#14171A]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>
              {isBm ? 'Share Dokumen Keluar' : 'Share Documents'}
              {pages.length + history.length > 0 ? ` (${pages.length > 0 ? 1 + history.length : history.length})` : ''}
            </span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-[12.5px]">
          {tab === 'access' ? (
            <>
              <p className="text-[#4B5563] leading-relaxed">
                {isBm
                  ? 'Hantar link ni kepada staff atau intern anda. Bila mereka buka, semua Category, Filter, File Size & Timer anda akan auto-setup terus tanpa perlu setting manual.'
                  : 'Send this magic link to your subordinate or intern. Opening it automatically loads your exact Categories, Filter, File Size & Timer settings — zero manual setup.'}
              </p>

              <div className="space-y-2.5 bg-[#FAFBF9] border border-[#E4E6E8] rounded-xl p-3.5">
                <div>
                  <label className="block text-[11px] font-medium text-[#6B7280] mb-1">
                    {isBm ? 'Nama Team / Pengirim (Optional)' : 'Team / Sender Label (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={sharedBy}
                    onChange={(e) => setSharedBy(e.target.value)}
                    placeholder={isBm ? 'Contoh: Finance Team / Boss' : 'e.g. Finance Team / Manager'}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#D8DCE0] bg-white text-[12px] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                <label className="flex items-start gap-2 cursor-pointer pt-0.5">
                  <input
                    type="checkbox"
                    checked={lockCategories}
                    onChange={(e) => setLockCategories(e.target.checked)}
                    className="mt-0.5 accent-[#2563EB]"
                  />
                  <span className="text-[12px] text-[#14171A]">
                    <span className="font-semibold inline-flex items-center gap-1">
                      <Lock className="w-3 h-3 text-[#D97706]" />
                      {isBm
                        ? 'Staff / Intern Mode (Lock Categories)'
                        : 'Staff / Intern Mode (Lock Categories)'}
                    </span>
                    <span className="block text-[11px] text-[#6B7280]">
                      {isBm
                        ? 'Sembunyikan butang + Add & × delete supaya intern tak terubah susunan category anda.'
                        : 'Hides + Add & × delete buttons so staff/interns cannot accidentally alter your categories.'}
                    </span>
                  </span>
                </label>
              </div>

              {/* Generated Link Box */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[#6B7280]">
                  <span className="font-medium">
                    {isBm ? 'Magic Access Link' : 'Magic Access Link'}
                  </span>
                  <span className="font-mono-num">
                    {categories.length} categories · {settings.timerIntervalSec}s timer
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    onFocus={(e) => e.target.select()}
                    className="flex-1 min-w-0 px-2.5 py-2 rounded-lg border border-[#D8DCE0] bg-[#F7F7F5] font-mono-num text-[11px] text-[#374151] focus:outline-none"
                  />
                  <button
                    onClick={handleCopyLink}
                    className="h-9 px-3 rounded-lg bg-[#14171A] hover:bg-[#2A2F35] text-white text-[12px] font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-[#48BB78]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? (isBm ? 'Copied!' : 'Copied!') : isBm ? 'Copy Link' : 'Copy Link'}</span>
                  </button>
                </div>
              </div>

              {/* Quick Send Buttons */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => openWhatsAppShare(accessMessage)}
                  className="h-9 px-3 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-[12px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{isBm ? 'Hantar via WhatsApp' : 'Send via WhatsApp'}</span>
                </button>
                <button
                  onClick={() =>
                    openEmailShare(
                      'DocScanner GK222 — Team Scanner Access Link',
                      accessMessage
                    )
                  }
                  className="h-9 px-3 rounded-xl bg-white border border-[#D8DCE0] hover:bg-[#F7F7F5] text-[#14171A] text-[12px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Mail className="w-4 h-4 text-[#2563EB]" />
                  <span>{isBm ? 'Hantar via Email' : 'Send via Email'}</span>
                </button>
              </div>

              {/* Cloud Folder Sync Pro-Tip */}
              <div className="p-3 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[11.5px] text-[#1E40AF] flex items-start gap-2.5">
                <FolderSync className="w-4 h-4 shrink-0 mt-0.5 text-[#2563EB]" />
                <div>
                  <span className="font-semibold">
                    {isBm ? 'Tip Sync Live ke PC/Phone Boss: ' : 'Pro Tip — Auto-Sync to Your PC/Phone: '}
                  </span>
                  {isBm
                    ? 'Suruh staff/intern pilih folder kongsi Google Drive, OneDrive atau Dropbox dalam "Select Save Folder". Setiap PDF yang mereka scan akan terus masuk ke folder anda secara automatik!'
                    : 'Have your staff/intern pick a shared Google Drive, OneDrive, or Dropbox folder in "Select Save Folder" — every PDF they scan auto-syncs straight to you in real time.'}
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Current Unsaved Scans */}
              {pages.length > 0 && (
                <div className="p-3.5 rounded-xl border border-[#BFDBFE] bg-[#F8FAFF] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#2563EB]">
                        {isBm ? 'Batch Semasa (Belum Save)' : 'Current Scanned Batch'}
                      </div>
                      <div className="font-mono-num font-semibold text-[12.5px] text-[#14171A] truncate">
                        {filename}.pdf
                      </div>
                      <div className="text-[11px] text-[#6B7280]">
                        {activeCategory.name} · {pages.length} {pages.length === 1 ? 'page' : 'pages'}
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      onClick={() => handleShareCurrentBatch('os')}
                      disabled={busyShare}
                      className="h-8 px-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[11.5px] font-semibold flex items-center justify-center gap-1 disabled:opacity-45 cursor-pointer"
                    >
                      {busyShare ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Share2 className="w-3.5 h-3.5" />}
                      <span>{isBm ? 'Share PDF' : 'Share PDF'}</span>
                    </button>
                    <button
                      onClick={() => handleShareCurrentBatch('whatsapp')}
                      disabled={busyShare}
                      className="h-8 px-2 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-[11.5px] font-semibold flex items-center justify-center gap-1 disabled:opacity-45 cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </button>
                    <button
                      onClick={() => handleShareCurrentBatch('email')}
                      disabled={busyShare}
                      className="h-8 px-2 rounded-lg bg-white border border-[#D8DCE0] hover:bg-[#F7F7F5] text-[#14171A] text-[11.5px] font-semibold flex items-center justify-center gap-1 disabled:opacity-45 cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5 text-[#2563EB]" />
                      <span>Email</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Saved Session PDFs */}
              {history.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                      {isBm ? `Dokumen Dah Save (${history.length})` : `Saved Session PDFs (${history.length})`}
                    </span>
                    <button
                      onClick={() => exportHistoryAsZip(history)}
                      className="px-2.5 py-1 rounded-lg bg-[#14171A] hover:bg-[#2A2F35] text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Archive className="w-3 h-3" />
                      <span>{isBm ? 'Download Semua (.zip)' : 'Download All (.zip)'}</span>
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    {history.map((doc) => (
                      <div
                        key={doc.id}
                        className="p-2.5 rounded-xl border border-[#E4E6E8] bg-[#FAFBF9] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-mono-num font-semibold text-[12px] text-[#14171A] truncate">
                            {doc.filename}
                          </div>
                          <div className="text-[10.5px] text-[#6B7280]">
                            {doc.categoryName} · {doc.pageCount} pg · {doc.sizeKb} KB
                          </div>
                        </div>
                        <button
                          onClick={() => onShareSavedDoc(doc)}
                          className="h-7 px-2.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] hover:bg-[#DBEAFE] text-[11px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <Share2 className="w-3 h-3" />
                          <span>Share</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {pages.length === 0 && history.length === 0 && (
                <div className="py-12 text-center text-[#6B7280] text-[12.5px]">
                  {isBm
                    ? 'Belum ada dokumen untuk dikongsi. Scan sekurang-kurangnya 1 page dulu.'
                    : 'No documents ready to share yet. Scan at least 1 page first.'}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
