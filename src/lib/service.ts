import "server-only";
import { customAlphabet } from "nanoid";
import { randomUUID } from "node:crypto";
import { getStore } from "./store";
import { hashPin, hashSecret, newSecret, pinMatches, secretMatches } from "./auth";
import { isValidLatLng, isValidMonth, MAX_RANGE_DAYS, midpoint, monthDates, rangeDates, recommendHotspots, roundCoord } from "./logic";
import { HOTSPOTS } from "./hotspots";
import { DEFAULT_PURPOSE, isValidPurpose } from "./purposes";
import type { CandidatePlace, LocationSource, Meeting, MeetingView, Participant, PlaceMode } from "./types";

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const meetingId = customAlphabet("23456789abcdefghijkmnpqrstuvwxyz", 10);
const MAX_NAME = 20;

const PLACE_MODES: PlaceMode[] = ["recommend", "fixed", "vote"];
export const MAX_CANDIDATES = 5;
const placeId = customAlphabet("23456789abcdefghijkmnpqrstuvwxyz", 8);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** 투표할 수 있는 후보 id: 방장이 넣은 장소 + (추천 방식이면) 추천 동네 "spot:이름" */
export function validVoteIds(meeting: Meeting): string[] {
  const ids = meeting.places.map((x) => x.id);
  return meeting.placeMode === "recommend" ? [...ids, ...HOTSPOTS.map((h) => `spot:${h.name}`)] : ids;
}

/** 장소 방식과 후보를 검사해서 깨끗한 값으로 돌려준다 */
function parsePlaces(modeIn: unknown, placesIn: unknown): { placeMode: PlaceMode; places: CandidatePlace[] } {
  const placeMode = PLACE_MODES.includes(modeIn as PlaceMode) ? (modeIn as PlaceMode) : "recommend";
  const raw = Array.isArray(placesIn) ? placesIn : [];
  const seen = new Set<string>();
  const places: CandidatePlace[] = [];
  for (const r of raw.slice(0, MAX_CANDIDATES) as Record<string, unknown>[]) {
    const name = str(r?.name, 60);
    const lat = Number(r?.lat), lng = Number(r?.lng);
    if (!name || !isValidLatLng(lat, lng)) continue;
    const url = str(r?.url, 200);
    let id = str(r?.id, 24);
    if (!/^[0-9a-z]{1,24}$/.test(id) || seen.has(id)) id = placeId();
    seen.add(id);
    places.push({
      id, name, address: str(r?.address, 120), category: str(r?.category, 40),
      lat: roundCoord(lat, 6), lng: roundCoord(lng, 6),
      url: /^https?:\/\/place\.map\.kakao\.com\//.test(url) ? url : "",
    });
  }
  if (placeMode === "recommend") return { placeMode, places };
  if (placeMode === "fixed" && places.length !== 1) throw new HttpError(400, "정해둔 장소를 하나 골라주세요.");
  if (placeMode === "vote" && places.length < 2) throw new HttpError(400, "투표할 장소 후보를 2곳 이상 넣어주세요.");
  return { placeMode, places };
}

export async function createMeeting(input: unknown): Promise<{ meeting: Meeting; hostKey: string }> {
  const b = (input ?? {}) as Record<string, unknown>;
  const title = typeof b.title === "string" ? b.title.trim() : "";
  if (!title || title.length > 50) throw new HttpError(400, "모임 이름은 1~50자로 입력해주세요.");
  // 기간(start~end) 또는 예전 방식(한 달)
  let dates: string[];
  if (typeof b.start === "string" || typeof b.end === "string") {
    dates = rangeDates(String(b.start), String(b.end));
    if (dates.length === 0) throw new HttpError(400, "약속 기간을 다시 골라주세요.");
    if (dates.length > MAX_RANGE_DAYS) throw new HttpError(400, `기간은 ${MAX_RANGE_DAYS}일까지 고를 수 있어요.`);
  } else if (isValidMonth(b.month)) {
    dates = monthDates(b.month);
  } else {
    throw new HttpError(400, "약속 기간을 골라주세요.");
  }
  const purpose = isValidPurpose(b.purpose) ? b.purpose : DEFAULT_PURPOSE;
  const { placeMode, places } = parsePlaces(b.placeMode, b.places);
  const hostKey = newSecret();
  const m: Meeting = {
    id: meetingId(), title, purpose, month: dates[0].slice(0, 7), dates,
    timezone: "Asia/Seoul", createdAt: new Date().toISOString(),
    hostSecretHash: hashSecret(hostKey), finalDate: null, finalSpot: null,
    placeMode, places,
  };
  await getStore().createMeeting(m);
  return { meeting: m, hostKey };
}

