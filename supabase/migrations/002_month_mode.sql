-- 시간 선택을 없애고 "월 + 가능한 날짜" 방식으로 바꾼다.
-- 이미 schema.sql(처음 버전)을 실행한 DB에서 한 번만 실행하세요.
-- 기존 모임(시간 방식)은 새 화면과 맞지 않으므로 모두 지웁니다. (참여자·응답·위치도 함께 지워짐)

delete from meetings;

alter table meetings drop column if exists start_minute;
alter table meetings drop column if exists end_minute;
alter table meetings drop column if exists slot_minutes;
alter table meetings add column if not exists month text not null
  check (month ~ '^\d{4}-(0[1-9]|1[0-2])$');
