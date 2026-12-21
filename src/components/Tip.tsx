import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface TipProps {
  text: string;
  placement?: 'top' | 'bottom';
  className?: string;
  children: React.ReactNode;
}

export function Tip({ text, placement = 'top', className = '', children }: TipProps) {
  const wrapRef = useRef<HTMLSpanElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; actualPlacement: 'top' | 'bottom' } | null>(
    null
  );

  const show = () => {
    const el = wrapRef.current;
    if (!el || !text) return;
    const r = el.getBoundingClientRect();
    const tipW = 244;
    const rawLeft = r.left + r.width / 2 - tipW / 2;
    const left = Math.max(10, Math.min(window.innerWidth - tipW - 10, rawLeft));
    const useBottom = placement === 'bottom' || r.top < 72;
    const top = useBottom ? r.bottom + 8 : r.top - 8;
    setPos({ left, top, actualPlacement: useBottom ? 'bottom' : 'top' });
  };

  const hide = () => setPos(null);

  return (
    <span
      ref={wrapRef}
      onMouseEnter={show}
      onMouseLeave={hide}
      onMouseDown={hide}
      className={`inline-flex items-center ${className}`}
    >
      {children}
      {pos &&
        createPortal(
          <div
            style={{
              left: pos.left,
              top: pos.top,
              width: 244,
              transform: pos.actualPlacement === 'top' ? 'translateY(-100%)' : 'none',
            }}
            className="fixed z-[120] pointer-events-none px-3 py-2 rounded-xl bg-[#14171A] text-white text-[11.5px] leading-snug shadow-2xl border border-white/15"
          >
            {text}
          </div>,
          document.body
        )}
    </span>
  );
}
