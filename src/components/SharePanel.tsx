"use client";

import { todayKST } from "@/lib/dates";

import { useState } from "react";
import type { MeetingView } from "@/lib/types";
import { hostUrl, loadHostKey, meetingUrl } from "@/lib/client";
import { periodLabel } from "@/lib/logic";
import { useEffect } from "react";
import { loadKakaoShare } from "@/lib/kakao";

export default function SharePanel({ view, onClose }: { view: MeetingView; onClose: () => void }) {
  const [msg, setMsg] = useState("");
  const url = meetingUrl(view.meeting.id);
  const period = periodLabel(view.meeting.dates, todayKST().slice(0, 4));
  const [hostKey, setHostKey] = useState<string | null>(null);
  const [hostMsg, setHostMsg] = useState("");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHostKey(loadHostKey(view.meeting.id));
  }, [view.meeting.id]);

  async function sendHostLink() {
    if (!hostKey) return;
    const link = hostUrl(view.meeting.id, hostKey);
    try {
      const Kakao = await loadKakaoShare();
      Kakao.Share.sendDefault({
        objectType: "text",
        text: `[방장 링크] ${view.meeting.title}\n나만 열어주세요. 다른 기기에서도 날짜와 동네를 확정할 수 있어요.`,
        link: { mobileWebUrl: link, webUrl: link },
        buttonTitle: "방장으로 열기",
      });
    } catch {
      await navigator.clipboard.writeText(link).catch(() => {});
      setHostMsg("방장 링크를 복사했어요. 나에게만 보내두세요.");
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setMsg("링크를 복사했어요");
    } catch {
      setMsg("복사하지 못했어요. 링크를 길게 눌러 복사해주세요.");
    }
  }

  async function kakao() {
    try {
      const Kakao = await loadKakaoShare();
      Kakao.Share.sendDefault({
        objectType: "text",
        text: `${view.meeting.title}\n${period} 중에 되는 날을 골라주세요.`,
        link: { mobileWebUrl: url, webUrl: url },
        buttonTitle: "날짜 고르기",
      });
    } catch {
      // 키가 없거나 SDK를 못 불러오면 휴대폰 기본 공유로 대신한다
      if (navigator.share) {
        navigator.share({ title: view.meeting.title, text: `${period} 중에 되는 날을 골라주세요.`, url }).catch(() => {});
      } else {
        copy();
      }
    }
  }

  return (
    <section className="card flex flex-col gap-4">
      <div>
        <h2 className="text-[19px] font-bold tracking-[-0.03em]">친구들에게 링크를 보내주세요</h2>
        <p className="mt-1 text-sm text-slate-500">받은 사람은 이름만 쓰고 바로 참여해요.</p>
      </div>
      <button onClick={copy} className="flex items-center justify-between gap-3 rounded-xl bg-slate-100 px-4 py-3 text-left">
        <span className="truncate text-sm text-slate-600">{url.replace(/^https?:\/\//, "")}</span>
        <span className="shrink-0 text-sm font-semibold">복사</span>
      </button>
      <button className="btn-kakao" onClick={kakao}>카카오톡으로 보내기</button>
      {hostKey && (
        <div className="mt-2 border-t border-line pt-4">
          <p className="font-semibold">방장 링크</p>
          <p className="mt-1 text-sm leading-relaxed text-slate-500">
            다른 폰이나 PC에서도 확정하려면 이 링크를 카톡 나와의 채팅에 보내두세요. 친구에게는 보내지 마세요.
          </p>
          <div className="mt-3 flex gap-2">
            <button className="flex-1 rounded-xl bg-slate-100 py-3 text-sm font-semibold" onClick={sendHostLink}>나에게 보내기</button>
            <button className="flex-1 rounded-xl bg-slate-100 py-3 text-sm font-semibold"
              onClick={() => navigator.clipboard.writeText(hostUrl(view.meeting.id, hostKey)).then(() => setHostMsg("방장 링크를 복사했어요. 나에게만 보내두세요."), () => {})}>
              복사
            </button>
          </div>
          {hostMsg && <p className="mt-2 text-[13px] text-slate-500">{hostMsg}</p>}
        </div>
      )}
      {msg ? <p className="-mt-1 text-center text-[13px] text-slate-500">{msg}</p> : (
        <button className="-mt-1 text-[13px] text-slate-400" onClick={onClose}>나중에 할게요</button>
      )}
    </section>
  );
}
