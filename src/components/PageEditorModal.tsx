import { useCallback, useEffect, useRef, useState } from 'react';
import {
  X,
  Hand,
  PenTool,
  Highlighter,
  Eraser,
  Square,
  Type,
  ZoomIn,
  ZoomOut,
  Maximize2,
  RotateCw,
  Undo2,
  Redo2,
  RotateCcw,
  Crop,
  Check,
  AlignVerticalJustifyCenter,
  Clock,
  FileText,
} from 'lucide-react';
import type { ScannedPage } from '../types';
import { autoDeskewCanvas, compressToJpeg, rotateCanvas } from '../lib/vision';
import { getStrings, type Lang } from '../lib/i18n';
import { Tip } from './Tip';

type EditorTool = 'pan' | 'pen' | 'highlight' | 'whiteout' | 'redact' | 'text';

interface PageEditorModalProps {
  lang: Lang;
  page: ScannedPage | null;
  filename: string;
  pageNumber?: number;
  onClose: () => void;
  onOpenCrop: (pageId: string) => void;
  onSaveEdited: (
    pageId: string,
    result: { processedDataUrl: string; width: number; height: number; sizeKb: number }
  ) => void;
}

const PEN_COLORS = [
  { hex: '#14171A', name: 'Black' },
  { hex: '#D93829', name: 'Red' },
  { hex: '#2563EB', name: 'Blue' },
  { hex: '#1E6B45', name: 'Green' },
  { hex: '#D97706', name: 'Orange' },
];

const HIGHLIGHT_COLORS = [
  { hex: '#FACC15', name: 'Yellow' },
  { hex: '#4ADE80', name: 'Green' },
  { hex: '#FB7185', name: 'Pink' },
];

function formatEditorDateTime(ts: number): string {
  const d = new Date(ts);
  const datePart = d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timePart = d.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  return `${datePart}, ${timePart}`;
}

