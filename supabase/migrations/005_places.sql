-- 장소 미리 정하기 + 장소 후보 투표
-- Supabase 대시보드 > SQL Editor 에 붙여넣고 실행하세요. (여러 번 실행해도 괜찮아요)

alter table meetings add column if not exists place_mode text not null default 'recommend'
  check (place_mode in ('recommend', 'fixed', 'vote'));
alter table meetings add column if not exists places jsonb not null default '[]'::jsonb;

create table if not exists place_votes (
  participant_id uuid not null references participants(id) on delete cascade,
  place_id       text not null,
  primary key (participant_id, place_id)
);

alter table place_votes enable row level security;