export async function getMeetingView(id: string): Promise<MeetingView> {
  const store = getStore();
  const meeting = await store.getMeeting(id);
  if (!meeting) throw new HttpError(404, "모임을 찾을 수 없어요.");
  const [participants, avail, locs, votes] = await Promise.all([
    store.listParticipants(id), store.listAvailabilities(id), store.listLocations(id),
    meeting.placeMode !== "fixed" ? store.listVotes(id) : Promise.resolve([]),
  ]);
  const placeIds = new Set(validVoteIds(meeting));
  const votesBy = new Map<string, string[]>();
  for (const v of votes) if (placeIds.has(v.placeId)) votesBy.set(v.participantId, [...(votesBy.get(v.participantId) ?? []), v.placeId]);
  const slotsBy = new Map<string, string[]>();
  for (const a of avail) slotsBy.set(a.participantId, [...(slotsBy.get(a.participantId) ?? []), a.slot]);
  const locBy = new Map(locs.map((l) => [l.participantId, l]));
  const { hostSecretHash: _hidden, ...publicMeeting } = meeting;
  void _hidden;
  const finalPlace = meeting.placeMode === "fixed" ? meeting.places[0] ?? null
    : meeting.places.find((x) => x.id === meeting.finalSpot) ?? null;
  const spot = meeting.placeMode === "recommend" && meeting.finalSpot && !finalPlace ? HOTSPOTS.find((h) => h.name === meeting.finalSpot) : undefined;
  return {
    meeting: publicMeeting,
    finalPlace,
    finalSpotInfo: spot ? (locs.length > 0 ? recommendHotspots(locs, [spot], 1)[0] : { ...spot, maxKm: 0, avgKm: 0 }) : null,
    participants: participants.map((p) => {
      const l = locBy.get(p.id);
      return {
        id: p.id, name: p.name, hasPin: !!p.pinHash, slots: (slotsBy.get(p.id) ?? []).sort(), votes: votesBy.get(p.id) ?? [],
        location: l ? { lat: roundCoord(l.lat, 2), lng: roundCoord(l.lng, 2), areaLabel: l.areaLabel } : null,
      };
    }),
    // 중간지점과 핫플 추천은 저장된(약 100m 단위) 좌표로 서버에서 계산한다
    midpoint: locs.length >= 2 ? midpoint(locs) : null,
    hotspots: locs.length >= 2 ? recommendHotspots(locs, HOTSPOTS) : [],
  };
}

export async function joinMeeting(id: string, input: unknown) {
  const b = (input ?? {}) as Record<string, unknown>;
  const name = typeof b.name === "string" ? b.name.trim() : "";
  if (!name || name.length > MAX_NAME) throw new HttpError(400, `이름은 1~${MAX_NAME}자로 입력해주세요.`);
  const pin = typeof b.pin === "string" ? b.pin.trim() : "";
  if (pin && !/^\d{4}$/.test(pin)) throw new HttpError(400, "비밀번호는 숫자 4자리예요.");
  const store = getStore();
  if (!(await store.getMeeting(id))) throw new HttpError(404, "모임을 찾을 수 없어요.");

  const existing = (await store.listParticipants(id)).find((p) => p.name === name);
  const secret = newSecret();
  if (existing) {
    if (existing.pinHash && !pinMatches(pin, existing.pinHash)) {
      throw new HttpError(403, "이미 있는 이름이에요. 그 이름의 비밀번호를 입력해주세요.");
    }
    await store.updateParticipantSecret(existing.id, hashSecret(secret));
    return { participantId: existing.id, secret, returning: true };
  }
  const p: Participant = {
    id: randomUUID(), meetingId: id, name, pinHash: pin ? hashPin(pin) : null,
    secretHash: hashSecret(secret), createdAt: new Date().toISOString(),
  };
  try {
    await store.createParticipant(p);
  } catch (e) {
    if (e instanceof Error && e.message === "duplicate_name") throw new HttpError(409, "방금 같은 이름이 등록됐어요. 다시 시도해주세요.");
    throw e;
  }
  return { participantId: p.id, secret, returning: false };
}

async function authorize(meetingId: string, participantId: string, secret: unknown): Promise<Participant> {
  const p = await getStore().getParticipant(participantId);
  if (!p || p.meetingId !== meetingId || !secretMatches(secret, p.secretHash)) {
    throw new HttpError(401, "참여 정보가 맞지 않아요. 이름을 다시 입력해주세요.");
  }
  return p;
}

export async function saveAvailability(meetingId: string, participantId: string, input: unknown) {
  const b = (input ?? {}) as Record<string, unknown>;
  await authorize(meetingId, participantId, b.secret);
  const meeting = (await getStore().getMeeting(meetingId))!;
  const valid = new Set(meeting.dates);
  const slots = Array.isArray(b.slots) ? [...new Set(b.slots)].filter((s): s is string => typeof s === "string" && valid.has(s)) : [];
  await getStore().replaceAvailabilities(participantId, slots);
}

