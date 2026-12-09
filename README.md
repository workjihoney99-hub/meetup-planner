# 모여라 — 친구 약속 조율 웹페이지 (MVP)

링크 하나를 단톡방에 공유하면, 친구들이 로그인 없이 이름만으로 들어와
그 달에 되는 날짜를 고르고 출발지를 정해 **다 같이 되는 날**과 **모두에게 공평한 핫플 지역**, 그 근처 맛집·카페까지 볼 수 있어요.

## 기능 (MVP)

- 모임 만들기: 이름, 목적(친구 모임·데이트·청첩장 모임·회식·생일), 만날 달 → 공유 링크
- 이름만으로 참여 (선택: 숫자 4자리 비밀번호로 내 응답 보호)
- 날짜 탭: 그 달 달력에서 되는 날짜 선택, 요일 머리를 누르면 그 요일 전체 선택 / "모두의 날짜" 히트맵
- 장소 탭: 내 위치(GPS) · 지도에 핀 찍기 · 동네/역 검색으로 출발지 등록, 중간지점과 추천 지역 표시
- 결과 탭: 최종 날짜 1개 + 지역 1개. 모임을 만든 사람(방장, 그 기기에 키 저장)이 후보 중에서 확정하고, 확정 전에는 현재 1위를 임시로 보여줌
- 추천 지역: 가장 먼 사람의 거리가 짧은 번화가 3곳(`src/lib/hotspots.ts`), 목적별 장소 탭(`src/lib/purposes.ts`, 예: 데이트는 레스토랑·와인바, 회식은 고깃집·노래방)과 주소·전화·사진/리뷰 링크·길찾기
- 카카오톡 공유 (키가 없으면 휴대폰 기본 공유/링크 복사로 대체)
- 개인정보: 좌표는 약 100m 단위로 뭉개서 저장, 다른 사람에게는 약 1km 단위 + 동네 이름만 공개

## 기술 스택

Next.js 16 (App Router, TypeScript) · Tailwind CSS 4 · Supabase(Postgres) · 카카오맵/로컬/공유 API · Vercel

## 로컬에서 실행

```bash
npm install
cp .env.example .env.local   # 값은 비워둬도 됨
npm run dev                  # http://localhost:3000
```

Supabase 키가 없으면 **메모리 저장소**로 동작해요 (서버를 껐다 켜면 데이터가 사라짐, 개발용).
카카오 키가 없으면 지도·검색·카카오톡 공유만 빠지고 나머지는 동작해요.

```bash
npm test        # 겹치는 날짜·중간지점·핫플 추천 단위 테스트
npm run lint
npm run build
```

## 실제 배포 준비

1. **Supabase**: 새 프로젝트 → SQL Editor에서 [`supabase/schema.sql`](supabase/schema.sql) 실행
   (예전 스키마를 이미 실행했다면 `supabase/migrations/`의 아직 안 한 파일만 번호 순서대로 실행) →
   Project Settings > API에서 `URL`과 `service_role` 키를 `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`에 넣기.
   service_role 키는 서버에서만 쓰이고 브라우저로 나가지 않아요.
2. **카카오 디벨로퍼스**: 애플리케이션 추가 → JavaScript 키를 `NEXT_PUBLIC_KAKAO_JS_KEY`에 →
   플랫폼 > Web에 사이트 도메인(`http://localhost:3000`, 배포 주소) 등록 →
   제품 설정에서 카카오맵 사용 설정 켜기 → 제품 링크 관리 > 웹 도메인에 배포 주소 등록(카카오톡 공유 링크용).
3. **Vercel**: 이 저장소를 Import → 위 환경변수 3개 + `NEXT_PUBLIC_SITE_URL`(배포 주소) 입력 → Deploy.

## 구조

```
src/app/page.tsx                 모임 만들기
src/app/m/[id]/page.tsx          모임 페이지 (참여 · 시간 · 장소 · 결과)
src/app/api/meetings/...         API (생성, 조회, 참여, 시간 저장, 위치 저장)
src/lib/logic.ts                 겹치는 날짜·중간지점·핫플 추천 계산 (테스트 있음)
src/lib/hotspots.ts              추천 후보 번화가 목록
src/lib/service.ts               입력 검증과 권한 확인
src/lib/store.ts                 Supabase / 메모리 저장소
src/lib/kakao.ts                 카카오 SDK 로더와 지도 도우미
supabase/schema.sql              DB 스키마
```

## 다음 단계 (2차)

장소 투표 · 대중교통 이동시간 기준 추천
