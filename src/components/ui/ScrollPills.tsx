'use client';

import { useRef, type ReactNode } from 'react';

/** Stile dei bottoni "pillola" (come i filtri giornata dei tornei). */
export function pillClassName(selected: boolean) {
  return `grow shrink-0 whitespace-nowrap px-4 py-2 rounded-lg border text-sm font-semibold transition-colors ${
    selected
      ? 'border-[#023047] bg-[#023047] text-white'
      : 'border-secondary bg-secondary text-white hover:opacity-90'
  }`;
}

/** Riga di filtri a scorrimento orizzontale (trascinabile col mouse, scrollbar nascosta). */
export default function ScrollPills({ children, role }: { children: ReactNode; role?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const moved = useRef(false);
  const startX = useRef(0);
  const startScroll = useRef(0);

  return (
    <div
      ref={ref}
      role={role}
      className="flex gap-2 overflow-x-auto pb-1 scrollbar-none [&::-webkit-scrollbar]:hidden cursor-grab active:cursor-grabbing select-none"
      onMouseDown={(e) => {
        dragging.current = true;
        moved.current = false;
        startX.current = e.clientX;
        startScroll.current = ref.current?.scrollLeft ?? 0;
      }}
      onMouseMove={(e) => {
        if (!dragging.current || !ref.current) return;
        const dx = e.clientX - startX.current;
        if (Math.abs(dx) > 5) moved.current = true;
        ref.current.scrollLeft = startScroll.current - dx;
      }}
      onMouseUp={() => {
        dragging.current = false;
      }}
      onMouseLeave={() => {
        dragging.current = false;
      }}
      onClickCapture={(e) => {
        // dopo un trascinamento non far scattare il click sul bottone
        if (moved.current) {
          e.stopPropagation();
          e.preventDefault();
          moved.current = false;
        }
      }}
    >
      {children}
    </div>
  );
}
