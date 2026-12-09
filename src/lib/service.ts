import "server-only";
import { customAlphabet } from "nanoid";
import { randomUUID } from "node:crypto";
import { getStore } from "./store";
import { hashPin, hashSecret, newSecret, pinMatches, secretMatches } from "./auth";
import { allSlots, isValidDate, isValidLatLng, midpoint, roundCoord } from "./logic";
import type { LocationSource, Meeting, MeetingView, Participant } from "./types";

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const meetingId = customAlphabet("23456789abcdefghijkmnpqrstuvwxyz", 10);
const MAX_DATES = 31;
const MAX_NAME = 20;

export async function createMeeting(input: unknown): Promise<Meeting> {
  const b = (input ?? {}) as Record<string, unknown>;
  const title = typeof b.title === "string" ? b.title.trim() : "";
  if (!title || title.length > 50) throw new HttpError(400, "모임 이름은 1~50자로 입력해주세요.");
  const dates = Array.isArray(b.dates) ? [...new Set(b.dates)].filter(isValidDate).sort() : [];
  if (dates.length === 0) throw new HttpError(400, "후보 날짜를 하나 이상 골라주세요.");
  if (dates.length > MAX_DATES) throw new HttpError(400, `후보 날짜는 최대 ${MAX_DATES}일까지 고를 수 있어요.`);
  const slotMinutes = b.slotMinutes === 30 ? 30 : 60;
  const startMinute = Number(b.startMinute);
  const endMinute = Number(b.endMinute);
  if (!Number.isInteger(startMinute) || !Number.isInteger(endMinute) || startMinute < 0 || endMinute > 24 * 60 ||
      startMinute % slotMinutes !== 0 || endMinute % slotMinutes !== 0 || endMinute - startMinute < slotMinutes) {
    throw new HttpError(400, "시간대를 다시 확인해주세요.");
  }
  const m: Meeting = {
    id: meetingId(), title, dates, startMinute, endMinute, slotMinutes,
    timezone: "Asia/Seoul", createdAt: new Date().toISOString(),
  };
  await getStore().createMeeting(m);
  return m;
}

export async function getMeetingView(id: string): Promise<MeetingView> {
  const store = getStore();
  const meeting = await store.getMeeting(id);
  if (!meeting) throw new HttpError(404, "모임을 찾을 수 없어요.");
  const [participants, avail, locs] = await Promise.all([
    store.listParticipants(id), store.listAvailabilities(id), store.listLocations(id),
  ]);
  const slotsBy = new Map<string, string[]>();
  for (const a of avail) slotsBy.set(a.participantId, [...(slotsBy.get(a.participantId) ?? []), a.slot]);
  const locBy = new Map(locs.map((l) => [l.participantId, l]));
  return {
    meeting,
    participants: participants.map((p) => {
      const l = locBy.get(p.id);
      return {
        id: p.id, name: p.name, hasPin: !!p.pinHash, slots: (slotsBy.get(p.id) ?? []).sort(),
        location: l ? { lat: roundCoord(l.lat, 2), lng: roundCoord(l.lng, 2), areaLabel: l.areaLabel } : null,
      };
    }),
    // 중간지점은 저장된(약 100m 단위) 좌표로 서버에서 계산한다
    midpoint: locs.length >= 2 ? midpoint(locs) : null,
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
  const valid = new Set(allSlots(meeting.dates, meeting.startMinute, meeting.endMinute, meeting.slotMinutes));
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

export function errorResponse(e: unknown): Response {
  if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
  console.error(e);
  return Response.json({ error: "서버 오류가 발생했어요." }, { status: 500 });
}
