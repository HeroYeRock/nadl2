-- 도착/출발 교통편: 비행기(기본) 또는 배(여객선).
-- null 이면 비행기로 취급한다.
alter table public.trips
  add column if not exists transport text
  check (transport is null or transport in ('flight', 'ferry'));
