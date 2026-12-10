import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Availability, CandidatePlace, LocationSource, Meeting, Participant, ParticipantLocation, PlaceMode, SlotKey } from "./types";

export interface Vote { participantId: string; placeId: string }

export interface Store {
  createMeeting(m: Meeting): Promise<void>;
  getMeeting(id: string): Promise<Meeting | null>;
  updateMeetingFinal(id: string, final: { finalDate: string | null; finalSpot: string | null }): Promise<void>;
  listParticipants(meetingId: string): Promise<Participant[]>;
  getParticipant(id: string): Promise<Participant | null>;
  createParticipant(p: Participant): Promise<void>;
  updateParticipantSecret(id: string, secretHash: string): Promise<void>;
  listAvailabilities(meetingId: string): Promise<Availability[]>;
  replaceAvailabilities(participantId: string, slots: SlotKey[]): Promise<void>;
  listLocations(meetingId: string): Promise<ParticipantLocation[]>;
  upsertLocation(loc: ParticipantLocation): Promise<void>;
  deleteLocation(participantId: string): Promise<void>;
  updateMeetingPlaces(id: string, change: { placeMode: PlaceMode; places: CandidatePlace[]; finalSpot: string | null }): Promise<void>;
  listVotes(meetingId: string): Promise<Vote[]>;
  replaceVotes(participantId: string, placeIds: string[]): Promise<void>;
}

/* ───────────── 메모리 저장소: Supabase 키가 없을 때 개발용 ───────────── */

interface MemoryData {
  meetings: Map<string, Meeting>;
  participants: Map<string, Participant>;
  availabilities: Map<string, Set<SlotKey>>;
  locations: Map<string, ParticipantLocation>;
  votes: Map<string, Set<string>>;
}

const g = globalThis as unknown as { __meetupMemory?: MemoryData };
function mem(): MemoryData {
  g.__meetupMemory ??= { meetings: new Map(), participants: new Map(), availabilities: new Map(), locations: new Map(), votes: new Map() };
  g.__meetupMemory.votes ??= new Map();
  return g.__meetupMemory;
}

