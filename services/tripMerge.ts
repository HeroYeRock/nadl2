import type { DayPlan, SlotItem, Trip } from "@/types/trip";

/**
 * 함께 편집 시 동시 수정 병합 (3-way, 칸 단위).
 * base   = 마지막으로 서버와 맞춰 본 상태
 * local  = 내가 고친 상태
 * remote = 지금 서버에 있는 상태 (다른 사람이 고쳤을 수 있음)
 * 내가 base 에서 바꾼 칸은 내 값, 안 바꾼 칸은 서버 값을 쓴다.
 * 같은 칸을 둘 다 바꿨다면 내 값(나중 것)이 이긴다.
 */

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function pick<T>(base: T, local: T, remote: T): T {
  return same(local, base) ? remote : local;
}

function slotMap(day?: DayPlan): Map<string, SlotItem> {
  return new Map((day?.slots ?? []).map((s) => [s.slot, s]));
}

function mergeDay(base: DayPlan | undefined, local: DayPlan | undefined, remote: DayPlan | undefined, skeleton: DayPlan): DayPlan {
  const b = slotMap(base);
  const l = slotMap(local);
  const r = slotMap(remote);
  const keys = new Set([...l.keys(), ...r.keys(), ...b.keys()]);
  const slots: SlotItem[] = [];
  for (const key of keys) {
    const merged = pick(b.get(key), l.get(key), r.get(key));
    if (merged) slots.push(merged);
  }
  slots.sort((x, y) => x.time.localeCompare(y.time));
  return {
    ...skeleton,
    slots,
    weather: pick(base?.weather, local?.weather, remote?.weather),
    hiddenSlots: pick(base?.hiddenSlots, local?.hiddenSlots, remote?.hiddenSlots),
  };
}

/** 날짜 구성(일수·날짜)이 바뀌었는지 */
function daysShape(trip: Trip): string {
  return trip.days.map((d) => `${d.day}:${d.date}`).join(",");
}

export function mergeTrips(base: Trip, local: Trip, remote: Trip): Trip {
  // 날짜/일수는 바꾼 쪽을 따른다.
  const shapeFrom = daysShape(local) !== daysShape(base) ? local : remote;
  const byDay = (t: Trip) => new Map(t.days.map((d) => [d.day, d]));
  const bd = byDay(base);
  const ld = byDay(local);
  const rd = byDay(remote);

  const days = shapeFrom.days.map((skeleton) =>
    mergeDay(bd.get(skeleton.day), ld.get(skeleton.day), rd.get(skeleton.day), skeleton),
  );

  return {
    ...remote,
    title: pick(base.title, local.title, remote.title),
    region: pick(base.region, local.region, remote.region),
    theme: pick(base.theme, local.theme, remote.theme),
    destination: pick(base.destination, local.destination, remote.destination),
    duration: shapeFrom.duration,
    arrivalTime: pick(base.arrivalTime, local.arrivalTime, remote.arrivalTime),
    departureTime: pick(base.departureTime, local.departureTime, remote.departureTime),
    transport: pick(base.transport, local.transport, remote.transport),
    days,
  };
}
