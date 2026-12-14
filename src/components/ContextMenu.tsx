import React, { useEffect, useRef } from 'react';

export interface ContextMenuItem {
  id: string;
  label: string;
  shortcut?: string;
  danger?: boolean;
  disabled?: boolean;
  dividerBefore?: boolean;
  onSelect: () => void;
}

interface ContextMenuProps {
  x: number;
  y: number;
  title?: string;
  items: ContextMenuItem[];
  onClose: () => void;
}

export const ContextMenu: React.FC<ContextMenuProps> = ({
  x,
  y,
  title,
  items,
  onClose,
}) => {
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const clampedX = Math.min(x, window.innerWidth - 230);
  const clampedY = Math.min(y, window.innerHeight - Math.min(items.length * 32 + 48, 380));

  return (
    <div
      ref={menuRef}
      style={{ left: Math.max(8, clampedX), top: Math.max(8, clampedY) }}
      className="fixed z-50 min-w-[215px] rounded-md border border-slate-700 bg-[#131B2E] py-1 shadow-2xl"
      onContextMenu={(e) => e.preventDefault()}
    >
      {title && (
        <div className="border-b border-slate-800 px-3 py-1.5 text-[11px] font-semibold text-slate-400">
          {title}
        </div>
      )}
      {items.map((item) => (
        <React.Fragment key={item.id}>
          {item.dividerBefore && <div className="my-1 border-t border-slate-800" />}
          <button
            type="button"
            disabled={item.disabled}
            onClick={() => {
              if (item.disabled) return;
              item.onSelect();
              onClose();
            }}
            className={`flex w-full items-center justify-between gap-4 px-3 py-1.5 text-left text-xs transition-colors ${
              item.disabled
                ? 'cursor-not-allowed text-slate-600'
                : item.danger
                  ? 'text-red-400 hover:bg-red-500/15'
                  : 'text-slate-200 hover:bg-blue-600 hover:text-white'
            }`}
          >
            <span>{item.label}</span>
            {item.shortcut && (
              <span className="font-mono text-[10px] opacity-65">{item.shortcut}</span>
            )}
          </button>
        </React.Fragment>
      ))}
    </div>
  );
};