export const memoryStore: Store = {
  async createMeeting(m) { mem().meetings.set(m.id, { ...m }); },
  async getMeeting(id) { return mem().meetings.get(id) ?? null; },
  async updateMeetingFinal(id, final) {
    const m = mem().meetings.get(id);
    if (m) Object.assign(m, final);
  },
  async listParticipants(meetingId) {
    return [...mem().participants.values()].filter((p) => p.meetingId === meetingId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  },
  async getParticipant(id) { return mem().participants.get(id) ?? null; },
  async createParticipant(p) {
    const dup = [...mem().participants.values()].some((x) => x.meetingId === p.meetingId && x.name === p.name);
    if (dup) throw new Error("duplicate_name");
    mem().participants.set(p.id, { ...p });
  },
  async updateParticipantSecret(id, secretHash) {
    const p = mem().participants.get(id);
    if (p) p.secretHash = secretHash;
  },
  async listAvailabilities(meetingId) {
    const ids = new Set((await this.listParticipants(meetingId)).map((p) => p.id));
    const out: Availability[] = [];
    for (const [pid, slots] of mem().availabilities) if (ids.has(pid)) for (const s of slots) out.push({ participantId: pid, slot: s });
    return out;
  },
  async replaceAvailabilities(participantId, slots) { mem().availabilities.set(participantId, new Set(slots)); },
  async listLocations(meetingId) {
    const ids = new Set((await this.listParticipants(meetingId)).map((p) => p.id));
    return [...mem().locations.values()].filter((l) => ids.has(l.participantId));
  },
  async upsertLocation(loc) { mem().locations.set(loc.participantId, { ...loc }); },
  async deleteLocation(participantId) { mem().locations.delete(participantId); },
  async updateMeetingPlaces(id, change) {
    const m = mem().meetings.get(id);
    if (m) Object.assign(m, change);
  },
  async listVotes(meetingId) {
    const ids = new Set((await this.listParticipants(meetingId)).map((p) => p.id));
    const out: Vote[] = [];
    for (const [pid, places] of mem().votes) if (ids.has(pid)) for (const placeId of places) out.push({ participantId: pid, placeId });
    return out;
  },
  async replaceVotes(participantId, placeIds) { mem().votes.set(participantId, new Set(placeIds)); },
};

/* ───────────── Supabase 저장소 ───────────── */

/** "2026-12-20" → 그날 0시(서울) timestamptz */
const slotToTimestamp = (s: SlotKey) => `${s}T00:00:00+09:00`;
/** DB의 timestamptz → 서울 기준 날짜 */
function timestampToSlot(ts: string): SlotKey {
  const d = new Date(new Date(ts).getTime() + 9 * 3600_000);
  return d.toISOString().slice(0, 10);
}

function check<T>(res: { data: T; error: { message: string; code?: string } | null }): T {
  if (res.error) {
    if (res.error.code === "23505") throw new Error("duplicate_name");
    throw new Error(res.error.message);
  }
  return res.data;
}

type Row = Record<string, unknown>;
const toMeeting = (r: Row): Meeting => ({
  id: r.id as string, title: r.title as string, purpose: (r.purpose as string | null) ?? "friends", month: r.month as string, dates: r.dates as string[],
  timezone: r.timezone as string, createdAt: r.created_at as string,
  hostSecretHash: (r.host_secret_hash as string | null) ?? null,
  finalDate: (r.final_date as string | null) ?? null,
  finalSpot: (r.final_spot as string | null) ?? null,
  placeMode: ((r.place_mode as PlaceMode | null) ?? "recommend"),
  places: ((r.places as CandidatePlace[] | null) ?? []),
});
const toParticipant = (r: Row): Participant => ({
  id: r.id as string, meetingId: r.meeting_id as string, name: r.name as string,
  pinHash: (r.pin_hash as string | null) ?? null, secretHash: r.secret_hash as string, createdAt: r.created_at as string,
});
const toLocation = (r: Row): ParticipantLocation => ({
  participantId: r.participant_id as string, lat: r.lat as number, lng: r.lng as number,
  areaLabel: r.area_label as string, source: r.source as LocationSource, updatedAt: r.updated_at as string,
});

export function supabaseStore(db: SupabaseClient): Store {
  return {
    async createMeeting(m) {
      check(await db.from("meetings").insert({
        id: m.id, title: m.title, purpose: m.purpose, month: m.month, dates: m.dates, timezone: m.timezone, created_at: m.createdAt,
        host_secret_hash: m.hostSecretHash, final_date: m.finalDate, final_spot: m.finalSpot,
        // 장소 기능 이전 DB(005 미실행)에서도 기본 방식은 만들 수 있게, 추천 방식이면 보내지 않는다
        ...(m.placeMode !== "recommend" ? { place_mode: m.placeMode, places: m.places } : {}),
      }));
    },
    async getMeeting(id) {
      const r = check(await db.from("meetings").select("*").eq("id", id).maybeSingle());
      return r ? toMeeting(r) : null;
    },
    async updateMeetingFinal(id, final) {
      check(await db.from("meetings").update({ final_date: final.finalDate, final_spot: final.finalSpot }).eq("id", id));
    },
    async listParticipants(meetingId) {
      return (check(await db.from("participants").select("*").eq("meeting_id", meetingId).order("created_at")) ?? []).map(toParticipant);
    },
    async getParticipant(id) {
      const r = check(await db.from("participants").select("*").eq("id", id).maybeSingle());
      return r ? toParticipant(r) : null;
    },
    async createParticipant(p) {
      check(await db.from("participants").insert({
        id: p.id, meeting_id: p.meetingId, name: p.name, pin_hash: p.pinHash, secret_hash: p.secretHash, created_at: p.createdAt,
      }));
    },
    async updateParticipantSecret(id, secretHash) {
      check(await db.from("participants").update({ secret_hash: secretHash }).eq("id", id));
    },
    async listAvailabilities(meetingId) {
      const rows = check(await db.from("availabilities").select("participant_id, slot_start, participants!inner(meeting_id)")
        .eq("participants.meeting_id", meetingId));
      return (rows as Row[]).map((r) => ({ participantId: r.participant_id as string, slot: timestampToSlot(r.slot_start as string) }));
    },
    async replaceAvailabilities(participantId, slots) {
      const { error } = await db.rpc("replace_availabilities", {
        p_participant_id: participantId, p_slots: slots.map(slotToTimestamp),
      });
      if (error) throw new Error(error.message);
    },
    async listLocations(meetingId) {
      const rows = check(await db.from("locations").select("*, participants!inner(meeting_id)").eq("participants.meeting_id", meetingId));
      return (rows as Row[]).map(toLocation);
    },
    async upsertLocation(loc) {
      check(await db.from("locations").upsert({
        participant_id: loc.participantId, lat: loc.lat, lng: loc.lng, area_label: loc.areaLabel,
        source: loc.source, updated_at: loc.updatedAt,
      }));
    },
    async deleteLocation(participantId) {
      check(await db.from("locations").delete().eq("participant_id", participantId));
    },
    async updateMeetingPlaces(id, change) {
      check(await db.from("meetings").update({ place_mode: change.placeMode, places: change.places, final_spot: change.finalSpot }).eq("id", id));
    },
    async listVotes(meetingId) {
      const rows = check(await db.from("place_votes").select("participant_id, place_id, participants!inner(meeting_id)")
        .eq("participants.meeting_id", meetingId));
      return (rows as Row[]).map((r) => ({ participantId: r.participant_id as string, placeId: r.place_id as string }));
    },
    async replaceVotes(participantId, placeIds) {
      check(await db.from("place_votes").delete().eq("participant_id", participantId));
      if (placeIds.length > 0) {
        check(await db.from("place_votes").insert(placeIds.map((place_id) => ({ participant_id: participantId, place_id }))));
      }
    },
  };
}

let cached: Store | null = null;
export function getStore(): Store {
  if (cached) return cached;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key) {
    cached = supabaseStore(createClient(url, key, { auth: { persistSession: false } }));
  } else {
    if (process.env.NODE_ENV === "production" && !process.env.ALLOW_MEMORY_STORE) {
      throw new Error("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 환경변수가 필요합니다.");
    }
    cached = memoryStore;
  }
  return cached;
}
