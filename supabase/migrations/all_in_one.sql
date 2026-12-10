-- 002~005를 한 번에 적용하는 스크립트. 몇 번을 실행해도 안전해요.
-- 예전(시간 선택) 방식 표가 남아 있을 때만 옛 모임을 지우고, 이미 바뀐 DB의 모임은 그대로 둡니다.

do $$
begin
  if exists (select 1 from information_schema.columns where table_name = 'meetings' and column_name = 'start_minute') then
    delete from meetings;
  end if;
end $$;

-- 002: 월 방식
alter table meetings drop column if exists start_minute;
alter table meetings drop column if exists end_minute;
alter table meetings drop column if exists slot_minutes;
alter table meetings add column if not exists month text not null default to_char(now(), 'YYYY-MM')
  check (month ~ '^\d{4}-(0[1-9]|1[0-2])$');
alter table meetings alter column month drop default;

-- 003: 방장 확정
alter table meetings add column if not exists host_secret_hash text;
alter table meetings add column if not exists final_date date;
alter table meetings add column if not exists final_spot text;

-- 004: 모임 종류
alter table meetings add column if not exists purpose text not null default 'friends';

-- 005: 장소 정하기·투표
alter table meetings add column if not exists place_mode text not null default 'recommend'
  check (place_mode in ('recommend', 'fixed', 'vote'));
alter table meetings add column if not exists places jsonb not null default '[]'::jsonb;

create table if not exists place_votes (
  participant_id uuid not null references participants(id) on delete cascade,
  place_id       text not null,
  primary key (participant_id, place_id)
);
alter table place_votes enable row level security;
