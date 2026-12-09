-- 모임 목적 (친구 모임, 데이트, 청첩장 모임, 회식, 생일)
alter table meetings add column if not exists purpose text not null default 'friends';
