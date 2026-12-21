import { useRef, useState } from 'react';
import { X, RotateCcw, Check } from 'lucide-react';
import type { QuadPoints, ScannedPage } from '../types';
import { cloneQuad, FULL_QUAD } from '../lib/vision';

interface CropModalProps {
  page: ScannedPage | null;
  onClose: () => void;
  onApply: (pageId: string, quad: QuadPoints) => void;
}

const LABELS = ['TL', 'TR', 'BR', 'BL'];

export function CropModal({ page, onClose, onApply }: CropModalProps) {
  const [quad, setQuad] = useState<QuadPoints>(() =>
    page ? cloneQuad(page.quad) : cloneQuad(FULL_QUAD)
  );
  const [dragging, setDragging] = useState<number | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  if (!page) return null;

  const updatePoint = (clientX: number, clientY: number, idx: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = Math.max(0.005, Math.min(0.995, (clientX - rect.left) / rect.width));
    const y = Math.max(0.005, Math.min(0.995, (clientY - rect.top) / rect.height));
    setQuad((prev) => {
      const next = cloneQuad(prev);
      next[idx] = { x, y };
      return next;
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-[#E4E6E8] shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-3.5 border-b border-[#E4E6E8] flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-[15px] text-[#14171A]">Adjust 4-Corner Perspective Crop</h3>
            <p className="text-[12px] text-[#6B7280]">
              Drag the 4 red corner handles to match the paper edges, then click Apply.
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[#F3F4F6] text-[#4B5563] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 bg-[#1A1D21] p-6 flex items-center justify-center overflow-hidden">
          <div
            ref={stageRef}
            onPointerMove={(e) => {
              if (dragging !== null) updatePoint(e.clientX, e.clientY, dragging);
            }}
            onPointerUp={() => setDragging(null)}
            onPointerLeave={() => setDragging(null)}
            className="relative inline-block max-h-[62vh] select-none touch-none"
          >
            <img
              src={page.rawDataUrl}
              alt="Raw capture"
              draggable={false}
              className="max-h-[62vh] max-w-full block rounded shadow-lg pointer-events-none"
            />
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
            >
              <polygon
                points={quad.map((p) => `${p.x * 100},${p.y * 100}`).join(' ')}
                fill="rgba(217, 56, 41, 0.14)"
                stroke="#D93829"
                strokeWidth="0.6"
              />
            </svg>
            {quad.map((p, idx) => (
              <div
                key={idx}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDragging(idx);
                }}
                style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#D93829] border-2 border-white shadow-md flex items-center justify-center text-[9px] font-bold text-white cursor-grab active:cursor-grabbing"
              >
                {LABELS[idx]}
              </div>
            ))}
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[#E4E6E8] flex items-center justify-between bg-[#F7F7F5]">
          <button
            onClick={() => setQuad(cloneQuad(FULL_QUAD))}
            className="px-3 py-1.5 rounded-lg text-[12px] font-medium bg-white border border-[#E4E6E8] text-[#4B5563] hover:text-[#14171A] flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset to Full Frame
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg text-[12px] font-medium bg-white border border-[#E4E6E8] text-[#4B5563] hover:text-[#14171A] cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                onApply(page.id, quad);
                onClose();
              }}
              className="px-4 py-1.5 rounded-lg text-[12px] font-semibold bg-[#D93829] text-white hover:bg-[#B82C20] flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Apply Straighten &amp; Crop
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
