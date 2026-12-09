-- 방장이 최종 날짜·지역을 확정하는 기능
alter table meetings add column if not exists host_secret_hash text;
alter table meetings add column if not exists final_date date;
alter table meetings add column if not exists final_spot text;
