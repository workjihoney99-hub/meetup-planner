"use client";

import { useState } from "react";
import type { MeetingView } from "@/lib/types";
import { meetingUrl } from "@/lib/client";
import { KAKAO_JS_KEY, loadKakaoShare } from "@/lib/kakao";
import { dateLabel } from "@/lib/logic";

export default function SharePanel({ view, onClose }: { view: MeetingView; onClose: () => void }) {
  const [msg, setMsg] = useState("");
  const url = meetingUrl(view.meeting.id);
  const { dates } = view.meeting;
  const period = dates.length === 1 ? dateLabel(dates[0]) : `${dateLabel(dates[0])} ~ ${dateLabel(dates.at(-1)!)}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setMsg("링크를 복사했어요.");
    } catch {
      setMsg("복사하지 못했어요. 링크를 길게 눌러 복사해주세요.");
    }
  }

  async function kakao() {
    try {
      const Kakao = await loadKakaoShare();
      Kakao.Share.sendDefault({
        objectType: "text",
        text: `📅 ${view.meeting.title}\n${period} 중에 되는 시간을 골라주세요!`,
        link: { mobileWebUrl: url, webUrl: url },
        buttonTitle: "시간 고르러 가기",
      });
    } catch {
      // 키가 없거나 SDK를 못 불러오면 휴대폰 기본 공유로 대신한다
      if (navigator.share) {
        navigator.share({ title: view.meeting.title, text: `${period} 중에 되는 시간을 골라주세요!`, url }).catch(() => {});
      } else {
        copy();
      }
    }
  }

  return (
    <section className="card flex flex-col gap-3 border-indigo-200 bg-indigo-50/50">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">친구들에게 링크를 보내주세요</h2>
        <button onClick={onClose} className="text-slate-400" aria-label="닫기">✕</button>
      </div>
      <div className="flex gap-2">
        <input readOnly value={url} className="input bg-white text-sm" onFocus={(e) => e.target.select()} aria-label="모임 링크" />
        <button className="btn-ghost shrink-0" onClick={copy}>복사</button>
      </div>
      <button className="btn-kakao" onClick={kakao}>카카오톡으로 공유{KAKAO_JS_KEY ? "" : "하기"}</button>
      {msg && <p className="text-xs text-slate-600">{msg}</p>}
    </section>
  );
}
