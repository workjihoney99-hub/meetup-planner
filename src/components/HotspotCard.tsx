"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react";
import type { HotspotRecommendation } from "@/lib/types";
import type { MyLocation } from "@/lib/client";
import { directionsUrl, KAKAO_JS_KEY, loadKakaoMaps, nearbyPlaces, resolveAnchor, type NearbyPlace } from "@/lib/kakao";
import { getPurpose } from "@/lib/purposes";
import Icon from "./Icon";

export default function HotspotCard({ spot, rank, open, onToggle, myLoc, highlight, children, purpose }: {
  purpose: string;
  spot: HotspotRecommendation;
  rank?: number;
  open: boolean;
  onToggle: () => void;
  myLoc: MyLocation | null;
  highlight?: boolean;
  children?: React.ReactNode;
}) {
  const tabs = getPurpose(purpose).tabs;
  const [kind, setKind] = useState(tabs[0].id);
  const [places, setPlaces] = useState<Record<string, NearbyPlace[]>>({});
  const tab = tabs.find((t) => t.id === kind) ?? tabs[0];
  const [center, setCenter] = useState<{ lat: number; lng: number }>({ lat: spot.lat, lng: spot.lng });
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || places[kind] || !KAKAO_JS_KEY) return;
    let alive = true;
    loadKakaoMaps()
      .then(async (kakao: any) => {
        const c = (await resolveAnchor(kakao, spot.anchor)) ?? { lat: spot.lat, lng: spot.lng };
        const list = await nearbyPlaces(kakao, c.lat, c.lng, tab.query);
        if (alive) { setCenter(c); setPlaces((p) => ({ ...p, [kind]: list })); }
      })
      .catch(() => { if (alive) setError("장소를 불러오지 못했어요."); });
    return () => { alive = false; };
  }, [open, kind, places, spot, tab]);

  const list = places[kind];
  const from = myLoc ? { name: "내 출발지", lat: myLoc.lat, lng: myLoc.lng } : null;

  return (
    <div className={`card overflow-hidden p-0 ${highlight ? "ring-2 ring-accent" : ""}`}>
      <button className="flex w-full items-center gap-4 px-5 py-4 text-left" onClick={onToggle} aria-expanded={open}>
        {rank !== undefined && (
          <span className={`tnum flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${rank === 1 ? "bg-accent text-white" : "bg-slate-100 text-slate-500"}`}>{rank}</span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-bold tracking-[-0.02em]">{spot.name}</span>
          <span className="block text-[13px] text-slate-500">
            {spot.anchor}{spot.maxKm > 0 && `, 가장 먼 사람 ${spot.maxKm}km`}
          </span>
        </span>
        <Icon name="chevronDown" size={20} className={`shrink-0 text-slate-400 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {children}
      {open && (
        <div className="border-t border-line px-5 pb-5 pt-4">
          <div className="-mx-5 flex gap-1.5 overflow-x-auto px-5 pb-1">
            {tabs.map((k) => (
              <button key={k.id} onClick={() => setKind(k.id)}
                className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition ${kind === k.id ? "bg-ink text-white" : "bg-slate-100 text-slate-600"}`}>
                {k.label}
              </button>
            ))}
          </div>

          {!KAKAO_JS_KEY ? (
            <p className="py-4 text-sm text-slate-500">카카오 키가 설정되면 주변 가게가 보여요.</p>
          ) : error ? (
            <p className="py-4 text-sm text-rose-600">{error}</p>
          ) : !list ? (
            <p className="py-4 text-sm text-slate-400">불러오는 중</p>
          ) : list.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">근처에서 찾지 못했어요.</p>
          ) : (
            <ul className="mt-2 divide-y divide-line">
              {list.map((p) => (
                <li key={p.id} className="py-3.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <a href={p.url} target="_blank" rel="noopener noreferrer" className="truncate text-[15px] font-semibold hover:underline">{p.name}</a>
                    <span className="tnum shrink-0 text-[13px] text-slate-400">{p.distance}m</span>
                  </div>
                  <p className="mt-0.5 truncate text-[13px] text-slate-500">{p.category}</p>
                  <div className="mt-2 flex gap-4 text-[13px] font-medium text-slate-600">
                    <a href={p.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1"><Icon name="external" size={14} />사진·메뉴</a>
                    <a href={directionsUrl(p, from)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1"><Icon name="route" size={14} />길찾기</a>
                    {p.phone && <a href={`tel:${p.phone}`} className="flex items-center gap-1"><Icon name="phone" size={14} />전화</a>}
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-3 flex gap-2">
            <a href={directionsUrl({ name: spot.anchor, ...center }, from)} target="_blank" rel="noopener noreferrer"
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-100 py-3 text-sm font-semibold">
              <Icon name="route" size={16} />{spot.anchor}까지 길찾기
            </a>
            <a href={`https://map.kakao.com/link/search/${encodeURIComponent(`${spot.anchor} ${tab.more}`)}`} target="_blank" rel="noopener noreferrer"
              className="flex items-center justify-center rounded-xl bg-slate-100 px-4 py-3 text-sm font-semibold">
              더 보기
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
