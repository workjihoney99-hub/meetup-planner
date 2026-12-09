"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
// 카카오 SDK는 공식 타입이 없어 최소한으로만 any를 쓴다.

declare global {
  interface Window { kakao?: any; Kakao?: any }
}

export const KAKAO_JS_KEY = process.env.NEXT_PUBLIC_KAKAO_JS_KEY ?? "";
const SHARE_SDK = "https://t1.kakaocdn.net/kakao_js_sdk/2.8.5/kakao.min.js";

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded) return resolve();
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("load failed")));
      return;
    }
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.onload = () => { s.dataset.loaded = "1"; resolve(); };
    s.onerror = () => reject(new Error(`스크립트를 불러오지 못했어요: ${src}`));
    document.head.appendChild(s);
  });
}

let mapsPromise: Promise<any> | null = null;
/** 카카오맵 SDK (services 라이브러리 포함) */
export function loadKakaoMaps(): Promise<any> {
  if (!KAKAO_JS_KEY) return Promise.reject(new Error("no_key"));
  mapsPromise ??= loadScript(
    `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(KAKAO_JS_KEY)}&libraries=services&autoload=false`,
  ).then(() => new Promise((resolve) => window.kakao.maps.load(() => resolve(window.kakao))));
  mapsPromise.catch(() => { mapsPromise = null; });
  return mapsPromise;
}

let sharePromise: Promise<any> | null = null;
export function loadKakaoShare(): Promise<any> {
  if (!KAKAO_JS_KEY) return Promise.reject(new Error("no_key"));
  sharePromise ??= loadScript(SHARE_SDK).then(() => {
    if (!window.Kakao.isInitialized()) window.Kakao.init(KAKAO_JS_KEY);
    return window.Kakao;
  });
  sharePromise.catch(() => { sharePromise = null; });
  return sharePromise;
}

/** 좌표 → "마포구 합정동" 같은 동네 이름 */
export function regionName(kakao: any, lat: number, lng: number): Promise<string> {
  return new Promise((resolve) => {
    const geocoder = new kakao.maps.services.Geocoder();
    geocoder.coord2RegionCode(lng, lat, (result: any[], status: string) => {
      if (status !== kakao.maps.services.Status.OK || !result.length) return resolve("위치 지정됨");
      const r = result.find((x) => x.region_type === "H") ?? result[0];
      resolve([r.region_2depth_name, r.region_3depth_name].filter(Boolean).join(" ") || r.address_name);
    });
  });
}

/** 좌표에서 가장 가까운 지하철역 */
export function nearestStation(kakao: any, lat: number, lng: number): Promise<{ name: string; distance: number } | null> {
  return new Promise((resolve) => {
    const places = new kakao.maps.services.Places();
    places.categorySearch("SW8", (data: any[], status: string) => {
      if (status !== kakao.maps.services.Status.OK || !data.length) return resolve(null);
      resolve({ name: data[0].place_name, distance: Number(data[0].distance) });
    }, { location: new kakao.maps.LatLng(lat, lng), radius: 5000, sort: kakao.maps.services.SortBy.DISTANCE });
  });
}

export interface PlaceResult { name: string; address: string; lat: number; lng: number }
export function searchPlaces(kakao: any, query: string): Promise<PlaceResult[]> {
  return new Promise((resolve) => {
    const places = new kakao.maps.services.Places();
    places.keywordSearch(query, (data: any[], status: string) => {
      if (status !== kakao.maps.services.Status.OK) return resolve([]);
      resolve(data.slice(0, 8).map((p) => ({
        name: p.place_name, address: p.road_address_name || p.address_name, lat: Number(p.y), lng: Number(p.x),
      })));
    });
  });
}

export interface NearbyPlace {
  id: string;
  name: string;
  category: string;
  distance: number;
  address: string;
  phone: string;
  lat: number;
  lng: number;
  url: string;
}

export type PlaceKind = "food" | "cafe" | "bar" | "play";

const toPlace = (p: any): NearbyPlace => ({
  id: p.id,
  name: p.place_name,
  category: String(p.category_name ?? "").split(" > ").slice(-1)[0],
  distance: Number(p.distance),
  address: p.road_address_name || p.address_name || "",
  phone: p.phone || "",
  lat: Number(p.y),
  lng: Number(p.x),
  url: p.place_url,
});

const placeCache = new Map<string, Promise<{ lat: number; lng: number } | null>>();
/** "홍대입구역" 같은 이름 → 정확한 좌표 (못 찾으면 null) */
export function resolveAnchor(kakao: any, anchor: string): Promise<{ lat: number; lng: number } | null> {
  if (!placeCache.has(anchor)) {
    placeCache.set(anchor, new Promise((resolve) => {
      new kakao.maps.services.Places().keywordSearch(anchor, (data: any[], status: string) => {
        if (status !== kakao.maps.services.Status.OK || !data.length) return resolve(null);
        resolve({ lat: Number(data[0].y), lng: Number(data[0].x) });
      });
    }));
  }
  return placeCache.get(anchor)!;
}

/**
 * 좌표 주변 장소. 맛집=음식점(FD6), 카페=CE7, 술집=키워드 "술집", 놀거리=문화시설(CT1)+관광명소(AT4).
 * 카카오 "정확도순"은 평점이나 방문자 수 순위가 아니다.
 */
export async function nearbyPlaces(kakao: any, lat: number, lng: number, kind: PlaceKind, size = 8): Promise<NearbyPlace[]> {
  const places = new kakao.maps.services.Places();
  const opts = { location: new kakao.maps.LatLng(lat, lng), radius: 800, sort: kakao.maps.services.SortBy.ACCURACY };
  const done = (resolve: (v: any[]) => void) => (data: any[], status: string) =>
    resolve(status === kakao.maps.services.Status.OK ? data : []);
  const byCategory = (code: string) => new Promise<any[]>((r) => places.categorySearch(code, done(r), opts));
  const byKeyword = (q: string) => new Promise<any[]>((r) => places.keywordSearch(q, done(r), opts));

  let raw: any[];
  if (kind === "food") raw = await byCategory("FD6");
  else if (kind === "cafe") raw = await byCategory("CE7");
  else if (kind === "bar") raw = await byKeyword("술집");
  else {
    const [a, b] = await Promise.all([byCategory("CT1"), byCategory("AT4")]);
    raw = a.flatMap((x, i) => (b[i] ? [x, b[i]] : [x])).concat(b.slice(a.length));
  }
  const seen = new Set<string>();
  return raw.filter((p) => !seen.has(p.id) && seen.add(p.id)).slice(0, size).map(toPlace);
}

/** 카카오맵 길찾기 링크 (출발지가 있으면 출발지부터) */
export function directionsUrl(to: { name: string; lat: number; lng: number }, from?: { name: string; lat: number; lng: number } | null): string {
  const seg = (p: { name: string; lat: number; lng: number }) => `${encodeURIComponent(p.name.replace(/,/g, " "))},${p.lat},${p.lng}`;
  return from ? `https://map.kakao.com/link/from/${seg(from)}/to/${seg(to)}` : `https://map.kakao.com/link/to/${seg(to)}`;
}
