-- 약속 조율 웹페이지 MVP 스키마
-- Supabase 대시보드 > SQL Editor 에 붙여넣고 실행하세요.

create table if not exists meetings (
  id            text primary key,
  title         text not null check (char_length(title) between 1 and 50),
  purpose       text not null default 'friends',   -- 모임 목적 (src/lib/purposes.ts)
  month         text not null check (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  dates         date[] not null,
  timezone      text not null default 'Asia/Seoul',
  created_at    timestamptz not null default now(),
  host_secret_hash text,          -- 방장 확인용 (모임 만든 사람)
  final_date    date,             -- 방장이 확정한 날짜
  final_spot    text,             -- 방장이 확정한 장소 (추천 지역 이름 또는 후보 id)
  place_mode    text not null default 'recommend' check (place_mode in ('recommend', 'fixed', 'vote')),
  places        jsonb not null default '[]'::jsonb   -- 정해둔 장소 / 투표 후보
);

create table if not exists participants (
  id           uuid primary key default gen_random_uuid(),
  meeting_id   text not null references meetings(id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 20),
  pin_hash     text,
  secret_hash  text not null,
  created_at   timestamptz not null default now(),
  unique (meeting_id, name)
);

-- 가능한 날짜 하나 = 한 줄 (그날 0시, 서울 기준)
create table if not exists availabilities (
  participant_id uuid not null references participants(id) on delete cascade,
  slot_start     timestamptz not null,
  primary key (participant_id, slot_start)
);

create table if not exists locations (
  participant_id uuid primary key references participants(id) on delete cascade,
  lat            double precision not null,
  lng            double precision not null,
  area_label     text not null,
  source         text not null check (source in ('gps', 'pin', 'search')),
  updated_at     timestamptz not null default now()
);

-- 2차 기능(장소 투표)용 테이블은 기능을 만들 때 추가합니다.

-- 브라우저에서 직접 접근하지 못하게 RLS만 켜고 정책은 두지 않습니다.
-- 모든 읽기/쓰기는 Next.js 서버가 service_role 키로 합니다.
alter table meetings       enable row level security;
alter table participants   enable row level security;
alter table availabilities enable row level security;

create table if not exists place_votes (
  participant_id uuid not null references participants(id) on delete cascade,
  place_id       text not null,
  primary key (participant_id, place_id)
);
alter table place_votes enable row level security;
alter table locations      enable row level security;

-- 한 사람의 가능한 시간을 한 번에 교체 (트랜잭션)
create or replace function replace_availabilities(p_participant_id uuid, p_slots timestamptz[])
returns void
language sql
security invoker
as $$
  delete from availabilities where participant_id = p_participant_id;
  insert into availabilities (participant_id, slot_start)
  select p_participant_id, s from unnest(p_slots) as s
  on conflict do nothing;
$$;

revoke execute on function replace_availabilities(uuid, timestamptz[]) from public, anon, authenticated;
