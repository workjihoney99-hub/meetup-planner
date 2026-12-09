export type LocationSource = "gps" | "pin" | "search";

export interface Meeting {
  id: string;
  title: string;
  /** 후보 날짜 목록 (YYYY-MM-DD, 오름차순) */
  dates: string[];
  /** 하루 시작 시각, 0시부터 분 단위 */
  startMinute: number;
  /** 하루 끝 시각, 0시부터 분 단위 (이 시각은 포함하지 않음) */
  endMinute: number;
  /** 30 또는 60 */
  slotMinutes: number;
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

/** 슬롯 키: 모임 시간대 기준 "YYYY-MM-DDTHH:MM" */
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

export interface MeetingView {
  meeting: Meeting;
  participants: PublicParticipant[];
  midpoint: { lat: number; lng: number } | null;
}
