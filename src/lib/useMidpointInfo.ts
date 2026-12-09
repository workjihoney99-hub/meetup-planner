"use client";

import { useEffect, useState } from "react";
import { loadKakaoMaps, nearestStation, regionName } from "./kakao";

export interface MidpointInfo { region: string | null; station: { name: string; distance: number } | null }

/** 중간지점 좌표 → 동네 이름과 가장 가까운 역 (카카오 키가 없으면 null) */
export function useMidpointInfo(mid: { lat: number; lng: number } | null): MidpointInfo | null {
  const [info, setInfo] = useState<MidpointInfo | null>(null);
  const lat = mid?.lat, lng = mid?.lng;
  useEffect(() => {
    let alive = true;
    if (lat === undefined || lng === undefined) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setInfo(null);
      return;
    }
    loadKakaoMaps()
      .then(async (kakao) => {
        const [region, station] = await Promise.all([regionName(kakao, lat, lng), nearestStation(kakao, lat, lng)]);
        if (alive) setInfo({ region, station });
      })
      .catch(() => { if (alive) setInfo(null); });
    return () => { alive = false; };
  }, [lat, lng]);
  return info;
}
