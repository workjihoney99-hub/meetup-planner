/**
 * 모임 목적과 목적별 장소 탭.
 * 카테고리 코드: FD6 음식점, CE7 카페, CT1 문화시설, AT4 관광명소 (카카오 로컬 API)
 * 키워드는 카카오 장소 검색어로, 지역 반경 안에서 찾는다.
 */
export type PlaceQuery = { categories: string[] } | { keywords: string[] };

export interface PlaceTab {
  id: string;
  label: string;
  /** "카카오맵에서 더 보기" 검색어 */
  more: string;
  query: PlaceQuery;
}

export interface Purpose {
  id: string;
  label: string;
  emoji: string;
  tabs: PlaceTab[];
}

export const PURPOSES: Purpose[] = [
  {
    id: "friends", label: "친구 모임", emoji: "🙌",
    tabs: [
      { id: "food", label: "🍽 맛집", more: "맛집", query: { categories: ["FD6"] } },
      { id: "cafe", label: "☕ 카페", more: "카페", query: { categories: ["CE7"] } },
      { id: "bar", label: "🍻 술집", more: "술집", query: { keywords: ["술집"] } },
      { id: "play", label: "🎳 놀거리", more: "놀거리", query: { categories: ["CT1", "AT4"] } },
    ],
  },
  {
    id: "date", label: "데이트", emoji: "💕",
    tabs: [
      { id: "dine", label: "🍝 레스토랑", more: "분위기 좋은 레스토랑", query: { keywords: ["레스토랑", "파스타"] } },
      { id: "wine", label: "🍷 와인바", more: "와인바", query: { keywords: ["와인바", "칵테일바"] } },
      { id: "dessert", label: "🍰 디저트", more: "디저트 카페", query: { keywords: ["디저트카페", "베이커리카페"] } },
      { id: "course", label: "🎨 코스", more: "데이트코스", query: { keywords: ["공방", "전시"] } },
    ],
  },
  {
    id: "wedding", label: "청첩장 모임", emoji: "💌",
    tabs: [
      { id: "room", label: "🚪 룸 식당", more: "룸 식당", query: { keywords: ["룸식당", "단체룸"] } },
      { id: "course", label: "🍱 한정식·코스", more: "한정식 코스요리", query: { keywords: ["한정식", "코스요리"] } },
      { id: "omakase", label: "🍣 오마카세", more: "오마카세", query: { keywords: ["오마카세"] } },
      { id: "cafe", label: "☕ 카페", more: "대형 카페", query: { categories: ["CE7"] } },
    ],
  },
  {
    id: "company", label: "회식", emoji: "🍻",
    tabs: [
      { id: "meat", label: "🥩 고깃집", more: "고깃집", query: { keywords: ["고기집", "삼겹살"] } },
      { id: "group", label: "👥 단체석", more: "단체석 술집", query: { keywords: ["단체석", "단체 술집"] } },
      { id: "izakaya", label: "🍶 이자카야", more: "이자카야", query: { keywords: ["이자카야"] } },
      { id: "karaoke", label: "🎤 노래방", more: "노래방", query: { keywords: ["노래방"] } },
    ],
  },
  {
    id: "birthday", label: "생일", emoji: "🎂",
    tabs: [
      { id: "dine", label: "🍝 레스토랑", more: "레스토랑", query: { keywords: ["레스토랑"] } },
      { id: "party", label: "🎉 파티룸", more: "파티룸", query: { keywords: ["파티룸"] } },
      { id: "wine", label: "🍷 와인바", more: "와인바", query: { keywords: ["와인바"] } },
      { id: "cake", label: "🎂 케이크", more: "케이크 카페", query: { keywords: ["케이크", "디저트카페"] } },
    ],
  },
];

export const DEFAULT_PURPOSE = "friends";

export function getPurpose(id: string | null | undefined): Purpose {
  return PURPOSES.find((p) => p.id === id) ?? PURPOSES[0];
}

export function isValidPurpose(id: unknown): id is string {
  return typeof id === "string" && PURPOSES.some((p) => p.id === id);
}
