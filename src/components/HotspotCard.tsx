"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react";
import type { HotspotRecommendation } from "@/lib/types";
import type { MyLocation } from "@/lib/client";
import {
  directionsUrl, KAKAO_JS_KEY, loadKakaoMaps, nearbyPlaces, resolveAnchor, type NearbyPlace, type PlaceKind,
} from "@/lib/kakao";

const KINDS: { id: PlaceKind; label: string; word: string }[] = [
  { id: "food", label: "🍽 맛집", word: "맛집" },
  { id: "cafe", label: "☕ 카페", word: "카페" },
  { id: "bar", label: "🍻 술집", word: "술집" },
  { id: "play", label: "🎳 놀거리", word: "가볼만한곳" },
];

export default function HotspotCard({ spot, label, open, onToggle, myLoc, highlight, children }: {
  spot: HotspotRecommendation;
  label: string;
  open: boolean;
  onToggle: () => void;
  myLoc: MyLocation | null;
  highlight?: boolean;
  children?: React.ReactNode;
}) {
  const [kind, setKind] = useState<PlaceKind>("food");
  const [places, setPlaces] = useState<Partial<Record<PlaceKind, NearbyPlace[]>>>({});
  const [center, setCenter] = useState<{ lat: number; lng: number }>({ lat: spot.lat, lng: spot.lng });
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || places[kind] || !KAKAO_JS_KEY) return;
    let alive = true;
    loadKakaoMaps()
      .then(async (kakao: any) => {
        const c = (await resolveAnchor(kakao, spot.anchor)) ?? { lat: spot.lat, lng: spot.lng };
        const list = await nearbyPlaces(kakao, c.lat, c.lng, kind);
        if (alive) { setCenter(c); setPlaces((p) => ({ ...p, [kind]: list })); }
      })
      .catch(() => { if (alive) setError("장소를 불러오지 못했어요."); });
    return () => { alive = false; };
  }, [open, kind, places, spot]);

  const list = places[kind];
  const word = KINDS.find((k) => k.id === kind)!.word;
  const from = myLoc ? { name: "내 출발지", lat: myLoc.lat, lng: myLoc.lng } : null;

  return (
    <div className={`rounded-xl ${highlight ? "bg-amber-50 ring-1 ring-amber-300" : "bg-slate-50"}`}>
      <button className="flex w-full items-center justify-between gap-2 p-3 text-left" onClick={onToggle} aria-expanded={open}>
        <span>
          <span className="font-semibold">{label}</span>
          <span className="block text-xs text-slate-500">{spot.anchor}{spot.maxKm > 0 && ` · 가장 먼 사람 약 ${spot.maxKm}km · 평균 ${spot.avgKm}km`}</span>
        </span>
        <span className="shrink-0 text-xs text-indigo-600">{open ? "접기 ▲" : "둘러보기 ▼"}</span>
      </button>
      {children}
      {open && (
        <div className="border-t border-slate-200 px-3 pb-3 pt-2">
          <a href={directionsUrl({ name: spot.anchor, ...center }, from)} target="_blank" rel="noopener noreferrer"
            className="mb-3 block rounded-lg bg-white py-2 text-center text-sm font-semibold text-indigo-700 ring-1 ring-indigo-200">
            🧭 {from ? "내 출발지에서" : ""} {spot.anchor}까지 길찾기
          </a>
          <div className="mb-2 grid grid-cols-4 gap-1 text-xs font-semibold">
            {KINDS.map((k) => (
              <button key={k.id} onClick={() => setKind(k.id)}
                className={`rounded-full px-2 py-1 ${kind === k.id ? "bg-indigo-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}>
                {k.label}
              </button>
            ))}
          </div>
          {!KAKAO_JS_KEY ? (
            <p className="text-xs text-slate-500">카카오 키가 설정되면 주변 장소가 보여요.</p>
          ) : error ? (
            <p className="text-xs text-rose-600">{error}</p>
          ) : !list ? (
            <p className="text-xs text-slate-400">불러오는 중…</p>
          ) : list.length === 0 ? (
            <p className="text-xs text-slate-500">주변에서 찾지 못했어요.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {list.map((p) => (
                <li key={p.id} className="rounded-lg bg-white p-2 ring-1 ring-slate-200">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-semibold">{p.name}</span>
                    <span className="shrink-0 text-xs text-slate-500">{p.distance}m</span>
                  </div>
                  <p className="text-xs text-slate-500">{p.category}{p.address && ` · ${p.address}`}</p>
                  <div className="mt-2 flex gap-1 text-xs font-semibold">
                    <a href={p.url} target="_blank" rel="noopener noreferrer" className="flex-1 rounded-md bg-slate-100 py-1.5 text-center text-slate-700">📷 사진·리뷰·메뉴</a>
                    <a href={directionsUrl(p, from)} target="_blank" rel="noopener noreferrer" className="flex-1 rounded-md bg-slate-100 py-1.5 text-center text-slate-700">🧭 길찾기</a>
                    {p.phone && <a href={`tel:${p.phone}`} className="rounded-md bg-slate-100 px-2 py-1.5 text-center text-slate-700">📞 전화</a>}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <a href={`https://map.kakao.com/link/search/${encodeURIComponent(`${spot.anchor} ${word}`)}`} target="_blank" rel="noopener noreferrer"
            className="mt-2 block text-center text-xs text-indigo-600 underline">
            카카오맵에서 {spot.anchor} {word} 더 보기
          </a>
        </div>
      )}
    </div>
  );
}
