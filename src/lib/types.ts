export type LocationSource = "gps" | "pin" | "search";

/** 장소 정하는 방식: 출발지로 동네 추천 / 미리 정한 한 곳 / 후보 투표 */
export type PlaceMode = "recommend" | "fixed" | "vote";

/** 방장이 넣은 장소 (카카오 장소 검색 결과) */
export interface CandidatePlace {
  id: string;
  name: string;
  address: string;
  category: string;
  lat: number;
  lng: number;
  /** 카카오맵 장소 상세 링크 */
  url: string;
}

export interface Meeting {
  id: string;
  title: string;
  /** 모임 목적 (purposes.ts의 id) */
  purpose: string;
  /** 만날 달 (YYYY-MM) */
  month: string;
  /** 그 달의 모든 날짜 (YYYY-MM-DD, 오름차순) */
  dates: string[];
  timezone: string;
  createdAt: string;
  /** 방장(모임 만든 사람) 확인용 해시. 브라우저로 보내지 않는다 */
  hostSecretHash: string | null;
  /** 방장이 확정한 날짜 */
  finalDate: string | null;
  /** 방장이 확정한 장소: recommend면 hotspots.ts의 name, vote면 후보 id */
  finalSpot: string | null;
  placeMode: PlaceMode;
  /** fixed면 1곳, vote면 2~5곳, recommend면 빈 배열 */
  places: CandidatePlace[];
}

export type PublicMeeting = Omit<Meeting, "hostSecretHash">;

export interface Participant {
  id: string;
  meetingId: string;
  name: string;
  pinHash: string | null;
  secretHash: string;
  createdAt: string;
}

export interface ParticipantLocation {
  participantId: string;
  lat: number;
  lng: number;
  areaLabel: string;
  source: LocationSource;
  updatedAt: string;
}

/** 가능한 날짜: "YYYY-MM-DD" */
export type SlotKey = string;

export interface Availability {
  participantId: string;
  slot: SlotKey;
}

/** 브라우저로 보내는 공개 정보 (비밀번호 해시, 정확한 좌표 제외) */
export interface PublicParticipant {
  id: string;
  name: string;
  hasPin: boolean;
  slots: SlotKey[];
  /** 투표한 장소 후보 id */
  votes: string[];
  location: {
    /** 다른 사람에게 보여주는 대략적 좌표 (약 1km 단위) */
    lat: number;
    lng: number;
    areaLabel: string;
  } | null;
}

export interface HotspotRecommendation {
  name: string;
  /** 카카오 장소 검색에 쓸 대표 장소 (예: "홍대입구역") */
  anchor: string;
  lat: number;
  lng: number;
  /** 가장 먼 사람까지의 직선거리 (km) */
  maxKm: number;
  /** 평균 직선거리 (km) */
  avgKm: number;
}

export interface MeetingView {
  meeting: PublicMeeting;
  participants: PublicParticipant[];
  midpoint: { lat: number; lng: number } | null;
  /** 출발지가 2명 이상일 때, 모두에게 공평한 핫플 지역 */
  hotspots: HotspotRecommendation[];
  /** 확정된 지역의 정보 (추천 3곳에 없어도 채워준다) */
  finalSpotInfo: HotspotRecommendation | null;
  /** fixed면 정해둔 곳, vote면 방장이 확정한 후보 */
  finalPlace: CandidatePlace | null;
}
