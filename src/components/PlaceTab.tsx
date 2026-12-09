"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from "react";
import type { MeetingView } from "@/lib/types";
import { api, loadMyLocation, saveMyLocation, type Identity, type MyLocation } from "@/lib/client";
import { KAKAO_JS_KEY, loadKakaoMaps, regionName, searchPlaces, type PlaceResult } from "@/lib/kakao";
import { useMidpointInfo } from "@/lib/useMidpointInfo";
import type { LocationSource } from "@/lib/types";

const SEOUL_CITY_HALL = { lat: 37.5665, lng: 126.978 };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export default function PlaceTab({ view, me, onSaved }: { view: MeetingView; me: Identity; onSaved: () => void }) {
  const meetingId = view.meeting.id;
  const [kakao, setKakao] = useState<any>(null);
  const [mapError, setMapError] = useState(KAKAO_JS_KEY ? "" : "카카오 JavaScript 키가 설정되지 않아 지도를 표시할 수 없어요. '내 위치'로는 계속 등록할 수 있어요.");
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
        `<div style="padding:3px 8px;border-radius:999px;background:#fff;border:1px solid #46705b;color:#2c473a;font-size:12px;font-weight:600;white-space:nowrap">${esc(p.name)}</div>`, 1);
    }
    const mine = myLoc ?? meOnServer;
    if (mine) {
      chip(mine.lat, mine.lng,
        `<div style="padding:3px 8px;border-radius:999px;background:#232120;color:#fff;font-size:12px;font-weight:700;white-space:nowrap">나</div>`, 2);
    }
    if (view.midpoint) {
      chip(view.midpoint.lat, view.midpoint.lng,
        `<div style="padding:4px 10px;border-radius:999px;background:#46705b;color:#fff;font-size:13px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.25)">★ 중간지점</div>`, 3);
    }
    view.hotspots.forEach((h, i) => {
      chip(h.lat, h.lng,
        `<div style="padding:3px 8px;border-radius:999px;background:#ead3a8;color:#232120;font-size:12px;font-weight:700;white-space:nowrap">${i + 1}. ${esc(h.name)}</div>`, 2);
    });
    if (!fitted.current && overlays.current.length > 1) {
      map.current.setBounds(bounds, 60, 40, 40, 40);
      fitted.current = true;
    }
  }, [kakao, others, myLoc, meOnServer, view.midpoint, view.hotspots]);

  return (
    <section className="flex flex-col gap-3">
      <div>
        <p className="eyebrow">Step 2</p>
        <h2 className="display text-2xl">어디서 출발해요?</h2>
      </div>
      <div className="card flex flex-col gap-3">
        <h3 className="font-bold">내 출발지</h3>
        <p className="text-sm text-slate-600">
          {myLoc || meOnServer ? <>현재: <b>{(myLoc ?? meOnServer)!.areaLabel}</b></> : "아직 정하지 않았어요."}
          <span className="block text-xs text-slate-500">다른 사람에게는 동네 이름과 대략적인 위치만 보여요.</span>
        </p>
        <div className="flex gap-2">
          <button className="btn-primary flex-1" onClick={useGps} disabled={busy}>📍 내 위치로</button>
          {(myLoc || meOnServer) && <button className="btn-ghost" onClick={clearLocation} disabled={busy}>지우기</button>}
        </div>
        <form onSubmit={search} className="flex gap-2">
          <input className="input" placeholder="동네나 역 이름 (예: 합정역)" value={query} onChange={(e) => setQuery(e.target.value)} disabled={!kakao} />
          <button className="btn-ghost shrink-0" disabled={!kakao || busy}>검색</button>
        </form>
        {results && results.length > 0 && (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {results.map((r) => (
              <li key={`${r.name}-${r.lat}-${r.lng}`}>
                <button className="w-full px-3 py-2 text-left hover:bg-slate-50" onClick={() => {
                  setLocation(r.lat, r.lng, "search", r.name);
                  map.current?.setCenter(new kakao.maps.LatLng(r.lat, r.lng));
                }}>
                  <span className="block text-sm font-semibold">{r.name}</span>
                  <span className="block text-xs text-slate-500">{r.address}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {msg && <p className="text-sm text-slate-600" aria-live="polite">{msg}</p>}
      </div>

      {mapError ? (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{mapError}</p>
      ) : (
        <div>
          <div ref={mapEl} className="h-80 w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100" />
          <p className="mt-1 text-xs text-slate-500">지도를 누르면 그 자리를 출발지로 정해요. 주황색은 추천 핫플 지역이에요.</p>
        </div>
      )}

      <div className="card text-sm">
        <h3 className="font-bold">중간지점과 추천 지역</h3>
        {view.midpoint ? (
          <p className="mt-1">
            {midInfo?.station ? <><b>{midInfo.station.name}</b> 근처</> : midInfo?.region ? <b>{midInfo.region}</b> : "계산됨"}
            {midInfo?.region && midInfo.station && <span className="text-slate-500"> · {midInfo.region}</span>}
          </p>
        ) : (
          <p className="mt-1 text-slate-500">출발지를 2명 이상 정하면 보여요.</p>
        )}
        {view.hotspots.length > 0 && (
          <p className="mt-1 text-slate-600">추천 핫플: {view.hotspots.map((h) => h.name).join(", ")} (결과 탭에서 맛집·카페 보기)</p>
        )}
        <ul className="mt-2 flex flex-wrap gap-1">
          {view.participants.map((p) => (
            <li key={p.id} className={`rounded-full px-2 py-1 text-xs ${p.location ? "bg-indigo-50 text-indigo-700" : "bg-slate-100 text-slate-400"}`}>
              {p.name}{p.location ? ` · ${p.location.areaLabel}` : " · 미입력"}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
