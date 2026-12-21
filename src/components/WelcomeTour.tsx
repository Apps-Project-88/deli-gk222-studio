import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, X, PlayCircle, Sparkles } from 'lucide-react';

interface TourStep {
  target: string;
  title: string;
  body: string;
  tip?: string;
}

const STEPS: TourStep[] = [
  {
    target: 'brand',
    title: 'Welcome to DeliScan Studio (GK222 English)',
    body: 'A fast, English overhead scanner studio built for your Deli GK222. Works on both Windows & Mac with zero Chinese drivers—and can be installed as an offline desktop app.',
    tip: 'Plug in your GK222 via USB and Chrome/Edge detects it automatically.',
  },
  {
    target: 'save-folder',
    title: '1. Pick Your Save Folder Once',
    body: 'Choose a root folder (like "Scans") in Chrome or Edge. DeliScan will automatically create a subfolder for every Category and save multi-page PDFs silently without popups.',
    tip: 'On Safari/Firefox, PDFs download automatically with category prefixes.',
  },
  {
    target: 'stage',
    title: '2. Live GK222 View & Auto-Crop',
    body: 'Place any receipt, invoice, book, or ID on your scanner mat. The green frame automatically tracks paper edges, straightens tilt, and cleans shadows to crisp white.',
  },
  {
    target: 'trigger-bar',
    title: '3. Hands-Free Continuous Scanning',
    body: 'Switch between Auto-Detect (waits for you to flip a page, pauses until your hand leaves, then snaps automatically), Manual (Left-Click / Spacebar), or Interval Timer.',
  },
  {
    target: 'stage',
    title: '4. The Magic Right-Click Category Menu',
    body: 'Keep scanning continuously without touching the keyboard. Whenever the document type changes, simply Right-Click anywhere on the camera view to pick or "+ Add" a category—it saves the current PDF and starts the next one!',
    tip: 'You can also right-click any scanned page thumbnail on the right to move it to another category.',
  },
  {
    target: 'size-filter',
    title: '5. Tiny Print-Ready Files & Smart Modes',
    body: 'Pick "Petty Receipt · Ultra-Light" (~40–75 KB/page) so small receipts never waste storage, or "Print & View" for crisp A4 docs. Switch to ID Card (Front+Back), Multi-Receipt Split, or Book Split anytime.',
  },
  {
    target: 'batch-panel',
    title: '6. Searchable OCR, AI Naming & Video Guide',
    body: 'Enable Offline OCR (English, Malay & Chinese) for searchable PDFs, or paste your own Gemini API key in Settings for 1-click AI Smart Naming. Ready to see it in action?',
  },
];

interface WelcomeTourProps {
  open: boolean;
  onClose: () => void;
  onOpenGuide: () => void;
}

