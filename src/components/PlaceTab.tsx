"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from "react";
import type { MeetingView } from "@/lib/types";
import { api, loadMyLocation, saveMyLocation, type Identity, type MyLocation } from "@/lib/client";
import { KAKAO_JS_KEY, loadKakaoMaps, regionName, searchPlaces, type PlaceResult } from "@/lib/kakao";
import { useMidpointInfo } from "@/lib/useMidpointInfo";
import type { LocationSource } from "@/lib/types";
import Icon from "./Icon";
import { ieyo } from "@/lib/dates";
import { Avatar } from "./Avatars";

const SEOUL_CITY_HALL = { lat: 37.5665, lng: 126.978 };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export default function PlaceTab({ view, me, onSaved }: { view: MeetingView; me: Identity; onSaved: () => void }) {
  const meetingId = view.meeting.id;
  const [kakao, setKakao] = useState<any>(null);
  const [mapError, setMapError] = useState(KAKAO_JS_KEY ? "" : "카카오 JavaScript 키가 설정되지 않아 지도를 표시할 수 없어요. '현재 위치'로는 계속 등록할 수 있어요.");
  const [myLoc, setMyLoc] = useState<MyLocation | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PlaceResult[] | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const mapEl = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const overlays = useRef<any[]>([]);
  const fitted = useRef(false);
  const midInfo = useMidpointInfo(view.midpoint);

  const others = view.participants.filter((p) => p.id !== me.participantId && p.location);
  const meOnServer = view.participants.find((p) => p.id === me.participantId)?.location ?? null;

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMyLoc(loadMyLocation(meetingId));
  }, [meetingId]);

  useEffect(() => {
    if (!KAKAO_JS_KEY) return;
    loadKakaoMaps().then(setKakao).catch((e) => {
      console.error("[kakao] 지도 SDK 로드 실패", e);
      setMapError(`지도를 불러오지 못했어요. 카카오 디벨로퍼스에 이 사이트 도메인(${window.location.origin})이 JavaScript SDK 도메인으로 등록됐는지 확인해주세요.`);
    });
  }, []);

  async function setLocation(lat: number, lng: number, source: LocationSource, label?: string) {
    setBusy(true);
    setMsg("");
    try {
      const areaLabel = label ?? (kakao ? await regionName(kakao, lat, lng) : "내 위치");
      const loc: MyLocation = { lat, lng, areaLabel, source };
      await api.saveLocation(meetingId, me, loc);
      saveMyLocation(meetingId, loc);
      setMyLoc(loc);
      setResults(null);
      setMsg(`출발지를 '${areaLabel}'(으)로 정했어요.`);
      onSaved();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "저장하지 못했어요.");
    } finally {
      setBusy(false);
    }
  }

  async function clearLocation() {
    await api.saveLocation(meetingId, me, null).catch(() => {});
    saveMyLocation(meetingId, null);
    setMyLoc(null);
    setMsg("출발지를 지웠어요.");
    onSaved();
  }

  function useGps() {
    if (!navigator.geolocation) return setMsg("이 브라우저는 위치 기능을 지원하지 않아요. 검색이나 지도에서 골라주세요.");
    setBusy(true);
    setMsg("현재 위치를 찾는 중…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation(pos.coords.latitude, pos.coords.longitude, "gps");
        map.current?.setCenter(new kakao.maps.LatLng(pos.coords.latitude, pos.coords.longitude));
      },
      (err) => {
        setBusy(false);
        setMsg(err.code === err.PERMISSION_DENIED
          ? "위치 권한이 거부됐어요. 카카오톡 안에서 열었다면 '다른 브라우저로 열기'를 하거나, 검색·지도에서 골라주세요."
          : "현재 위치를 찾지 못했어요. 검색이나 지도에서 골라주세요.");
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
    );
  }

  async function search(e: React.FormEvent) {
    e.preventDefault();
    if (!kakao || !query.trim()) return;
    const r = await searchPlaces(kakao, query.trim());
    setResults(r);
    if (r.length === 0) setMsg("검색 결과가 없어요.");
  }

  // 지도 만들기 + 클릭으로 핀 찍기
  useEffect(() => {
    if (!kakao || !mapEl.current || map.current) return;
    const start = myLoc ?? view.midpoint ?? SEOUL_CITY_HALL;
    map.current = new kakao.maps.Map(mapEl.current, { center: new kakao.maps.LatLng(start.lat, start.lng), level: 8 });
    map.current.addControl(new kakao.maps.ZoomControl(), kakao.maps.ControlPosition.RIGHT);
  }, [kakao, myLoc, view.midpoint]);

  const setLocationRef = useRef(setLocation);
  useEffect(() => { setLocationRef.current = setLocation; });
  useEffect(() => {
    if (!kakao || !map.current) return;
    const handler = (e: any) => setLocationRef.current(e.latLng.getLat(), e.latLng.getLng(), "pin");
    kakao.maps.event.addListener(map.current, "click", handler);
    return () => kakao.maps.event.removeListener(map.current, "click", handler);
  }, [kakao]);

  // 마커 그리기
  useEffect(() => {
    if (!kakao || !map.current) return;
    overlays.current.forEach((o) => o.setMap(null));
    overlays.current = [];
    const bounds = new kakao.maps.LatLngBounds();
    const chip = (lat: number, lng: number, html: string, z: number) => {
      const pos = new kakao.maps.LatLng(lat, lng);
      bounds.extend(pos);
      const o = new kakao.maps.CustomOverlay({ position: pos, content: html, yAnchor: 1.1, zIndex: z });
      o.setMap(map.current);
      overlays.current.push(o);
    };
    for (const p of others) {
      chip(p.location!.lat, p.location!.lng,
        `<div style="font-family:'Pretendard Variable',sans-serif;padding:4px 9px;border-radius:999px;background:#fff;color:#161614;font-size:12px;font-weight:600;white-space:nowrap;box-shadow:0 0 0 1px #d3cfc5">${esc(p.name)}</div>`, 1);
    }
    const mine = myLoc ?? meOnServer;
    if (mine) {
      chip(mine.lat, mine.lng,
        `<div style="font-family:'Pretendard Variable',sans-serif;padding:4px 9px;border-radius:999px;background:#161614;color:#fff;font-size:12px;font-weight:700;white-space:nowrap">나</div>`, 2);
    }
    if (view.midpoint) {
      chip(view.midpoint.lat, view.midpoint.lng,
        `<div style="font-family:'Pretendard Variable',sans-serif;padding:4px 10px;border-radius:999px;background:#2b5a42;color:#fff;font-size:12px;font-weight:700;white-space:nowrap">중간</div>`, 3);
    }
    view.hotspots.forEach((h, i) => {
      chip(h.lat, h.lng,
        `<div style="font-family:'Pretendard Variable',sans-serif;padding:4px 9px;border-radius:999px;background:${i === 0 ? "#f2622e" : "#fff"};color:${i === 0 ? "#fff" : "#f2622e"};box-shadow:0 0 0 1.5px #f2622e;font-size:12px;font-weight:700;white-space:nowrap">${esc(h.name)}</div>`, 2);
    });
    if (!fitted.current && overlays.current.length > 1) {
      map.current.setBounds(bounds, 60, 40, 40, 40);
      fitted.current = true;
    }
  }, [kakao, others, myLoc, meOnServer, view.midpoint, view.hotspots]);

  const current = myLoc ?? meOnServer;

  return (
    <section className="flex flex-col">
      <h2 className="title">어디서 출발해요?</h2>
      <p className="subtitle mt-1.5">친구들에게는 동네 이름과 대략적인 위치만 보여요.</p>

      <div className="card mt-5 flex flex-col gap-3 p-4">
        {current && (
          <div className="flex items-center gap-3 rounded-2xl bg-indigo-50 px-4 py-3">
            <Icon name="pin" size={20} className="shrink-0 text-indigo-600" />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] text-indigo-600">내 출발지</p>
              <p className="truncate font-semibold">{current.areaLabel}</p>
            </div>
            <button className="shrink-0 text-sm text-slate-500" onClick={clearLocation} disabled={busy}>지우기</button>
          </div>
        )}
        <div className="flex gap-2">
          <form onSubmit={search} className="relative flex-1">
            <Icon name="search" size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className="input pl-10" placeholder="동네나 역 이름" value={query} onChange={(e) => setQuery(e.target.value)} disabled={!kakao} aria-label="동네나 역 검색" />
          </form>
          <button className="flex h-12 shrink-0 items-center gap-1.5 rounded-xl bg-ink px-4 text-sm font-semibold text-white disabled:opacity-40" onClick={useGps} disabled={busy}>
            <Icon name="locate" size={18} /> 현재 위치
          </button>
        </div>
        {results && results.length > 0 && (
          <ul className="divide-y divide-line overflow-hidden rounded-xl ring-1 ring-line">
            {results.map((r) => (
              <li key={`${r.name}-${r.lat}-${r.lng}`}>
                <button className="w-full px-4 py-3 text-left hover:bg-slate-50" onClick={() => {
                  setLocation(r.lat, r.lng, "search", r.name);
                  map.current?.setCenter(new kakao.maps.LatLng(r.lat, r.lng));
                }}>
                  <span className="block text-[15px] font-semibold">{r.name}</span>
                  <span className="block text-[13px] text-slate-500">{r.address}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {msg && <p className="px-1 text-sm text-slate-600" aria-live="polite">{msg}</p>}

        {mapError ? (
          <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{mapError}</p>
        ) : (
          <div>
            <div ref={mapEl} className="h-72 w-full overflow-hidden rounded-2xl bg-slate-100" />
            <p className="mt-2 px-1 text-[13px] text-slate-500">지도를 누르면 그 자리가 출발지가 돼요. 주황색은 추천 동네예요.</p>
          </div>
        )}
      </div>

      <div className="mt-10">
        <h3 className="text-[19px] font-bold tracking-[-0.03em]">친구들 출발지</h3>
        <ul className="mt-3 divide-y divide-line">
          {view.participants.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-3">
              <Avatar name={p.name} size={30} />
              <span className="flex-1 font-medium">{p.name}{p.id === me.participantId && <span className="ml-1 text-[13px] text-slate-400">나</span>}</span>
              <span className={`text-sm ${p.location ? "text-slate-700" : "text-slate-400"}`}>{p.location ? p.location.areaLabel : "아직 안 정함"}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-8 rounded-3xl bg-indigo-800 p-5 text-white">
        <p className="text-sm text-white/60">모두의 중간</p>
        {view.midpoint ? (
          <>
            <p className="mt-1 text-[22px] font-bold tracking-[-0.03em]">
              {midInfo?.station ? `${midInfo.station.name} 근처` : midInfo?.region ?? "찾는 중"}
            </p>
            {midInfo?.region && midInfo.station && <p className="text-sm text-white/60">{midInfo.region}</p>}
            {view.hotspots.length > 0 && (
              <p className="mt-4 border-t border-white/15 pt-4 text-sm text-white/80">
                실제로 만나기 좋은 동네는 {ieyo(view.hotspots.map((h) => h.name).join(", "))}. 결과에서 가게까지 볼 수 있어요.
              </p>
            )}
          </>
        ) : (
          <p className="mt-1 text-[15px] text-white/80">두 명 이상 출발지를 정하면 보여드려요.</p>
        )}
      </div>
    </section>
  );
}
