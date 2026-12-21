import { useEffect, useState } from 'react';
import { X, Download, Monitor, Apple, Keyboard, MousePointerClick, CheckCircle2, Play } from 'lucide-react';
import { getStrings, type Lang } from '../lib/i18n';

interface GuideModalProps {
  lang: Lang;
  open: boolean;
  canInstallPwa: boolean;
  onClose: () => void;
  onInstallPwa: () => void;
  onStartTour: () => void;
}

export function GuideModal({
  lang,
  open,
  canInstallPwa,
  onClose,
  onInstallPwa,
  onStartTour,
}: GuideModalProps) {
  const [videoLang, setVideoLang] = useState<'en' | 'bm'>(lang);

  useEffect(() => {
    if (open) setVideoLang(lang);
  }, [open, lang]);

  if (!open) return null;
  const t = getStrings(lang);

  const videoSrc = videoLang === 'bm' ? './media/explainer-bm.mp4' : './media/explainer.mp4';
  const posterSrc =
    videoLang === 'bm' ? './media/explainer-bm-poster.jpg' : './media/explainer-poster.jpg';
  const trackSrc = videoLang === 'bm' ? './media/explainer.bm.vtt' : './media/explainer.en.vtt';

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-[#E4E6E8] shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E4E6E8] flex items-center justify-between bg-[#F7F7F5]">
          <div>
            <h2 className="font-semibold text-[16px] text-[#14171A]">{t.guideTitle}</h2>
            <p className="text-[12px] text-[#6B7280]">{t.guideSub}</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[#E5E7EB] text-[#4B5563] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* 1. Embedded Explainer Video (EN + Bahasa Melayu Bangsar) */}
          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-md bg-[#FFF5F4] text-[#D93829] flex items-center justify-center">
                  <Play className="w-3.5 h-3.5 fill-current" />
                </span>
                <h3 className="font-semibold text-[14px] text-[#14171A]">{t.explainerHeading}</h3>
              </div>
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center rounded-lg bg-[#F2F3F4] p-0.5 border border-[#E4E6E8] text-[11.5px]">
                  <button
                    type="button"
                    onClick={() => setVideoLang('en')}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                      videoLang === 'en'
                        ? 'bg-[#14171A] text-white shadow-2xs'
                        : 'text-[#4B5563] hover:text-[#14171A]'
                    }`}
                  >
                    English Video
                  </button>
                  <button
                    type="button"
                    onClick={() => setVideoLang('bm')}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                      videoLang === 'bm'
                        ? 'bg-[#D93829] text-white shadow-2xs'
                        : 'text-[#4B5563] hover:text-[#14171A]'
                    }`}
                  >
                    Bahasa Melayu (Bangsar)
                  </button>
                </div>
                <button
                  onClick={() => {
                    onClose();
                    onStartTour();
                  }}
                  className="text-[12px] font-medium text-[#D93829] hover:underline cursor-pointer"
                >
                  {t.replayTour}
                </button>
              </div>
            </div>
            <div className="rounded-xl overflow-hidden bg-[#14171A] border border-[#E4E6E8] aspect-video shadow-sm">
              <video
                key={videoLang}
                controls
                playsInline
                preload="metadata"
                poster={posterSrc}
                className="w-full h-full object-contain bg-[#14171A]"
              >
                <source src={videoSrc} type="video/mp4" />
                <track
                  kind="subtitles"
                  src={trackSrc}
                  srcLang={videoLang === 'bm' ? 'ms' : 'en'}
                  label={videoLang === 'bm' ? 'Bahasa Melayu (Bangsar)' : 'English'}
                />
                Your browser does not support HTML5 video.
              </video>
            </div>
          </section>

          {/* 2. Install & Offline Download Cards (Windows & Mac) */}
          <section className="grid md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-[#E4E6E8] p-4 bg-[#FAFBF9] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Monitor className="w-4 h-4 text-[#14171A]" />
                  <Apple className="w-4 h-4 text-[#14171A]" />
                  <h4 className="font-semibold text-[13.5px] text-[#14171A]">{t.opt1Title}</h4>
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E4F4EB] text-[#1E6B45]">
                  {t.opt1Badge}
                </span>
              </div>
              <p className="text-[12px] text-[#4B5563] leading-relaxed">{t.opt1Body}</p>
              <ul className="text-[11.5px] text-[#4B5563] space-y-1">
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#2F855A] shrink-0" />
                  <span>{t.opt1Point1}</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#2F855A] shrink-0" />
                  <span>{t.opt1Point2}</span>
                </li>
              </ul>
              {canInstallPwa ? (
                <button
                  onClick={onInstallPwa}
                  className="w-full py-2 rounded-lg bg-[#14171A] text-white text-[12.5px] font-semibold hover:bg-[#2A2F35] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  {t.installDesktopNow}
                </button>
              ) : (
                <div className="text-[11.5px] px-3 py-2 rounded-lg bg-white border border-[#E4E6E8] text-[#4B5563]">
                  {t.installChromeTip}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-[#E4E6E8] p-4 bg-white space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold text-[13.5px] text-[#14171A]">{t.opt2Title}</h4>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#F2F3F4] text-[#4B5563]">
                  {t.opt2Badge}
                </span>
              </div>
              <p className="text-[12px] text-[#4B5563] leading-relaxed">{t.opt2Body}</p>
              <div className="text-[11.5px] bg-[#F7F7F5] rounded-lg p-2.5 border border-[#E4E6E8] space-y-1 font-mono-num text-[#374151]">
                <div>• Windows: Unzip &amp; double-click <strong>Start-Windows.bat</strong></div>
                <div>• macOS: Unzip &amp; double-click <strong>Start-Mac.command</strong></div>
              </div>
              <a
                href="./downloads/deli-gk222-studio-offline.zip"
                download="deli-gk222-studio-offline.zip"
                className="w-full py-2 rounded-lg bg-[#D93829] text-white text-[12.5px] font-semibold hover:bg-[#B82C20] flex items-center justify-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4" />
                {t.downloadOfflineZip}
              </a>
            </div>
          </section>

          {/* 3. Mouse & Keyboard Shortcuts */}
          <section className="rounded-xl border border-[#E4E6E8] p-4 bg-white">
            <div className="flex items-center gap-2 mb-3">
              <MousePointerClick className="w-4 h-4 text-[#D93829]" />
              <Keyboard className="w-4 h-4 text-[#4B5563]" />
              <h4 className="font-semibold text-[13.5px] text-[#14171A]">{t.shortcutsHeading}</h4>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-[12px]">
              {t.shortcuts.map(([key, desc]) => (
                <div
                  key={key}
                  className="p-2.5 rounded-lg bg-[#F7F7F5] border border-[#E4E6E8] space-y-1"
                >
                  <div className="font-mono-num font-semibold text-[11.5px] text-[#14171A]">
                    {key}
                  </div>
                  <div className="text-[11.5px] text-[#4B5563] leading-snug">{desc}</div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
