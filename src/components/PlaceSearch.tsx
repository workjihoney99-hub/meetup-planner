"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react";
import type { CandidatePlace } from "@/lib/types";
import { KAKAO_JS_KEY, loadKakaoMaps, searchPlaces, type PlaceResult } from "@/lib/kakao";
import Icon from "./Icon";

export const MAX_CANDIDATES = 5;

/** 카카오 장소 검색으로 장소를 넣는다. single이면 한 곳만 (새로 고르면 바뀜) */
export default function PlaceSearch({ places, onChange, single }: {
  places: CandidatePlace[]; onChange: (next: CandidatePlace[]) => void; single?: boolean;
}) {
  const [kakao, setKakao] = useState<any>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PlaceResult[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(KAKAO_JS_KEY ? "" : "카카오 키가 설정되면 장소를 검색할 수 있어요.");

  useEffect(() => {
    if (!KAKAO_JS_KEY) return;
    loadKakaoMaps().then(setKakao).catch(() => setError("장소 검색을 불러오지 못했어요."));
  }, []);

  // 만들기 폼 안에서도 쓰이므로 <form>을 겹치지 않고 Enter 키로 검색한다
  async function search() {
    if (!kakao || !query.trim()) return;
    setBusy(true);
    setResults(await searchPlaces(kakao, query.trim()));
    setBusy(false);
  }

  function add(r: PlaceResult) {
    const p: CandidatePlace = { id: r.id || `${r.lat},${r.lng}`, name: r.name, address: r.address, category: r.category, lat: r.lat, lng: r.lng, url: r.url };
    if (single) onChange([p]);
    else if (!places.some((x) => x.id === p.id) && places.length < MAX_CANDIDATES) onChange([...places, p]);
    setResults(null);
    setQuery("");
  }

  const full = !single && places.length >= MAX_CANDIDATES;

  return (
    <div className="flex flex-col gap-3">
      {places.length > 0 && (
        <ul className="flex flex-col gap-2">
          {places.map((p, i) => (
            <li key={p.id} className="flex items-center gap-3 rounded-2xl bg-slate-100 px-4 py-3">
              {!single && <span className="tnum w-4 shrink-0 text-sm font-semibold text-slate-400">{i + 1}</span>}
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{p.name}</span>
                <span className="block truncate text-[13px] text-slate-500">{[p.category, p.address].filter(Boolean).join(", ")}</span>
              </span>
              <button type="button" aria-label={`${p.name} 빼기`} className="-mr-1 rounded-full p-1.5 text-slate-400 hover:bg-white"
                onClick={() => onChange(places.filter((x) => x.id !== p.id))}>
                <Icon name="close" size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {!full && (
        <div className="relative">
          <Icon name="search" size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input pl-10 pr-16" value={query} onChange={(e) => setQuery(e.target.value)} disabled={!kakao}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); search(); } }}
            enterKeyHint="search" aria-label="장소 검색"
            placeholder={single ? (places.length ? "다른 곳으로 바꾸기" : "가게 이름이나 역 검색") : places.length ? "후보 더 넣기" : "가게 이름이나 역 검색"} />
          <button type="button" onClick={search} disabled={!kakao || !query.trim()}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg px-3 py-1.5 text-sm font-semibold text-indigo-600 disabled:text-slate-300">검색</button>
        </div>
      )}
      {busy && <p className="px-1 text-sm text-slate-400">찾는 중</p>}
      {results && (results.length === 0 ? <p className="px-1 text-sm text-slate-500">검색 결과가 없어요.</p> : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl ring-1 ring-line">
          {results.map((r) => (
            <li key={`${r.id}-${r.lat}`}>
              <button type="button" className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50" onClick={() => add(r)}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold">{r.name}</span>
                  <span className="block truncate text-[13px] text-slate-500">{[r.category, r.address].filter(Boolean).join(", ")}</span>
                </span>
                <span className="shrink-0 text-sm font-semibold text-indigo-600">{single ? "선택" : "추가"}</span>
              </button>
            </li>
          ))}
        </ul>
      ))}
      {error && <p className="px-1 text-sm text-slate-500">{error}</p>}
      {!single && <p className="px-1 text-[13px] text-slate-400">후보는 2~{MAX_CANDIDATES}곳 넣을 수 있어요.</p>}
    </div>
  );
}
