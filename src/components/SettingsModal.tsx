import { useState } from 'react';
import { X, Plus, Trash2, Sparkles, KeyRound, Sliders, Volume2, RotateCcw } from 'lucide-react';
import type { AppSettings, Category } from '../types';
import { getStrings, type Lang } from '../lib/i18n';
import { playStudioSoundById, STUDIO_SOUNDS } from '../lib/sounds';

interface SettingsModalProps {
  lang: Lang;
  open: boolean;
  settings: AppSettings;
  categories: Category[];
  onClose: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onAddCategory: (name: string, color?: string) => void;
  onDeleteCategory: (id: string) => void;
  onRenameCategory: (id: string, name: string) => void;
  onRestoreDefaultCategories?: () => void;
}

const PALETTE = ['#D93829', '#2563EB', '#2F855A', '#D97706', '#7C3AED', '#0891B2', '#4B5563', '#DB2777'];

export function SettingsModal({
  lang,
  open,
  settings,
  categories,
  onClose,
  onUpdateSettings,
  onAddCategory,
  onDeleteCategory,
  onRenameCategory,
  onRestoreDefaultCategories,
}: SettingsModalProps) {
  const [newCat, setNewCat] = useState('');
  const [newColor, setNewColor] = useState(PALETTE[0]);

  if (!open) return null;
  const t = getStrings(lang);

  const toggleLang = (lang: string) => {
    const exists = settings.ocrLanguages.includes(lang);
    const next = exists
      ? settings.ocrLanguages.filter((l) => l !== lang)
      : [...settings.ocrLanguages, lang];
    onUpdateSettings({ ocrLanguages: next.length ? next : ['eng'] });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-[#E4E6E8] shadow-2xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4E6E8] flex items-center justify-between bg-[#F7F7F5]">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#D93829]" />
            <h2 className="font-semibold text-[15px] text-[#14171A]">{t.settingsHeading}</h2>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[#E5E7EB] text-[#4B5563] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-[12.5px]">
          {/* Categories Manager */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold text-[#14171A]">{t.categoriesHeading}</h3>
              {onRestoreDefaultCategories && (
                <button
                  onClick={onRestoreDefaultCategories}
                  className="text-[11px] font-medium text-[#4B5563] hover:text-[#D93829] flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{lang === 'bm' ? 'Restore Default' : 'Restore Defaults'}</span>
                </button>
              )}
            </div>
            <p className="text-[11.5px] text-[#6B7280]">{t.categoriesDesc}</p>
            <div className="space-y-1.5">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center gap-2 bg-[#F7F7F5] px-2.5 py-1.5 rounded-lg border border-[#E4E6E8]"
                >
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: cat.color }}
                  />
                  <input
                    type="text"
                    value={cat.name}
                    onChange={(e) => onRenameCategory(cat.id, e.target.value)}
                    className="flex-1 bg-transparent text-[#14171A] font-medium focus:outline-none focus:bg-white px-1.5 py-0.5 rounded"
                  />
                  <button
                    disabled={categories.length <= 1}
                    onClick={() => onDeleteCategory(cat.id)}
                    className="p-1 text-[#9CA3AF] hover:text-[#B82C20] disabled:opacity-30 cursor-pointer"
                    title="Delete category"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2 pt-1">
              <div className="flex items-center gap-1">
                {PALETTE.slice(0, 6).map((c) => (
                  <button
                    key={c}
                    onClick={() => setNewColor(c)}
                    className={`w-4 h-4 rounded-full cursor-pointer ${
                      newColor === c ? 'ring-2 ring-offset-1 ring-[#14171A]' : ''
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <input
                type="text"
                value={newCat}
                onChange={(e) => setNewCat(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newCat.trim()) {
                    onAddCategory(newCat.trim(), newColor);
                    setNewCat('');
                  }
                }}
                placeholder={t.addNewCatInput}
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#D8DCE0] focus:outline-none focus:border-[#D93829]"
              />
              <button
                onClick={() => {
                  if (!newCat.trim()) return;
                  onAddCategory(newCat.trim(), newColor);
                  setNewCat('');
                }}
                className="px-3 py-1.5 rounded-lg bg-[#14171A] text-white font-medium hover:bg-[#2A2F35] flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {t.addBtn}
              </button>
            </div>
          </section>

          {/* OCR & Barcode */}
          <section className="space-y-2.5 pt-4 border-t border-[#EFEFEF]">
            <h3 className="font-semibold text-[#14171A]">{t.ocrBarcodeHeading}</h3>
            <div className="flex flex-wrap gap-2">
              {[
                ['eng', 'English'],
                ['msa', 'Bahasa Melayu'],
                ['chi_sim', 'Chinese (Simplified)'],
              ].map(([code, label]) => {
                const active = settings.ocrLanguages.includes(code);
                return (
                  <button
                    key={code}
                    onClick={() => toggleLang(code)}
                    className={`px-3 py-1.5 rounded-lg border text-[12px] font-medium cursor-pointer ${
                      active
                        ? 'bg-[#14171A] text-white border-[#14171A]'
                        : 'bg-white text-[#4B5563] border-[#E4E6E8] hover:border-[#14171A]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <label className="flex items-center gap-2 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.barcodeAutoName}
                onChange={(e) => onUpdateSettings({ barcodeAutoName: e.target.checked })}
                className="accent-[#D93829]"
              />
              <span className="text-[#374151]">{t.barcodeAutoNameLabel}</span>
            </label>
          </section>

          {/* Optional Gemini AI Smart Naming */}
          <section className="space-y-2.5 pt-4 border-t border-[#EFEFEF]">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#D93829]" />
              <h3 className="font-semibold text-[#14171A]">{t.geminiHeading}</h3>
            </div>
            <p className="text-[11.5px] text-[#6B7280]">{t.geminiDesc}</p>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <KeyRound className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={settings.geminiApiKey}
                  onChange={(e) => onUpdateSettings({ geminiApiKey: e.target.value })}
                  placeholder="AIzaSy... (optional)"
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#D8DCE0] font-mono-num text-[12px] focus:outline-none focus:border-[#D93829]"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.autoAiNaming}
                onChange={(e) => onUpdateSettings({ autoAiNaming: e.target.checked })}
                className="accent-[#D93829]"
              />
              <span className="text-[#374151]">{t.autoAiNamingLabel}</span>
            </label>
          </section>

          {/* Completion & Scan Sounds (22 Sounds) + Custom Timer */}
          <section className="space-y-3 pt-4 border-t border-[#EFEFEF]">
            <div className="flex items-center gap-1.5">
              <Volume2 className="w-4 h-4 text-[#D93829]" />
              <h3 className="font-semibold text-[#14171A]">{t.soundsTitle}</h3>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11.5px] text-[#4B5563] mb-1">
                  {t.pageScanSound}
                </label>
                <div className="flex items-center gap-1.5">
                  <select
                    value={settings.scanSoundId}
                    onChange={(e) => {
                      onUpdateSettings({ scanSoundId: e.target.value });
                      playStudioSoundById(e.target.value, true);
                    }}
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[#D8DCE0] bg-white text-[12px]"
                  >
                    {STUDIO_SOUNDS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => playStudioSoundById(settings.scanSoundId, true)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#14171A] text-white text-[11.5px] font-semibold hover:bg-[#2A2F35] cursor-pointer shrink-0"
                  >
                    ▶ {t.testSoundBtn}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-[11.5px] text-[#4B5563] mb-1">
                  {t.pdfDoneSound}
                </label>
                <div className="flex items-center gap-1.5">
                  <select
                    value={settings.saveSoundId}
                    onChange={(e) => {
                      onUpdateSettings({ saveSoundId: e.target.value });
                      playStudioSoundById(e.target.value, true);
                    }}
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[#D8DCE0] bg-white text-[12px]"
                  >
                    {STUDIO_SOUNDS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => playStudioSoundById(settings.saveSoundId, true)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#D93829] text-white text-[11.5px] font-semibold hover:bg-[#B82C20] cursor-pointer shrink-0"
                  >
                    ▶ {t.testSoundBtn}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 bg-[#F7F7F5] px-3 py-2 rounded-lg border border-[#E4E6E8]">
              <span className="text-[12px] text-[#374151] font-medium">{t.customTimerLabel}</span>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={settings.timerIntervalSec}
                  onChange={(e) => {
                    const v = parseInt(e.target.value, 10);
                    if (!Number.isNaN(v)) {
                      onUpdateSettings({ timerIntervalSec: Math.max(1, Math.min(60, v)) });
                    }
                  }}
                  className="w-16 text-center px-2 py-1 rounded-md border border-[#D8DCE0] bg-white font-mono-num font-semibold"
                />
                <span className="text-[11.5px] text-[#6B7280]">sec</span>
              </div>
            </div>
          </section>

          {/* Auto-Scan Sensitivity & Camera Resolution */}
          <section className="space-y-3 pt-4 border-t border-[#EFEFEF]">
            <h3 className="font-semibold text-[#14171A]">{t.motionSensorHeading}</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between text-[11.5px] mb-1">
                  <span className="text-[#4B5563]">{t.pageTurnSensitivity}</span>
                  <span className="font-mono-num font-semibold">{settings.motionSensitivity} / 10</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={settings.motionSensitivity}
                  onChange={(e) => onUpdateSettings({ motionSensitivity: Number(e.target.value) })}
                  className="w-full accent-[#D93829]"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11.5px] mb-1">
                  <span className="text-[#4B5563]">{t.settleDelay}</span>
                  <span className="font-mono-num font-semibold">
                    {(settings.settleDelayMs / 1000).toFixed(1)}s
                  </span>
                </div>
                <input
                  type="range"
                  min={600}
                  max={2200}
                  step={100}
                  value={settings.settleDelayMs}
                  onChange={(e) => onUpdateSettings({ settleDelayMs: Number(e.target.value) })}
                  className="w-full accent-[#D93829]"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label className="block text-[11.5px] text-[#4B5563] mb-1">
                  {t.cameraStreamLabel}
                </label>
                <select
                  value={settings.cameraResolution}
                  onChange={(e) =>
                    onUpdateSettings({
                      cameraResolution: e.target.value as AppSettings['cameraResolution'],
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#D8DCE0] bg-white"
                >
                  <option value="max">Full 8MP Sensor (3264×2448 · 10fps)</option>
                  <option value="sharp">Sharp 5MP (2592×1944 · 15fps)</option>
                  <option value="fast">Fast 1080p (1920×1080 · 30fps)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11.5px] text-[#4B5563] mb-1">
                  {t.filenamePatternLabel}
                </label>
                <select
                  value={settings.filenamePattern}
                  onChange={(e) =>
                    onUpdateSettings({
                      filenamePattern: e.target.value as AppSettings['filenamePattern'],
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#D8DCE0] bg-white"
                >
                  <option value="date-category">2026-12-22_Category_001.pdf</option>
                  <option value="category-date">Category_2026-12-22_001.pdf</option>
                </select>
              </div>
            </div>
          </section>
        </div>

        <div className="px-6 py-3.5 border-t border-[#E4E6E8] bg-[#F7F7F5] flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-[#14171A] text-white text-[12.5px] font-semibold hover:bg-[#2A2F35] cursor-pointer"
          >
            {t.done}
          </button>
        </div>
      </div>
    </div>
  );
}