export function PageEditorModal({
  lang,
  page,
  filename,
  pageNumber,
  onClose,
  onOpenCrop,
  onSaveEdited,
}: PageEditorModalProps) {
  const t = getStrings(lang);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scrollWrapRef = useRef<HTMLDivElement | null>(null);

  const [tool, setTool] = useState<EditorTool>('pen');
  const [penColor, setPenColor] = useState('#D93829');
  const [highlightColor, setHighlightColor] = useState('#FACC15');
  const [redactColor, setRedactColor] = useState<'#14171A' | '#FFFFFF'>('#14171A');
  const [brushSize, setBrushSize] = useState(6);
  const [zoom, setZoom] = useState(1);

  const [undoCount, setUndoCount] = useState(0);
  const [redoCount, setRedoCount] = useState(0);
  const historyRef = useRef<ImageData[]>([]);
  const histIdxRef = useRef(-1);
  const initialImgRef = useRef<HTMLImageElement | null>(null);

  // Drawing / dragging refs
  const drawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const rectStartRef = useRef<{ x: number; y: number } | null>(null);
  const rectSnapshotRef = useRef<ImageData | null>(null);
  const panStartRef = useRef<{ x: number; y: number; sl: number; st: number } | null>(null);

  // Inline text stamp popover
  const [textInput, setTextInput] = useState<{
    x: number;
    y: number;
    screenX: number;
    screenY: number;
    val: string;
  } | null>(null);

  const syncHistoryCounts = useCallback(() => {
    setUndoCount(Math.max(0, histIdxRef.current));
    setRedoCount(Math.max(0, historyRef.current.length - 1 - histIdxRef.current));
  }, []);

  const pushSnapshot = useCallback(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const snap = ctx.getImageData(0, 0, c.width, c.height);
    const next = historyRef.current.slice(0, histIdxRef.current + 1);
    next.push(snap);
    if (next.length > 25) next.shift();
    historyRef.current = next;
    histIdxRef.current = next.length - 1;
    syncHistoryCounts();
  }, [syncHistoryCounts]);

  // Load page image onto full-res canvas whenever modal opens
  useEffect(() => {
    if (!page) return;
    setZoom(1);
    setTool('pen');
    setTextInput(null);
    const img = new Image();
    img.onload = () => {
      initialImgRef.current = img;
      const c = canvasRef.current;
      if (!c) return;
      c.width = img.naturalWidth || img.width;
      c.height = img.naturalHeight || img.height;
      const ctx = c.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0);
      historyRef.current = [ctx.getImageData(0, 0, c.width, c.height)];
      histIdxRef.current = 0;
      syncHistoryCounts();
    };
    img.src = page.processedDataUrl;
  }, [page, syncHistoryCounts]);

  const handleUndo = useCallback(() => {
    const c = canvasRef.current;
    if (!c || histIdxRef.current <= 0) return;
    histIdxRef.current -= 1;
    const snap = historyRef.current[histIdxRef.current];
    if (snap) {
      c.width = snap.width;
      c.height = snap.height;
      c.getContext('2d')!.putImageData(snap, 0, 0);
    }
    syncHistoryCounts();
  }, [syncHistoryCounts]);

  const handleRedo = useCallback(() => {
    const c = canvasRef.current;
    if (!c || histIdxRef.current >= historyRef.current.length - 1) return;
    histIdxRef.current += 1;
    const snap = historyRef.current[histIdxRef.current];
    if (snap) {
      c.width = snap.width;
      c.height = snap.height;
      c.getContext('2d')!.putImageData(snap, 0, 0);
    }
    syncHistoryCounts();
  }, [syncHistoryCounts]);

  const handleReset = () => {
    const c = canvasRef.current;
    const img = initialImgRef.current;
    if (!c || !img) return;
    c.width = img.naturalWidth || img.width;
    c.height = img.naturalHeight || img.height;
    c.getContext('2d')!.drawImage(img, 0, 0);
    pushSnapshot();
  };

  const handleRotate90 = () => {
    const c = canvasRef.current;
    if (!c) return;
    const rotated = rotateCanvas(c, 90);
    c.width = rotated.width;
    c.height = rotated.height;
    c.getContext('2d')!.drawImage(rotated, 0, 0);
    pushSnapshot();
  };

  const handleAutoDeskew = () => {
    const c = canvasRef.current;
    if (!c) return;
    const { canvas: fixed, angleDeg } = autoDeskewCanvas(c);
    if (angleDeg !== 0) {
      c.width = fixed.width;
      c.height = fixed.height;
      c.getContext('2d')!.drawImage(fixed, 0, 0);
      pushSnapshot();
    }
  };

  // Keyboard shortcuts inside editor (Ctrl+Z, Ctrl+Y, Escape)
  useEffect(() => {
    if (!page) return;
    const onKey = (e: KeyboardEvent) => {
      if (textInput) return;
      if (e.key === 'Escape') onClose();
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))
      ) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleRedo, handleUndo, onClose, page, textInput]);

  if (!page) return null;

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current!;
    const rect = c.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * c.width) / Math.max(1, rect.width),
      y: ((e.clientY - rect.top) * c.height) / Math.max(1, rect.height),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current;
    if (!c) return;
    if (tool === 'pan') {
      const wrap = scrollWrapRef.current;
      if (!wrap) return;
      panStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        sl: wrap.scrollLeft,
        st: wrap.scrollTop,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    const pt = getCanvasPoint(e);

    if (tool === 'text') {
      setTextInput({ x: pt.x, y: pt.y, screenX: e.clientX, screenY: e.clientY, val: '' });
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    lastPtRef.current = pt;

    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    if (tool === 'redact') {
      rectStartRef.current = pt;
      rectSnapshotRef.current = ctx.getImageData(0, 0, c.width, c.height);
      return;
    }

    // Draw initial dot for crisp single-click marks
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const scaleFactor = Math.max(1, c.width / 1100);
    if (tool === 'highlight') {
      ctx.globalAlpha = 0.28;
      ctx.strokeStyle = highlightColor;
      ctx.lineWidth = brushSize * 3.4 * scaleFactor;
    } else if (tool === 'whiteout') {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = brushSize * 2.8 * scaleFactor;
    } else {
      ctx.strokeStyle = penColor;
      ctx.lineWidth = brushSize * scaleFactor;
    }
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(pt.x + 0.1, pt.y + 0.1);
    ctx.stroke();
    ctx.restore();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (tool === 'pan' && panStartRef.current && scrollWrapRef.current) {
      const dx = e.clientX - panStartRef.current.x;
      const dy = e.clientY - panStartRef.current.y;
      scrollWrapRef.current.scrollLeft = panStartRef.current.sl - dx;
      scrollWrapRef.current.scrollTop = panStartRef.current.st - dy;
      return;
    }

    if (!drawingRef.current || !canvasRef.current) return;
    const c = canvasRef.current;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    const pt = getCanvasPoint(e);

    if (tool === 'redact' && rectStartRef.current && rectSnapshotRef.current) {
      ctx.putImageData(rectSnapshotRef.current, 0, 0);
      const sx = rectStartRef.current.x;
      const sy = rectStartRef.current.y;
      ctx.save();
      ctx.fillStyle = redactColor;
      ctx.fillRect(Math.min(sx, pt.x), Math.min(sy, pt.y), Math.abs(pt.x - sx), Math.abs(pt.y - sy));
      ctx.restore();
      return;
    }

    if (!lastPtRef.current) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const scaleFactor = Math.max(1, c.width / 1100);
    if (tool === 'highlight') {
      ctx.globalAlpha = 0.09; // Smooth layered highlight without harsh streaks
      ctx.strokeStyle = highlightColor;
      ctx.lineWidth = brushSize * 3.4 * scaleFactor;
    } else if (tool === 'whiteout') {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = brushSize * 2.8 * scaleFactor;
    } else {
      ctx.strokeStyle = penColor;
      ctx.lineWidth = brushSize * scaleFactor;
    }
    ctx.beginPath();
    ctx.moveTo(lastPtRef.current.x, lastPtRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    ctx.restore();
    lastPtRef.current = pt;
  };

  const handlePointerUp = () => {
    panStartRef.current = null;
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPtRef.current = null;
    rectStartRef.current = null;
    rectSnapshotRef.current = null;
    pushSnapshot();
  };

  const commitTextStamp = () => {
    if (!textInput || !textInput.val.trim() || !canvasRef.current) {
      setTextInput(null);
      return;
    }
    const c = canvasRef.current;
    const ctx = c.getContext('2d')!;
    const scaleFactor = Math.max(1, c.width / 1100);
    const fontSize = Math.round((16 + brushSize * 1.8) * scaleFactor);
    ctx.save();
    ctx.font = `700 ${fontSize}px Inter, sans-serif`;
    ctx.fillStyle = penColor;
    ctx.textBaseline = 'middle';
    ctx.fillText(textInput.val.trim(), textInput.x, textInput.y);
    ctx.restore();
    setTextInput(null);
    pushSnapshot();
  };

  const handleSave = () => {
    const c = canvasRef.current;
    if (!c) return;
    const { dataUrl, width, height, sizeKb } = compressToJpeg(c, page.compression);
    onSaveEdited(page.id, { processedDataUrl: dataUrl, width, height, sizeKb });
    onClose();
  };

  // Compute responsive display base size
  const maxBaseH = Math.max(360, window.innerHeight - 210);
  const maxBaseW = Math.max(420, window.innerWidth - 120);
  const fitScale = Math.min(maxBaseW / Math.max(1, page.width), maxBaseH / Math.max(1, page.height), 1);
  const displayW = Math.round(page.width * fitScale * zoom);
  const displayH = Math.round(page.height * fitScale * zoom);

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-[2px] flex flex-col overflow-hidden select-none">
      {/* Document Metadata Bar: Page #, File Name, KB & Date/Time */}
      <div className="shrink-0 bg-[#FAFBF9] border-b border-[#E4E6E8] px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
        <div className="flex items-center gap-2 min-w-0">
          {pageNumber !== undefined && (
            <span className="px-1.5 py-0.5 rounded bg-[#14171A] text-white font-mono-num text-[11px] font-semibold shrink-0">
              #{pageNumber}
              {page.label ? ` · ${page.label}` : ''}
            </span>
          )}
          <div className="flex items-center gap-1.5 min-w-0 text-[#14171A] font-mono-num font-semibold">
            <FileText className="w-3.5 h-3.5 text-[#D93829] shrink-0" />
            <span className="truncate" title={`${filename}.pdf`}>
              {filename}.pdf
            </span>
          </div>
          <span className="px-1.5 py-0.5 rounded bg-[#F0F9F4] text-[#1E6B45] font-mono-num text-[11px] shrink-0">
            {page.sizeKb} KB
          </span>
        </div>
        <div className="flex items-center gap-1.5 font-mono-num text-[11.5px] text-[#4B5563] shrink-0">
          <Clock className="w-3.5 h-3.5 text-[#6B7280]" />
          <span>{formatEditorDateTime(page.createdAt)}</span>
        </div>
      </div>

      {/* Top Studio Editor Toolbar */}
      <div className="shrink-0 bg-white border-b border-[#E4E6E8] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shadow-sm">
        {/* Left: Tools */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded-xl bg-[#F2F3F4] p-0.5 border border-[#E4E6E8] text-[12px]">
            {(
              [
                ['pan', t.editorPan, Hand, t.editorPanTip],
                ['pen', t.editorPen, PenTool, t.editorPenTip],
                ['highlight', t.editorHighlight, Highlighter, t.editorHighlightTip],
                ['whiteout', t.editorWhiteout, Eraser, t.editorWhiteoutTip],
                ['redact', t.editorRedact, Square, t.editorRedactTip],
                ['text', t.editorText, Type, t.editorTextTip],
              ] as Array<[EditorTool, string, typeof Hand, string]>
            ).map(([id, label, Icon, tip]) => (
              <Tip key={id} text={tip} placement="bottom">
                <button
                  onClick={() => {
                    setTool(id);
                    setTextInput(null);
                  }}
                  className={`px-2.5 py-1.5 rounded-[9px] font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
                    tool === id
                      ? 'bg-[#14171A] text-white shadow-2xs'
                      : 'text-[#4B5563] hover:text-[#14171A]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{label}</span>
                </button>
              </Tip>
            ))}
          </div>

          {/* Contextual Color & Size Controls */}
          {(tool === 'pen' || tool === 'text') && (
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-xl bg-[#F7F7F5] border border-[#E4E6E8]">
              {PEN_COLORS.map((c) => (
                <button
                  key={c.hex}
                  onClick={() => setPenColor(c.hex)}
                  title={c.name}
                  className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                    penColor === c.hex ? 'ring-2 ring-offset-1 ring-[#14171A] scale-110' : ''
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          )}

          {tool === 'highlight' && (
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-xl bg-[#F7F7F5] border border-[#E4E6E8]">
              {HIGHLIGHT_COLORS.map((c) => (
                <button
                  key={c.hex}
                  onClick={() => setHighlightColor(c.hex)}
                  title={c.name}
                  className={`w-5 h-5 rounded-full cursor-pointer ${
                    highlightColor === c.hex ? 'ring-2 ring-offset-1 ring-[#14171A]' : ''
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          )}

          {tool === 'redact' && (
            <div className="inline-flex rounded-lg bg-[#F2F3F4] p-0.5 border border-[#E4E6E8] text-[11px]">
              <button
                onClick={() => setRedactColor('#14171A')}
                className={`px-2 py-1 rounded-md font-medium cursor-pointer ${
                  redactColor === '#14171A' ? 'bg-[#14171A] text-white' : 'text-[#4B5563]'
                }`}
              >
                Black Box
              </button>
              <button
                onClick={() => setRedactColor('#FFFFFF')}
                className={`px-2 py-1 rounded-md font-medium cursor-pointer ${
                  redactColor === '#FFFFFF' ? 'bg-white text-[#14171A] shadow-2xs' : 'text-[#4B5563]'
                }`}
              >
                White Box
              </button>
            </div>
          )}

          {tool !== 'pan' && tool !== 'redact' && (
            <div className="flex items-center gap-2 px-2.5 py-1 rounded-xl bg-[#F7F7F5] border border-[#E4E6E8] text-[11.5px]">
              <span className="text-[#4B5563] font-medium">{lang === 'bm' ? 'Saiz' : 'Size'}</span>
              <input
                type="range"
                min={2}
                max={32}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="w-20 accent-[#D93829]"
              />
              <span className="font-mono-num text-[11px] w-5 text-right">{brushSize}</span>
            </div>
          )}
        </div>

        {/* Right: Zoom, Rotate, Crop, Undo/Redo, Cancel & Confirm */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Zoom Controls */}
          <div className="inline-flex items-center rounded-xl bg-[#F7F7F5] border border-[#E4E6E8] overflow-hidden text-[11.5px]">
            <Tip text={t.editorZoomOut} placement="bottom">
              <button
                onClick={() => setZoom((z) => Math.max(0.35, Number((z - 0.25).toFixed(2))))}
                className="h-8 px-2 hover:bg-[#E5E7EB] text-[#4B5563] flex items-center cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
            </Tip>
            <Tip text={t.editorFit} placement="bottom">
              <button
                onClick={() => setZoom(1)}
                className="h-8 px-2 font-mono-num font-semibold text-[#14171A] hover:bg-[#E5E7EB] border-x border-[#E4E6E8] flex items-center gap-1 cursor-pointer"
              >
                <Maximize2 className="w-3 h-3 text-[#6B7280]" />
                {Math.round(zoom * 100)}%
              </button>
            </Tip>
            <Tip text={t.editorZoomIn} placement="bottom">
              <button
                onClick={() => setZoom((z) => Math.min(3.5, Number((z + 0.25).toFixed(2))))}
                className="h-8 px-2 hover:bg-[#E5E7EB] text-[#4B5563] flex items-center cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </Tip>
          </div>

          <Tip text={t.autoDeskewTip} placement="bottom">
            <button
              onClick={handleAutoDeskew}
              className="h-8 px-2.5 rounded-lg border border-[#B7E1CA] bg-[#F0F9F4] hover:bg-[#E4F4EB] text-[12px] font-medium text-[#1E6B45] flex items-center gap-1 cursor-pointer"
            >
              <AlignVerticalJustifyCenter className="w-3.5 h-3.5" />
              <span>{t.autoDeskewBtn}</span>
            </button>
          </Tip>

          <button
            onClick={handleRotate90}
            className="h-8 px-2.5 rounded-lg border border-[#E4E6E8] bg-white hover:bg-[#F7F7F5] text-[12px] font-medium text-[#374151] flex items-center gap-1 cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>{t.rotateLabel}</span>
          </button>

          <button
            onClick={() => {
              onClose();
              onOpenCrop(page.id);
            }}
            className="h-8 px-2.5 rounded-lg border border-[#E4E6E8] bg-white hover:bg-[#F7F7F5] text-[12px] font-medium text-[#374151] flex items-center gap-1 cursor-pointer"
          >
            <Crop className="w-3.5 h-3.5" />
            <span>{t.cropBtn}</span>
          </button>

          <button
            onClick={handleUndo}
            disabled={undoCount === 0}
            className="h-8 px-2.5 rounded-lg border border-[#E4E6E8] bg-white hover:bg-[#F7F7F5] disabled:opacity-35 text-[12px] font-medium text-[#374151] flex items-center gap-1 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Undo</span>
          </button>

          <button
            onClick={handleRedo}
            disabled={redoCount === 0}
            className="h-8 px-2.5 rounded-lg border border-[#E4E6E8] bg-white hover:bg-[#F7F7F5] disabled:opacity-35 text-[12px] font-medium text-[#374151] flex items-center gap-1 cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
            <span>Redo</span>
          </button>

          <button
            onClick={handleReset}
            className="h-8 px-2.5 rounded-lg border border-[#E4E6E8] bg-white hover:bg-[#F7F7F5] text-[12px] font-medium text-[#4B5563] flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t.reset}</span>
          </button>

          <button
            onClick={onClose}
            className="h-8 px-3 rounded-lg border border-[#E4E6E8] bg-white hover:bg-[#F7F7F5] text-[12px] font-medium text-[#4B5563] flex items-center gap-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>{t.cancel}</span>
          </button>

          <button
            onClick={handleSave}
            className="h-8 px-3.5 rounded-lg bg-[#D93829] hover:bg-[#B82C20] text-white text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{t.editorSaveBtn}</span>
          </button>
        </div>
      </div>

      {/* Main Zoomable Canvas Stage */}
      <div
        ref={scrollWrapRef}
        onWheel={(e) => {
          if (e.ctrlKey || Math.abs(e.deltaY) > 0) {
            e.preventDefault();
            const delta = e.deltaY < 0 ? 0.15 : -0.15;
            setZoom((z) => Math.max(0.35, Math.min(3.5, Number((z + delta).toFixed(2)))));
          }
        }}
        className="flex-1 overflow-auto flex items-center justify-center p-8 bg-[#181B1F]"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{ width: displayW, height: displayH }}
          className={`bg-white shadow-2xl rounded-sm touch-none shrink-0 ${
            tool === 'pan'
              ? 'cursor-grab active:cursor-grabbing'
              : tool === 'text'
                ? 'cursor-text'
                : 'cursor-crosshair'
          }`}
        />
      </div>

      {/* Inline Text Stamp Input */}
      {textInput && (
        <div
          style={{
            left: Math.min(window.innerWidth - 280, Math.max(16, textInput.screenX)),
            top: Math.min(window.innerHeight - 90, Math.max(70, textInput.screenY - 22)),
          }}
          className="fixed z-50 bg-white rounded-xl border border-[#D8DCE0] shadow-2xl p-2 flex items-center gap-1.5"
        >
          <input
            autoFocus
            type="text"
            value={textInput.val}
            onChange={(e) => setTextInput({ ...textInput, val: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitTextStamp();
              if (e.key === 'Escape') setTextInput(null);
            }}
            placeholder={t.editorTextPlaceholder}
            className="w-44 px-2 py-1 text-[12.5px] rounded-md border border-[#D8DCE0] focus:outline-none focus:border-[#D93829]"
          />
          <button
            onClick={commitTextStamp}
            className="px-2.5 py-1 rounded-md bg-[#D93829] text-white text-[11.5px] font-semibold cursor-pointer"
          >
            {t.done}
          </button>
          <button
            onClick={() => setTextInput(null)}
            className="px-2 py-1 rounded-md bg-[#F2F3F4] text-[#4B5563] text-[11.5px] cursor-pointer"
          >
            {t.cancel}
          </button>
        </div>
      )}
    </div>
  );
}
