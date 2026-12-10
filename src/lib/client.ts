"use client";

import type { CandidatePlace, MeetingView, PlaceMode, SlotKey, LocationSource } from "./types";

export interface Identity {
  participantId: string;
  secret: string;
  name: string;
}

const key = (meetingId: string) => `meetup:${meetingId}`;

export function loadIdentity(meetingId: string): Identity | null {
  try {
    const raw = localStorage.getItem(key(meetingId));
    return raw ? (JSON.parse(raw) as Identity) : null;
  } catch {
    return null;
  }
}
export function saveIdentity(meetingId: string, id: Identity) {
  localStorage.setItem(key(meetingId), JSON.stringify(id));
}
export function clearIdentity(meetingId: string) {
  localStorage.removeItem(key(meetingId));
}

/** 내가 지정한 정확한 위치는 내 기기에만 남긴다 (서버에는 약 100m 단위로 저장) */
export interface MyLocation { lat: number; lng: number; areaLabel: string; source: LocationSource }
const locKey = (meetingId: string) => `meetup:${meetingId}:loc`;
export function loadMyLocation(meetingId: string): MyLocation | null {
  try {
    const raw = localStorage.getItem(locKey(meetingId));
    return raw ? (JSON.parse(raw) as MyLocation) : null;
  } catch {
    return null;
  }
}
export function saveMyLocation(meetingId: string, loc: MyLocation | null) {
  if (loc) localStorage.setItem(locKey(meetingId), JSON.stringify(loc));
  else localStorage.removeItem(locKey(meetingId));
}

/** 모임을 만든 기기에만 남는 방장 키 */
const hostKeyName = (meetingId: string) => `meetup:${meetingId}:host`;
export function loadHostKey(meetingId: string): string | null {
  try { return localStorage.getItem(hostKeyName(meetingId)); } catch { return null; }
}
export function saveHostKey(meetingId: string, key: string) {
  localStorage.setItem(hostKeyName(meetingId), key);
}

/** 이 기기에서 만들었거나 참여한 약속 목록 (로그인 없이 기기에만 저장) */
export interface SavedMeeting { id: string; title: string; period: string; host: boolean; visitedAt: number }
const LIST_KEY = "meetup:list";
export function loadMyMeetings(): SavedMeeting[] {
  try {
    const list = JSON.parse(localStorage.getItem(LIST_KEY) ?? "[]") as SavedMeeting[];
    return Array.isArray(list) ? list.sort((a, b) => b.visitedAt - a.visitedAt) : [];
  } catch {
    return [];
  }
}
export function rememberMeeting(m: Omit<SavedMeeting, "visitedAt">) {
  try {
    const rest = loadMyMeetings().filter((x) => x.id !== m.id);
    const prev = loadMyMeetings().find((x) => x.id === m.id);
    const next = [{ ...m, host: m.host || !!prev?.host, visitedAt: Date.now() }, ...rest].slice(0, 30);
    localStorage.setItem(LIST_KEY, JSON.stringify(next));
  } catch {}
}
export function forgetMeeting(id: string) {
  try { localStorage.setItem(LIST_KEY, JSON.stringify(loadMyMeetings().filter((x) => x.id !== id))); } catch {}
}

/** 방장 링크: 이 링크를 연 기기도 확정할 수 있다 */
export function hostUrl(meetingId: string, key: string) {
  return `${meetingUrl(meetingId)}?host=${encodeURIComponent(key)}`;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json" }, cache: "no-store" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? "요청에 실패했어요.");
  return data as T;
}

export const api = {
  view: (id: string) => call<MeetingView>(`/api/meetings/${id}`),
  join: (id: string, name: string, pin: string) =>
    call<{ participantId: string; secret: string; returning: boolean }>(`/api/meetings/${id}/join`, {
      method: "POST", body: JSON.stringify({ name, pin }),
    }),
  saveSlots: (id: string, me: Identity, slots: SlotKey[]) =>
    call(`/api/meetings/${id}/participants/${me.participantId}/availability`, {
      method: "PUT", body: JSON.stringify({ secret: me.secret, slots }),
    }),
  saveVotes: (id: string, me: Identity, placeIds: string[]) =>
    call(`/api/meetings/${id}/participants/${me.participantId}/votes`, { method: "PUT", body: JSON.stringify({ secret: me.secret, placeIds }) }),
  updatePlaces: (id: string, hostKey: string, placeMode: PlaceMode, places: CandidatePlace[]) =>
    call(`/api/meetings/${id}/places`, { method: "PUT", body: JSON.stringify({ hostKey, placeMode, places }) }),
  verifyHost: (id: string, hostKey: string) =>
    call(`/api/meetings/${id}/host`, { method: "POST", body: JSON.stringify({ hostKey }) }),
  setFinal: (id: string, hostKey: string, change: { date?: string | null; spot?: string | null }) =>
    call(`/api/meetings/${id}/final`, { method: "PUT", body: JSON.stringify({ hostKey, ...change }) }),
  saveLocation: (id: string, me: Identity, loc: MyLocation | null) =>
    call(`/api/meetings/${id}/participants/${me.participantId}/location`, {
      method: "PUT", body: JSON.stringify(loc ? { secret: me.secret, ...loc } : { secret: me.secret, clear: true }),
    }),
};

export function meetingUrl(id: string): string {
  const base = process.env.NEXT_PUBLIC_SITE_URL || window.location.origin;
  return `${base.replace(/\/$/, "")}/m/${id}`;
}
