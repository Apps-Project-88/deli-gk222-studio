import { X, Download, Monitor, Apple, Keyboard, MousePointerClick, CheckCircle2, Play } from 'lucide-react';

interface GuideModalProps {
  open: boolean;
  canInstallPwa: boolean;
  onClose: () => void;
  onInstallPwa: () => void;
  onStartTour: () => void;
}

export function GuideModal({
  open,
  canInstallPwa,
  onClose,
  onInstallPwa,
  onStartTour,
}: GuideModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-[#E4E6E8] shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E4E6E8] flex items-center justify-between bg-[#F7F7F5]">
          <div>
            <h2 className="font-semibold text-[16px] text-[#14171A]">
              How to Use DeliScan Studio &amp; Download for Windows / Mac
            </h2>
            <p className="text-[12px] text-[#6B7280]">
              Watch the 45-second walkthrough, install as a desktop app, or download the offline package.
            </p>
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
          {/* 1. Embedded Explainer Video */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-md bg-[#FFF5F4] text-[#D93829] flex items-center justify-center">
                  <Play className="w-3.5 h-3.5 fill-current" />
                </span>
                <h3 className="font-semibold text-[14px] text-[#14171A]">
                  Explainer Video: Continuous Right-Click Scanning in 45 Seconds
                </h3>
              </div>
              <button
                onClick={() => {
                  onClose();
                  onStartTour();
                }}
                className="text-[12px] font-medium text-[#D93829] hover:underline cursor-pointer"
              >
                Replay Interactive Tour →
              </button>
            </div>
            <div className="rounded-xl overflow-hidden bg-[#14171A] border border-[#E4E6E8] aspect-video shadow-sm">
              <video
                controls
                playsInline
                preload="metadata"
                poster="./media/explainer-poster.jpg"
                className="w-full h-full object-contain bg-[#14171A]"
              >
                <source src="./media/explainer.mp4" type="video/mp4" />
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
                  <h4 className="font-semibold text-[13.5px] text-[#14171A]">
                    Option 1: 1-Click Desktop App (Recommended)
                  </h4>
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E4F4EB] text-[#1E6B45]">
                  Zero Setup
                </span>
              </div>
              <p className="text-[12px] text-[#4B5563] leading-relaxed">
                Install DeliScan Studio directly onto your Windows Start Menu or macOS Applications Dock. Works offline and auto-saves directly into your Category folders in Chrome or Edge.
              </p>
              <ul className="text-[11.5px] text-[#4B5563] space-y-1">
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#2F855A] shrink-0" />
                  <span>Works identically on Windows 10/11 &amp; macOS (Intel &amp; Apple Silicon)</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#2F855A] shrink-0" />
                  <span>No Chinese drivers or Python needed — talks directly to GK222 USB</span>
                </li>
              </ul>
              {canInstallPwa ? (
                <button
                  onClick={onInstallPwa}
                  className="w-full py-2 rounded-lg bg-[#14171A] text-white text-[12.5px] font-semibold hover:bg-[#2A2F35] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Install Desktop App Now
                </button>
              ) : (
                <div className="text-[11.5px] px-3 py-2 rounded-lg bg-white border border-[#E4E6E8] text-[#4B5563]">
                  In Chrome or Edge, click the <strong>Install icon (⊕)</strong> in the address bar (or Menu → <em>Save &amp; Share → Install DeliScan Studio</em>).
                </div>
              )}
            </div>

            <div className="rounded-xl border border-[#E4E6E8] p-4 bg-white space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold text-[13.5px] text-[#14171A]">
                  Option 2: Download Offline ZIP (Win + Mac)
                </h4>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#F2F3F4] text-[#4B5563]">
                  Portable
                </span>
              </div>
              <p className="text-[12px] text-[#4B5563] leading-relaxed">
                Need to share the scanner app on air-gapped office PCs or without internet? Download the portable ZIP bundle containing 1-click launchers for both operating systems.
              </p>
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
                Download Offline Bundle (.zip)
              </a>
            </div>
          </section>

          {/* 3. Mouse & Keyboard Shortcuts */}
          <section className="rounded-xl border border-[#E4E6E8] p-4 bg-white">
            <div className="flex items-center gap-2 mb-3">
              <MousePointerClick className="w-4 h-4 text-[#D93829]" />
              <Keyboard className="w-4 h-4 text-[#4B5563]" />
              <h4 className="font-semibold text-[13.5px] text-[#14171A]">
                Fast One-Handed Workflow &amp; Shortcuts
              </h4>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-[12px]">
              {[
                ['Right-Click Camera', 'Switch/Add category (auto-saves current PDF) & quick actions'],
                ['Right-Click Thumbnail', 'Move scanned page to another category, crop, rotate or OCR'],
                ['Left-Click / Spacebar', 'Capture immediately (Manual mode)'],
                ['Enter', 'Finish & save current multi-page PDF'],
                ['Keys 1 – 9', 'Instant switch category (saves current batch first)'],
                ['Ctrl+Z / Cmd+Z', 'Undo / delete the last scanned page'],
              ].map(([key, desc]) => (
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
