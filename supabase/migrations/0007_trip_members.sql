-- 함께 편집: 주인이 만든 초대 링크로 로그인한 사용자가 권한을 요청하고,
-- 주인이 승인하면 같은 일정을 함께 수정한다 (Realtime 으로 실시간 반영).

-- 1. 초대 코드 (주인만 설정/변경)
alter table public.trips add column if not exists invite_code text;
create unique index if not exists trips_invite_code_idx
  on public.trips(invite_code) where invite_code is not null;

-- 2. 멤버 (요청 → 승인)
create table if not exists public.trip_members (
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved')),
  display_name text,
  email text,
  created_at timestamptz not null default now(),
  primary key (trip_id, user_id)
);

create index if not exists trip_members_user_idx on public.trip_members(user_id);

alter table public.trip_members enable row level security;

-- 정책 간 재귀를 피하려고 security definer 함수로 판정한다.
create or replace function public.is_trip_owner(p_trip uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.trips where id = p_trip and user_id = auth.uid());
$$;

create or replace function public.is_trip_editor(p_trip uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from public.trip_members
    where trip_id = p_trip and user_id = auth.uid() and status = 'approved'
  );
$$;

-- 3. trips: 승인된 멤버도 조회/수정 가능 (삭제는 주인만, 기존 정책 유지)
drop policy if exists "trips_select_member" on public.trips;
create policy "trips_select_member"
  on public.trips for select
  using (public.is_trip_editor(id));

drop policy if exists "trips_update_member" on public.trips;
create policy "trips_update_member"
  on public.trips for update
  using (public.is_trip_editor(id))
  with check (public.is_trip_editor(id));

-- 멤버는 주인(user_id)과 초대 코드를 바꿀 수 없다.
create or replace function public.trips_protect_owner_fields()
returns trigger language plpgsql as $$
begin
  if auth.uid() is distinct from old.user_id then
    new.user_id := old.user_id;
    new.invite_code := old.invite_code;
  end if;
  return new;
end;
$$;

drop trigger if exists trips_protect_owner_fields on public.trips;
create trigger trips_protect_owner_fields
  before update on public.trips
  for each row execute function public.trips_protect_owner_fields();

-- 4. trip_members 정책 (추가는 아래 RPC 로만)
drop policy if exists "trip_members_select" on public.trip_members;
create policy "trip_members_select"
  on public.trip_members for select
  using (user_id = auth.uid() or public.is_trip_owner(trip_id));

drop policy if exists "trip_members_update_owner" on public.trip_members;
create policy "trip_members_update_owner"
  on public.trip_members for update
  using (public.is_trip_owner(trip_id))
  with check (public.is_trip_owner(trip_id));

drop policy if exists "trip_members_delete" on public.trip_members;
create policy "trip_members_delete"
  on public.trip_members for delete
  using (user_id = auth.uid() or public.is_trip_owner(trip_id));

-- 5. 초대 정보 조회 (초대 코드가 맞을 때만, 멤버가 아니어도 제목 등은 볼 수 있게)
create or replace function public.get_trip_invite(p_trip uuid, p_code text)
returns table (
  title text,
  destination text,
  duration integer,
  owner_name text,
  my_status text,
  is_owner boolean
)
language sql security definer stable set search_path = public as $$
  select
    t.title,
    t.destination,
    t.duration,
    coalesce(p.display_name, '여행자'),
    (select m.status from public.trip_members m where m.trip_id = t.id and m.user_id = auth.uid()),
    t.user_id = auth.uid()
  from public.trips t
  left join public.profiles p on p.id = t.user_id
  where t.id = p_trip and t.invite_code is not null and t.invite_code = p_code;
$$;

-- 6. 편집 권한 요청 (pending 으로 등록). 반환: 'pending' | 'approved' | 'owner'
create or replace function public.request_trip_access(p_trip uuid, p_code text)
returns text
language plpgsql security definer set search_path = public as $$
declare
  v_owner uuid;
  v_status text;
begin
  if auth.uid() is null then
    raise exception 'login required';
  end if;

  select user_id into v_owner
  from public.trips
  where id = p_trip and invite_code is not null and invite_code = p_code;

  if v_owner is null then
    raise exception 'invalid invite';
  end if;
  if v_owner = auth.uid() then
    return 'owner';
  end if;

  insert into public.trip_members (trip_id, user_id, status, display_name, email)
  values (
    p_trip,
    auth.uid(),
    'pending',
    coalesce(
      (select display_name from public.profiles where id = auth.uid()),
      split_part(auth.jwt() ->> 'email', '@', 1)
    ),
    auth.jwt() ->> 'email'
  )
  on conflict (trip_id, user_id) do nothing;

  select status into v_status
  from public.trip_members
  where trip_id = p_trip and user_id = auth.uid();
  return v_status;
end;
$$;

revoke all on function public.get_trip_invite(uuid, text) from public, anon;
revoke all on function public.request_trip_access(uuid, text) from public, anon;
grant execute on function public.get_trip_invite(uuid, text) to authenticated;
grant execute on function public.request_trip_access(uuid, text) to authenticated;

-- 7. Realtime: 일정/멤버 변경을 실시간으로 전달 (RLS 적용)
do $$
begin
  begin
    alter publication supabase_realtime add table public.trips;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.trip_members;
  exception when duplicate_object then null;
  end;
end;
$$;
