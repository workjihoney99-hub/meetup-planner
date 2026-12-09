/**
 * 사람이 많이 모이는 번화가 목록 (수도권 위주).
 * 좌표는 각 지역 대표 역 근처의 대략적인 위치이고, 추천 순위를 정하는 데만 쓴다.
 * 맛집·카페는 화면에서 anchor 이름으로 카카오 장소 검색을 해서 정확한 위치 기준으로 찾는다.
 */
export interface Hotspot {
  name: string;
  anchor: string;
  lat: number;
  lng: number;
}

export const HOTSPOTS: Hotspot[] = [
  { name: "홍대·연남", anchor: "홍대입구역", lat: 37.5572, lng: 126.9245 },
  { name: "합정·망원", anchor: "합정역", lat: 37.5496, lng: 126.9139 },
  { name: "신촌", anchor: "신촌역", lat: 37.5552, lng: 126.9369 },
  { name: "성수·서울숲", anchor: "성수역", lat: 37.5446, lng: 127.0559 },
  { name: "건대입구", anchor: "건대입구역", lat: 37.5404, lng: 127.0692 },
  { name: "강남역", anchor: "강남역", lat: 37.4979, lng: 127.0276 },
  { name: "신사·가로수길", anchor: "신사역", lat: 37.5163, lng: 127.0203 },
  { name: "압구정로데오", anchor: "압구정로데오역", lat: 37.5274, lng: 127.0405 },
  { name: "잠실·송리단길", anchor: "잠실역", lat: 37.5133, lng: 127.1001 },
  { name: "이태원·한남", anchor: "이태원역", lat: 37.5345, lng: 126.9946 },
  { name: "용산·용리단길", anchor: "삼각지역", lat: 37.5347, lng: 126.9731 },
  { name: "을지로", anchor: "을지로3가역", lat: 37.5663, lng: 126.9917 },
  { name: "종로·익선동", anchor: "종로3가역", lat: 37.5704, lng: 126.9921 },
  { name: "서촌·광화문", anchor: "경복궁역", lat: 37.5757, lng: 126.9735 },
  { name: "명동", anchor: "명동역", lat: 37.5609, lng: 126.9863 },
  { name: "혜화·대학로", anchor: "혜화역", lat: 37.5822, lng: 127.0019 },
  { name: "왕십리", anchor: "왕십리역", lat: 37.5612, lng: 127.0371 },
  { name: "여의도", anchor: "여의도역", lat: 37.5216, lng: 126.9242 },
  { name: "영등포·문래", anchor: "영등포역", lat: 37.5159, lng: 126.9076 },
  { name: "사당", anchor: "사당역", lat: 37.4766, lng: 126.9816 },
  { name: "신림", anchor: "신림역", lat: 37.4842, lng: 126.9297 },
  { name: "노원", anchor: "노원역", lat: 37.6551, lng: 127.0613 },
  { name: "수유", anchor: "수유역", lat: 37.6376, lng: 127.0255 },
  { name: "판교", anchor: "판교역", lat: 37.3948, lng: 127.1112 },
  { name: "서현", anchor: "서현역", lat: 37.385, lng: 127.1233 },
  { name: "수원역", anchor: "수원역", lat: 37.2659, lng: 127.0 },
  { name: "부평", anchor: "부평역", lat: 37.4895, lng: 126.7245 },
  { name: "일산 라페스타", anchor: "정발산역", lat: 37.6597, lng: 126.7734 },
];
