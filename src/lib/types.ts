export type LocationSource = "gps" | "pin" | "search";

export interface Meeting {
  id: string;
  title: string;
  /** 만날 달 (YYYY-MM) */
  month: string;
  /** 그 달의 모든 날짜 (YYYY-MM-DD, 오름차순) */
  dates: string[];
  timezone: string;
  createdAt: string;
}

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
  meeting: Meeting;
  participants: PublicParticipant[];
  midpoint: { lat: number; lng: number } | null;
  /** 출발지가 2명 이상일 때, 모두에게 공평한 핫플 지역 */
  hotspots: HotspotRecommendation[];
}
