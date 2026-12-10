import type { CandidatePlace, HotspotRecommendation, MeetingView } from "./types";

/** 장소 투표 후보 하나: 추천 동네 또는 방장이 넣은 장소 */
export interface VoteCandidate {
  id: string;
  name: string;
  /** 확정할 때 서버에 보내는 값 (추천 동네는 이름, 장소는 id) */
  finalKey: string;
  spot?: HotspotRecommendation;
  place?: CandidatePlace;
}

export function voteCandidates(view: MeetingView): VoteCandidate[] {
  const { meeting } = view;
  const places = meeting.places.map((p) => ({ id: p.id, name: p.name, finalKey: p.id, place: p }));
  if (meeting.placeMode !== "recommend") return places;
  const spots = view.hotspots.map((h) => ({ id: `spot:${h.name}`, name: h.name, finalKey: h.name, spot: h }));
  // 확정된 추천 동네가 지금 3위 밖으로 밀려도 후보에 남긴다
  const f = view.finalSpotInfo;
  if (f && !spots.some((x) => x.name === f.name)) spots.push({ id: `spot:${f.name}`, name: f.name, finalKey: f.name, spot: f });
  return [...spots, ...places];
}

/** 후보별 투표한 사람 이름 */
export function votersOf(view: MeetingView, id: string, override?: { participantId: string; votes: string[] }): string[] {
  return view.participants
    .filter((p) => (override && p.id === override.participantId ? override.votes : p.votes).includes(id))
    .map((p) => p.name);
}
