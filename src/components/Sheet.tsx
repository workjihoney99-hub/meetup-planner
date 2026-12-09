"use client";

import { useEffect } from "react";
import Icon from "./Icon";

/** 아래에서 올라오는 선택 시트 (넓은 화면에서는 가운데 카드) */
export default function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button className="anim-fade absolute inset-0 bg-ink/40" aria-label="닫기" onClick={onClose} />
      <div className="anim-sheet relative w-full max-w-xl rounded-t-[28px] bg-white px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3 sm:mx-4 sm:rounded-[28px]">
        <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-slate-200 sm:hidden" />
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[19px] font-bold tracking-[-0.03em]">{title}</h2>
          <button className="-mr-2 rounded-full p-2 text-slate-400 hover:bg-slate-100" onClick={onClose} aria-label="닫기">
            <Icon name="close" size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
