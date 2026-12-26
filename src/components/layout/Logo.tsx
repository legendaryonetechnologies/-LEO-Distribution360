import { useState } from 'react';

export function LeoBrandLogo({ collapsed = false, onDark = false }: { collapsed?: boolean; onDark?: boolean }) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="flex items-center gap-2.5 overflow-hidden">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white p-1 shadow-sm ring-1 ring-slate-200/80 dark:bg-slate-900 dark:ring-slate-700">
        {!imgFailed ? (
          <img
            src="https://www.legendaryone.in/logo.png"
            alt="Legendary One"
            className="h-full w-full object-contain"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <span className="text-xs font-extrabold tracking-tight text-royal-700">LO</span>
        )}
      </div>
      {!collapsed && (
        <div className="min-w-0 leading-tight">
          <div className={`truncate text-sm font-extrabold tracking-tight ${onDark ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
            LEO <span className={onDark ? 'text-citrus-400' : 'text-royal-700 dark:text-citrus-400'}>Distribution360</span>
          </div>
          <div className={`truncate text-[10px] font-medium ${onDark ? 'text-royal-200' : 'text-slate-500 dark:text-slate-400'}`}>
            Powered by Legendary One
          </div>
        </div>
      )}
    </div>
  );
}