const SOURCES: LocationSource[] = ["gps", "pin", "search"];
export async function saveLocation(meetingId: string, participantId: string, input: unknown) {
  const b = (input ?? {}) as Record<string, unknown>;
  await authorize(meetingId, participantId, b.secret);
  if (b.clear === true) {
    await getStore().deleteLocation(participantId);
    return;
  }
  if (!isValidLatLng(b.lat, b.lng)) throw new HttpError(400, "위치 좌표가 올바르지 않아요.");
  const areaLabel = typeof b.areaLabel === "string" && b.areaLabel.trim() ? b.areaLabel.trim().slice(0, 40) : "위치 지정됨";
  const source = SOURCES.includes(b.source as LocationSource) ? (b.source as LocationSource) : "pin";
  await getStore().upsertLocation({
    participantId,
    lat: roundCoord(b.lat as number, 3),
    lng: roundCoord(b.lng as number, 3),
    areaLabel, source, updatedAt: new Date().toISOString(),
  });
}

/** 방장 링크로 들어왔을 때 열쇠가 맞는지 확인한다 */
export async function verifyHost(meetingId: string, input: unknown) {
  const b = (input ?? {}) as Record<string, unknown>;
  const meeting = await getStore().getMeeting(meetingId);
  if (!meeting) throw new HttpError(404, "모임을 찾을 수 없어요.");
  if (!meeting.hostSecretHash || !secretMatches(b.hostKey, meeting.hostSecretHash)) {
    throw new HttpError(403, "방장 링크가 맞지 않아요.");
  }
}

/** 방장이 날짜·지역을 확정하거나 취소한다. 보낸 항목만 바뀐다 (null = 취소) */
export async function setFinal(meetingId: string, input: unknown) {
  const b = (input ?? {}) as Record<string, unknown>;
  const store = getStore();
  const meeting = await store.getMeeting(meetingId);
  if (!meeting) throw new HttpError(404, "모임을 찾을 수 없어요.");
  if (!meeting.hostSecretHash || !secretMatches(b.hostKey, meeting.hostSecretHash)) {
    throw new HttpError(403, "모임을 만든 사람만 확정할 수 있어요.");
  }
  let { finalDate, finalSpot } = meeting;
  if ("date" in b) {
    if (b.date !== null && !(typeof b.date === "string" && meeting.dates.includes(b.date))) throw new HttpError(400, "이 모임의 날짜가 아니에요.");
    finalDate = b.date as string | null;
  }
  if ("spot" in b) {
    if (b.spot !== null) {
      const ok = meeting.places.some((x) => x.id === b.spot) || (meeting.placeMode === "recommend" && HOTSPOTS.some((h) => h.name === b.spot));
      if (!ok) throw new HttpError(400, "후보에 없는 장소예요.");
    }
    finalSpot = b.spot as string | null;
  }
  await store.updateMeetingFinal(meetingId, { finalDate, finalSpot });
}

/** 참여자의 장소 투표 (여러 곳 가능) */
export async function saveVotes(meetingId: string, participantId: string, input: unknown) {
  const b = (input ?? {}) as Record<string, unknown>;
  await authorize(meetingId, participantId, b.secret);
  const meeting = (await getStore().getMeeting(meetingId))!;
  if (meeting.placeMode === "fixed") throw new HttpError(400, "장소가 정해진 약속이에요.");
  const valid = new Set(validVoteIds(meeting));
  const ids = Array.isArray(b.placeIds) ? [...new Set(b.placeIds)].filter((x): x is string => typeof x === "string" && valid.has(x)) : [];
  await getStore().replaceVotes(participantId, ids);
}

/** 방장이 장소 방식과 후보를 바꾼다 */
export async function updatePlaces(meetingId: string, input: unknown) {
  const b = (input ?? {}) as Record<string, unknown>;
  const store = getStore();
  const meeting = await store.getMeeting(meetingId);
  if (!meeting) throw new HttpError(404, "모임을 찾을 수 없어요.");
  if (!meeting.hostSecretHash || !secretMatches(b.hostKey, meeting.hostSecretHash)) {
    throw new HttpError(403, "모임을 만든 사람만 바꿀 수 있어요.");
  }
  const { placeMode, places } = parsePlaces(b.placeMode, b.places);
  // 방식이 바뀌었거나 확정한 후보가 빠졌으면 장소 확정을 푼다
  const keep = meeting.placeMode === placeMode && (places.some((x) => x.id === meeting.finalSpot) || (placeMode === "recommend" && HOTSPOTS.some((h) => h.name === meeting.finalSpot)));
  await store.updateMeetingPlaces(meetingId, { placeMode, places, finalSpot: keep ? meeting.finalSpot : null });
}

export function errorResponse(e: unknown): Response {
  if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
  console.error(e);
  return Response.json({ error: "서버 오류가 발생했어요." }, { status: 500 });
}
