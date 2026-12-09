"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react";
import type { HotspotRecommendation } from "@/lib/types";
import { KAKAO_JS_KEY, loadKakaoMaps, nearbyPlaces, resolveAnchor, type NearbyPlace } from "@/lib/kakao";

type Kind = "FD6" | "CE7";

export default function HotspotCard({ spot, rank, open, onToggle }: {
  spot: HotspotRecommendation; rank: number; open: boolean; onToggle: () => void;
}) {
  const [kind, setKind] = useState<Kind>("FD6");
  const [places, setPlaces] = useState<Record<Kind, NearbyPlace[] | null>>({ FD6: null, CE7: null });
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || places[kind] || !KAKAO_JS_KEY) return;
    let alive = true;
    loadKakaoMaps()
      .then(async (kakao: any) => {
        const center = (await resolveAnchor(kakao, spot.anchor)) ?? { lat: spot.lat, lng: spot.lng };
        const list = await nearbyPlaces(kakao, center.lat, center.lng, kind);
        if (alive) setPlaces((p) => ({ ...p, [kind]: list }));
      })
      .catch(() => { if (alive) setError("장소를 불러오지 못했어요."); });
    return () => { alive = false; };
  }, [open, kind, places, spot]);

  const list = places[kind];
  const mapLink = `https://map.kakao.com/link/search/${encodeURIComponent(`${spot.anchor} ${kind === "FD6" ? "맛집" : "카페"}`)}`;

  return (
    <li className={`rounded-xl ${rank === 1 ? "bg-amber-50 ring-1 ring-amber-300" : "bg-slate-50"}`}>
      <button className="flex w-full items-center justify-between gap-2 p-3 text-left" onClick={onToggle} aria-expanded={open}>
        <span>
          <span className="font-semibold">{rank}. {spot.name}</span>
          <span className="block text-xs text-slate-500">{spot.anchor} · 가장 먼 사람 약 {spot.maxKm}km · 평균 {spot.avgKm}km</span>
        </span>
        <span className="shrink-0 text-xs text-indigo-600">{open ? "접기 ▲" : "맛집·카페 ▼"}</span>
      </button>
      {open && (
        <div className="border-t border-slate-200 px-3 pb-3 pt-2">
          <div className="mb-2 flex gap-1 text-xs font-semibold">
            {(["FD6", "CE7"] as const).map((k) => (
              <button key={k} onClick={() => setKind(k)}
                className={`rounded-full px-3 py-1 ${kind === k ? "bg-indigo-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}>
                {k === "FD6" ? "🍽 맛집" : "☕ 카페"}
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
            <ul className="divide-y divide-slate-200">
              {list.map((p) => (
                <li key={p.id}>
                  <a href={p.url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-2 py-2">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{p.name}</span>
                      <span className="block text-xs text-slate-500">{p.category} · {p.distance}m</span>
                    </span>
                    <span className="shrink-0 text-xs text-indigo-600">리뷰 보기 ›</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
          <a href={mapLink} target="_blank" rel="noopener noreferrer" className="mt-2 block text-center text-xs text-indigo-600 underline">
            카카오맵에서 {spot.anchor} {kind === "FD6" ? "맛집" : "카페"} 더 보기
          </a>
        </div>
      )}
    </li>
  );
}
