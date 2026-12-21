import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Plus,
  FilePlus2,
  Undo2,
  Pause,
  Play,
  RotateCw,
  Trash2,
  Crop,
  FileSearch,
  FolderInput,
  SlidersHorizontal,
} from 'lucide-react';
import type { Category, ContextMenuState, FilterMode, ScanMode } from '../types';

interface ContextMenuProps {
  menu: ContextMenuState;
  categories: Category[];
  activeCategoryId: string;
  batchCount: number;
  isAutoRunning: boolean;
  scanMode: ScanMode;
  onClose: () => void;
  onSelectCategory: (catId: string) => void;
  onAddCategory: (name: string) => void;
  onStartNewDoc: () => void;
  onUndoLastPage: () => void;
  onToggleContinuous: () => void;
  onRotateCamera: () => void;
  onChangeScanMode: (mode: ScanMode) => void;
  // Page-specific actions
  onMovePageToCategory: (pageId: string, catId: string) => void;
  onCropPage: (pageId: string) => void;
  onChangePageFilter: (pageId: string, filter: FilterMode) => void;
  onRotatePage: (pageId: string) => void;
  onOcrPage: (pageId: string) => void;
  onDeletePage: (pageId: string) => void;
}

export function ContextMenu({
  menu,
  categories,
  activeCategoryId,
  batchCount,
  isAutoRunning,
  scanMode,
  onClose,
  onSelectCategory,
  onAddCategory,
  onStartNewDoc,
  onUndoLastPage,
  onToggleContinuous,
  onRotateCamera,
  onChangeScanMode,
  onMovePageToCategory,
  onCropPage,
  onChangePageFilter,
  onRotatePage,
  onOcrPage,
  onDeletePage,
}: ContextMenuProps) {
  const [newCatName, setNewCatName] = useState('');
  const [showAddInput, setShowAddInput] = useState(false);
  const [showMoveList, setShowMoveList] = useState(false);
  const [showFilterList, setShowFilterList] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setNewCatName('');
    setShowAddInput(false);
    setShowMoveList(false);
    setShowFilterList(false);
  }, [menu]);

  useEffect(() => {
    if (showAddInput) {
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [showAddInput]);

  useEffect(() => {
    if (!menu) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [menu, onClose]);

  if (!menu) return null;

  // Clamp coordinates so menu never overflows screen edges
  const menuW = 264;
  const menuH = menu.type === 'canvas' ? 430 : 320;
  const left = Math.min(window.innerWidth - menuW - 12, Math.max(12, menu.x));
  const top = Math.min(window.innerHeight - menuH - 12, Math.max(12, menu.y));

  const submitNewCategory = () => {
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    onAddCategory(trimmed);
    setNewCatName('');
    onClose();
  };

  return (
    <div
      ref={menuRef}
      style={{ left, top, width: menuW }}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed z-50 bg-white rounded-xl border border-[#D8DCE0] shadow-[0_14px_38px_rgba(20,23,26,0.18)] py-1.5 text-[12px] select-none overflow-hidden"
    >
      {menu.type === 'canvas' ? (
        <>
          <div className="px-3 py-1.5 border-b border-[#EFEFEF] flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
              {batchCount > 0 ? 'Save Batch & Switch Category' : 'Document Category'}
            </span>
            <span className="text-[10px] font-mono-num text-[#9CA3AF]">Keys 1–9</span>
          </div>

          <div className="max-h-[190px] overflow-y-auto py-1">
            {categories.map((cat, idx) => {
              const isActive = cat.id === activeCategoryId;
              return (
                <button
                  key={cat.id}
                  onClick={() => {
                    onSelectCategory(cat.id);
                    onClose();
                  }}
                  className={`w-full px-3 py-1.5 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#FFF5F4] text-[#B82C20] font-semibold'
                      : 'text-[#14171A] hover:bg-[#F5F6F7]'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span className="truncate">{cat.name}</span>
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    {idx < 9 && (
                      <span className="text-[10px] font-mono-num text-[#9CA3AF]">{idx + 1}</span>
                    )}
                    {isActive && <Check className="w-3.5 h-3.5 text-[#D93829]" />}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Inline Add Category */}
          <div className="px-2 py-1 border-y border-[#EFEFEF]">
            {showAddInput ? (
              <div className="flex items-center gap-1">
                <input
                  ref={inputRef}
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') submitNewCategory();
                  }}
                  placeholder="New category name..."
                  className="flex-1 min-w-0 px-2 py-1 text-[12px] rounded-md border border-[#D8DCE0] focus:outline-none focus:border-[#D93829]"
                />
                <button
                  onClick={submitNewCategory}
                  className="px-2 py-1 rounded-md bg-[#D93829] text-white text-[11px] font-medium hover:bg-[#B82C20] cursor-pointer"
                >
                  Add
                </button>
              </div>
            ) : (
              <button
                onClick={() => setShowAddInput(true)}
                className="w-full px-2 py-1.5 rounded-md flex items-center gap-2 text-[#D93829] font-medium hover:bg-[#FFF5F4] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add New Category...</span>
              </button>
            )}
          </div>

          {/* Quick Scanner Actions */}
          <div className="py-1">
            <button
              onClick={() => {
                onStartNewDoc();
                onClose();
              }}
              disabled={batchCount === 0}
              className="w-full px-3 py-1.5 flex items-center gap-2 text-[#14171A] hover:bg-[#F5F6F7] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <FilePlus2 className="w-3.5 h-3.5 text-[#4B5563]" />
              <span>Save &amp; Start New Doc (same category)</span>
            </button>

            <button
              onClick={() => {
                onUndoLastPage();
                onClose();
              }}
              disabled={batchCount === 0}
              className="w-full px-3 py-1.5 flex items-center gap-2 text-[#14171A] hover:bg-[#F5F6F7] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5 text-[#4B5563]" />
              <span>Undo Last Scan</span>
              <span className="ml-auto text-[10px] font-mono-num text-[#9CA3AF]">Ctrl+Z</span>
            </button>

            <button
              onClick={() => {
                onToggleContinuous();
                onClose();
              }}
              className="w-full px-3 py-1.5 flex items-center gap-2 text-[#14171A] hover:bg-[#F5F6F7] cursor-pointer"
            >
              {isAutoRunning ? (
                <Pause className="w-3.5 h-3.5 text-[#D93829]" />
              ) : (
                <Play className="w-3.5 h-3.5 text-[#2F855A]" />
              )}
              <span>{isAutoRunning ? 'Pause Continuous Scan' : 'Resume Continuous Scan'}</span>
            </button>

            <button
              onClick={() => {
                onRotateCamera();
                onClose();
              }}
              className="w-full px-3 py-1.5 flex items-center gap-2 text-[#14171A] hover:bg-[#F5F6F7] cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5 text-[#4B5563]" />
              <span>Rotate Camera 90°</span>
            </button>
          </div>

          <div className="px-3 pt-1.5 pb-1 border-t border-[#EFEFEF]">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280] mb-1">
              Quick Scan Mode
            </div>
            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  ['standard', 'Standard'],
                  ['id-card', 'ID Card F+B'],
                  ['multi-receipt', 'Multi-Receipt'],
                  ['book-split', 'Book Split'],
                ] as Array<[ScanMode, string]>
              ).map(([m, label]) => (
                <button
                  key={m}
                  onClick={() => {
                    onChangeScanMode(m);
                    onClose();
                  }}
                  className={`px-2 py-1 rounded text-[11px] font-medium border cursor-pointer ${
                    scanMode === m
                      ? 'bg-[#14171A] text-white border-[#14171A]'
                      : 'bg-[#F7F7F5] text-[#4B5563] border-[#E4E6E8] hover:text-[#14171A]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </>
      ) : (
        /* Page Thumbnail Context Menu */
        <div className="py-1">
          <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#6B7280] border-b border-[#EFEFEF] mb-1">
            Scanned Page Actions
          </div>

          <button
            onClick={() => setShowMoveList((v) => !v)}
            className="w-full px-3 py-1.5 flex items-center justify-between text-[#14171A] hover:bg-[#F5F6F7] cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <FolderInput className="w-3.5 h-3.5 text-[#D93829]" />
              <span>Move Page to Category</span>
            </span>
            <span className="text-[10px] text-[#9CA3AF]">{showMoveList ? '▾' : '▸'}</span>
          </button>

          {showMoveList && (
            <div className="bg-[#F9FAFB] border-y border-[#EFEFEF] py-1 px-2 space-y-0.5 max-h-[130px] overflow-y-auto">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => {
                    onMovePageToCategory(menu.pageId, cat.id);
                    onClose();
                  }}
                  className="w-full px-2 py-1 rounded text-left text-[11px] flex items-center gap-2 hover:bg-white cursor-pointer"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: cat.color }}
                  />
                  <span className="truncate">{cat.name}</span>
                </button>
              ))}
            </div>
          )}

          <button
            onClick={() => {
              onCropPage(menu.pageId);
              onClose();
            }}
            className="w-full px-3 py-1.5 flex items-center gap-2 text-[#14171A] hover:bg-[#F5F6F7] cursor-pointer"
          >
            <Crop className="w-3.5 h-3.5 text-[#4B5563]" />
            <span>Adjust 4-Corner Crop</span>
          </button>

          <button
            onClick={() => setShowFilterList((v) => !v)}
            className="w-full px-3 py-1.5 flex items-center justify-between text-[#14171A] hover:bg-[#F5F6F7] cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#4B5563]" />
              <span>Re-enhance Filter</span>
            </span>
            <span className="text-[10px] text-[#9CA3AF]">{showFilterList ? '▾' : '▸'}</span>
          </button>

          {showFilterList && (
            <div className="bg-[#F9FAFB] border-y border-[#EFEFEF] py-1 px-2 grid grid-cols-2 gap-1">
              {(
                [
                  ['crisp', 'Crisp White'],
                  ['original', 'Original'],
                  ['bw', 'B&W Copy'],
                  ['grayscale', 'Grayscale'],
                ] as Array<[FilterMode, string]>
              ).map(([f, label]) => (
                <button
                  key={f}
                  onClick={() => {
                    onChangePageFilter(menu.pageId, f);
                    onClose();
                  }}
                  className="px-2 py-1 rounded bg-white border border-[#E4E6E8] text-[11px] hover:border-[#14171A] cursor-pointer"
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          <button
            onClick={() => {
              onRotatePage(menu.pageId);
              onClose();
            }}
            className="w-full px-3 py-1.5 flex items-center gap-2 text-[#14171A] hover:bg-[#F5F6F7] cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5 text-[#4B5563]" />
            <span>Rotate Page 90°</span>
          </button>

          <button
            onClick={() => {
              onOcrPage(menu.pageId);
              onClose();
            }}
            className="w-full px-3 py-1.5 flex items-center gap-2 text-[#14171A] hover:bg-[#F5F6F7] cursor-pointer"
          >
            <FileSearch className="w-3.5 h-3.5 text-[#4B5563]" />
            <span>Run OCR &amp; Copy Text</span>
          </button>

          <div className="my-1 border-t border-[#EFEFEF]" />

          <button
            onClick={() => {
              onDeletePage(menu.pageId);
              onClose();
            }}
            className="w-full px-3 py-1.5 flex items-center gap-2 text-[#B82C20] hover:bg-[#FFF5F4] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete Page</span>
          </button>
        </div>
      )}
    </div>
  );
}