export function WelcomeTour({ open, onClose, onOpenGuide }: WelcomeTourProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    if (!open) {
      setStepIdx(0);
      return;
    }
    const measure = () => {
      const target = STEPS[stepIdx]?.target;
      const el = document.querySelector(`[data-tour="${target}"]`);
      if (el) {
        setRect(el.getBoundingClientRect());
      } else {
        setRect(null);
      }
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [open, stepIdx]);

  if (!open) return null;

  const step = STEPS[stepIdx];
  const isLast = stepIdx === STEPS.length - 1;

  // Smart card placement near highlighted element without going offscreen
  const cardW = 360;
  const cardH = 240;
  let cardLeft = window.innerWidth / 2 - cardW / 2;
  let cardTop = window.innerHeight / 2 - cardH / 2;

  if (rect) {
    const preferBelow = rect.bottom + 16 + cardH < window.innerHeight;
    const preferRight = rect.right + 16 + cardW < window.innerWidth;
    const preferLeft = rect.left - 16 - cardW > 12;

    if (rect.width > window.innerWidth * 0.45 && rect.height > window.innerHeight * 0.45) {
      // Large stage highlight -> float neatly at bottom-center of stage
      cardLeft = Math.min(window.innerWidth - cardW - 16, Math.max(16, rect.left + 28));
      cardTop = Math.min(window.innerHeight - cardH - 16, Math.max(76, rect.top + 28));
    } else if (preferBelow) {
      cardTop = rect.bottom + 14;
      cardLeft = Math.min(window.innerWidth - cardW - 16, Math.max(16, rect.left));
    } else if (preferLeft) {
      cardLeft = rect.left - cardW - 14;
      cardTop = Math.min(window.innerHeight - cardH - 16, Math.max(16, rect.top));
    } else if (preferRight) {
      cardLeft = rect.right + 14;
      cardTop = Math.min(window.innerHeight - cardH - 16, Math.max(16, rect.top));
    } else {
      cardTop = Math.max(16, rect.top - cardH - 14);
      cardLeft = Math.min(window.innerWidth - cardW - 16, Math.max(16, rect.left));
    }
  }

  return (
    <div className="fixed inset-0 z-50 pointer-events-auto">
      {/* Dimmed backdrop with spotlight cutout */}
      <div className="absolute inset-0 bg-black/45 transition-opacity" onClick={onClose} />

      {rect && (
        <div
          style={{
            left: rect.left - 5,
            top: rect.top - 5,
            width: rect.width + 10,
            height: rect.height + 10,
          }}
          className="fixed rounded-xl border-2 border-[#D93829] shadow-[0_0_0_9999px_rgba(20,23,26,0.48)] pointer-events-none transition-all duration-200"
        />
      )}

      {/* Floating Tour Card */}
      <div
        style={{ left: cardLeft, top: cardTop, width: cardW }}
        className="fixed z-10 bg-white rounded-2xl border border-[#E4E6E8] shadow-2xl p-5 transition-all duration-200"
      >
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#D93829] bg-[#FFF5F4] px-2 py-0.5 rounded-full">
            <Sparkles className="w-3 h-3" />
            Step {stepIdx + 1} of {STEPS.length}
          </span>
          <button
            onClick={onClose}
            className="text-[#9CA3AF] hover:text-[#14171A] p-1 rounded-md cursor-pointer"
            title="Skip Tour"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <h3 className="font-semibold text-[15px] text-[#14171A] mb-1.5">{step.title}</h3>
        <p className="text-[12.5px] leading-relaxed text-[#4B5563]">{step.body}</p>

        {step.tip && (
          <div className="mt-2.5 px-3 py-2 rounded-lg bg-[#F7F7F5] border border-[#E4E6E8] text-[11.5px] text-[#374151]">
            <span className="font-semibold text-[#14171A]">Tip:</span> {step.tip}
          </div>
        )}

        {/* Progress Dots + Controls */}
        <div className="mt-4 pt-3 border-t border-[#EFEFEF] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {STEPS.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all ${
                  i === stepIdx ? 'w-5 bg-[#D93829]' : 'w-1.5 bg-[#D8DCE0]'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {stepIdx > 0 && (
              <button
                onClick={() => setStepIdx((i) => i - 1)}
                className="px-2.5 py-1.5 rounded-lg text-[12px] font-medium border border-[#E4E6E8] text-[#4B5563] hover:text-[#14171A] flex items-center gap-0.5 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Back
              </button>
            )}

            {isLast ? (
              <>
                <button
                  onClick={() => {
                    onClose();
                    onOpenGuide();
                  }}
                  className="px-3 py-1.5 rounded-lg text-[12px] font-semibold bg-[#14171A] text-white hover:bg-[#2B3036] flex items-center gap-1.5 cursor-pointer"
                >
                  <PlayCircle className="w-3.5 h-3.5 text-[#F87171]" />
                  Watch Video
                </button>
                <button
                  onClick={onClose}
                  className="px-3 py-1.5 rounded-lg text-[12px] font-semibold bg-[#D93829] text-white hover:bg-[#B82C20] cursor-pointer"
                >
                  Start Scanning
                </button>
              </>
            ) : (
              <button
                onClick={() => setStepIdx((i) => i + 1)}
                className="px-3.5 py-1.5 rounded-lg text-[12px] font-semibold bg-[#D93829] text-white hover:bg-[#B82C20] flex items-center gap-0.5 cursor-pointer"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
