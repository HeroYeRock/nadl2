import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { TIME_SLOTS } from "@/constants/timeSlots";
import { recordPlaceSelection } from "@/services/popularity";
import { syncSharedTrip } from "@/services/share";
import { supabase } from "@/services/supabase";
import { mergeTrips } from "@/services/tripMerge";
import { createEmptyTrip } from "@/types/trip";
import type { NewTripForm, SlotItem, Trip } from "@/types/trip";

interface TripStore {
  trips: Trip[];
  hydrated: boolean;
  syncing: boolean;
  /** 로그인한 내 user id (클라우드 동기화 후 설정) */
  userId: string | null;
  /** 함께 편집 멤버 변경이 있을 때마다 증가 (요청/승인 목록 새로고침용) */
  memberTick: number;
  /** 일정·멤버 변경을 실시간으로 받는다. 해제 함수를 반환. */
  startRealtime: () => () => void;
  hydrateLocal: () => Promise<void>;
  syncFromCloud: () => Promise<void>;
  createTrip: (form: NewTripForm) => Promise<Trip>;
  updateTrip: (id: string, patch: Partial<Trip>) => Promise<void>;
  deleteTrip: (id: string) => Promise<void>;
  getTrip: (id: string) => Trip | undefined;
  addPlace: (tripId: string, day: number, slot: SlotItem) => Promise<void>;
  removePlace: (tripId: string, day: number, slotId: string) => Promise<void>;
  deleteSlot: (tripId: string, day: number, slotId: string) => Promise<void>;
  /** 지웠던 기본 시간대를 그날에 다시 표시 */
  restoreDefaultSlots: (tripId: string, day: number) => Promise<void>;
  setSlotTime: (tripId: string, day: number, slotId: string, time: string) => Promise<void>;
  updateSlot: (tripId: string, day: number, slot: SlotItem) => Promise<void>;
  fillAISlot: (tripId: string, day: number, slot: SlotItem) => Promise<void>;
  clearLocal: () => void;
}

const TRIPS_STORAGE_KEY = "nadl2-trips";

function updateDaySlot(trip: Trip, day: number, slotItem: SlotItem): Trip {
  return {
    ...trip,
    days: trip.days.map((dayPlan) => {
      if (dayPlan.day !== day) return dayPlan;
      const exists = dayPlan.slots.some((slot) => slot.slot === slotItem.slot);
      const slots = (
        exists
          ? dayPlan.slots.map((slot) => (slot.slot === slotItem.slot ? slotItem : slot))
          : [...dayPlan.slots, slotItem]
      ).sort((a, b) => a.time.localeCompare(b.time));
      return { ...dayPlan, slots };
    }),
    updatedAt: new Date().toISOString(),
  };
}

function readPersistedTrips(value: string | null): Trip[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    const trips = parsed?.state?.trips ?? parsed?.trips;
    return Array.isArray(trips) ? trips.map(migrateTrip) : [];
  } catch {
    return [];
  }
}

/**
 * 구 버전 trip에 신규 기본 슬롯(tea 등)이 누락된 경우 자동 보강.
 * 사용자 데이터는 잃지 않고, 누락된 슬롯만 빈 채로 추가.
 */
/**
 * 불러오기·저장 때마다 쓰는 정리 함수. 예전에는 빠진 기본 시간대를 빈 칸으로
 * 다시 채웠는데, 수정할 때마다 지운 칸이 빈 일정으로 되살아나는 원인이 되어
 * 이제는 아무것도 추가하지 않는다. (기본 시간대 복구는 restoreDefaultSlots 에서만)
 */
function migrateTrip(trip: Trip): Trip {
  return trip;
}

/** 빠진 기본 시간대를 빈 칸으로 채운다 ("지운 기본 시간대 다시 보기" 전용) */
function fillDefaultSlots(trip: Trip): Trip {
  const defaultIds = new Set(TIME_SLOTS.map((s) => s.id));
  let mutated = false;
  const days = trip.days.map((dayPlan) => {
    const presentIds = new Set(dayPlan.slots.map((s) => s.slot));
    // 사용자가 일부러 지운 기본 시간대는 다시 채우지 않는다
    const hidden = new Set(dayPlan.hiddenSlots ?? []);
    const missing = TIME_SLOTS.filter((s) => !presentIds.has(s.id) && !hidden.has(s.id));
    if (missing.length === 0) return dayPlan;
    mutated = true;
    const newSlots: SlotItem[] = [
      ...dayPlan.slots,
      ...missing.map<SlotItem>((s) => ({ slot: s.id, time: s.defaultTime })),
    ].sort((a, b) => a.time.localeCompare(b.time));
    return { ...dayPlan, slots: newSlots };
  });
  void defaultIds;
  return mutated ? { ...trip, days } : trip;
}

function rowToTrip(row: any): Trip {
  return {
    id: row.id,
    title: row.title,
    region: row.region,
    theme: row.theme,
    duration: row.duration,
    destination: row.destination,
    days: row.days ?? [],
    arrivalTime: row.arrival_time ?? undefined,
    departureTime: row.departure_time ?? undefined,
    transport: row.transport === "ferry" || row.transport === "flight" ? row.transport : undefined,
    ownerId: row.user_id ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function tripToRow(trip: Trip, userId: string) {
  return {
    id: trip.id,
    user_id: userId,
    title: trip.title,
    region: trip.region,
    theme: trip.theme,
    duration: trip.duration,
    destination: trip.destination,
    days: trip.days,
    arrival_time: trip.arrivalTime ?? null,
    departure_time: trip.departureTime ?? null,
    // 0008 마이그레이션 전에도 비행기 일정 저장이 깨지지 않도록 지정된 경우에만 보낸다
    ...(trip.transport ? { transport: trip.transport } : {}),
    created_at: trip.createdAt,
    updated_at: trip.updatedAt,
  };
}

async function persistLocal(trips: Trip[]): Promise<void> {
  try {
    await AsyncStorage.setItem(
      TRIPS_STORAGE_KEY,
      JSON.stringify({ state: { trips }, version: 0 }),
    );
  } catch {}
}

async function currentUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

/** 멤버(주인 아님)가 고칠 수 있는 필드만. user_id·updated_at 은 서버가 관리. */
function tripToUpdateRow(trip: Trip) {
  return {
    title: trip.title,
    region: trip.region,
    theme: trip.theme,
    duration: trip.duration,
    destination: trip.destination,
    days: trip.days,
    arrival_time: trip.arrivalTime ?? null,
    departure_time: trip.departureTime ?? null,
    ...(trip.transport ? { transport: trip.transport } : {}),
  };
}

// 마지막으로 서버와 맞춰 본 상태 (3-way 병합의 기준). 메모리에만 둔다.
const bases = new Map<string, Trip>();
// 서버에 쓰는 중인 trip (그동안 들어온 실시간 변경은 쓰기 쪽 병합에 맡긴다)
const writing = new Set<string>();

async function fetchRemote(id: string): Promise<Trip | null> {
  const { data, error } = await supabase.from("trips").select("*").eq("id", id).maybeSingle();
  if (error || !data) return null;
  return migrateTrip(rowToTrip(data));
}

/**
 * 서버에 저장. 그 사이 다른 사람이 고쳤으면(updated_at 불일치) 최신본과
 * 칸 단위로 병합한 뒤 다시 쓴다. 저장된 최종본을 반환.
 */
async function saveCloud(trip: Trip): Promise<Trip | null> {
  // 공유한 적 있는 trip 이면 공유 스냅샷도 최신화 (공유 안 했으면 no-op)
  void syncSharedTrip(trip);
  const userId = await currentUserId();
  if (!userId) return null;

  writing.add(trip.id);
  try {
    let base = bases.get(trip.id);
    if (!base && trip.ownerId) base = (await fetchRemote(trip.id)) ?? undefined;

    if (!base) {
      // 아직 서버에 없는 새 일정 → 내가 주인
      const { data, error } = await supabase
        .from("trips")
        .upsert(tripToRow(trip, userId), { onConflict: "id" })
        .select()
        .single();
      if (error || !data) {
        if (error) console.error("[Nadl2 cloud/upsert]", error.message);
        return null;
      }
      const saved = migrateTrip(rowToTrip(data));
      bases.set(saved.id, saved);
      return saved;
    }

    let local = trip;
    let expected = base;
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data, error } = await supabase
        .from("trips")
        .update(tripToUpdateRow(local))
        .eq("id", trip.id)
        .eq("updated_at", expected.updatedAt)
        .select();
      if (error) {
        console.error("[Nadl2 cloud/update]", error.message);
        return null;
      }
      if (data && data.length) {
        const saved = migrateTrip(rowToTrip(data[0]));
        bases.set(saved.id, saved);
        return saved;
      }
      // 다른 사람이 먼저 수정함 → 최신본과 병합 후 재시도
      const remote = await fetchRemote(trip.id);
      if (!remote) return null; // 삭제됐거나 권한이 사라짐
      local = mergeTrips(expected, local, remote);
      expected = remote;
    }
    console.error("[Nadl2 cloud/update] 동시 수정이 계속돼 저장하지 못했어요");
    return null;
  } finally {
    writing.delete(trip.id);
  }
}

async function deleteCloud(id: string): Promise<void> {
  const userId = await currentUserId();
  if (!userId) return;
  const { error } = await supabase.from("trips").delete().eq("id", id);
  if (error) console.error("[Nadl2 cloud/delete]", error.message);
}

async function leaveCloud(tripId: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from("trip_members")
    .delete()
    .eq("trip_id", tripId)
    .eq("user_id", userId);
  if (error) console.error("[Nadl2 cloud/leave]", error.message);
}

export const useTripStore = create<TripStore>()((set, get) => {
  /** 저장 후, 그동안 로컬이 안 바뀌었으면 서버 최종본(병합 결과)으로 교체 */
  async function commit(updated: Trip): Promise<void> {
    const saved = await saveCloud(updated);
    if (!saved) return;
    const current = get().trips.find((t) => t.id === saved.id);
    if (current !== updated) return; // 그 사이 또 고침 → 다음 저장이 병합
    const next = get().trips.map((t) => (t.id === saved.id ? saved : t));
    set({ trips: next });
    await persistLocal(next);
  }

  function applyRemote(remote: Trip) {
    const base = bases.get(remote.id);
    if (base && base.updatedAt === remote.updatedAt) return; // 내 저장의 메아리
    if (writing.has(remote.id)) return; // 저장 중 → 저장 쪽에서 병합
    bases.set(remote.id, remote);
    const trips = get().trips;
    const exists = trips.some((t) => t.id === remote.id);
    const next = exists
      ? trips.map((t) => (t.id === remote.id ? remote : t))
      : [remote, ...trips];
    set({ trips: next });
    void persistLocal(next);
  }

  function removeLocal(id: string) {
    bases.delete(id);
    const next = get().trips.filter((t) => t.id !== id);
    if (next.length === get().trips.length) return;
    set({ trips: next });
    void persistLocal(next);
  }

  return {
  trips: [],
  hydrated: false,
  syncing: false,
  userId: null,
  memberTick: 0,

  startRealtime: () => {
    const channel = supabase
      .channel(`nadl2-trips-${Date.now()}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "trips" }, (payload: any) => {
        if (payload.eventType === "DELETE") {
          if (payload.old?.id) removeLocal(payload.old.id);
          return;
        }
        if (payload.new?.id) applyRemote(migrateTrip(rowToTrip(payload.new)));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "trip_members" }, (payload: any) => {
        set({ memberTick: get().memberTick + 1 });
        const row = payload.new?.user_id ? payload.new : payload.old;
        // 내 멤버십이 바뀜(승인·회수) → 볼 수 있는 일정 목록 다시 받기
        if (row?.user_id && row.user_id === get().userId) void get().syncFromCloud();
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  },

  hydrateLocal: async () => {
    const value = await AsyncStorage.getItem(TRIPS_STORAGE_KEY).catch(() => null);
    const trips = readPersistedTrips(value);
    set({ trips, hydrated: true });
  },

  syncFromCloud: async () => {
    const userId = await currentUserId();
    if (!userId) {
      set({ syncing: false });
      return;
    }

    set({ syncing: true, userId });
    // 내 일정 + 함께 편집이 승인된 일정 (RLS 가 걸러준다)
    const { data, error } = await supabase
      .from("trips")
      .select("*")
      .order("updated_at", { ascending: false });

    if (error) {
      console.error("[Nadl2 cloud/list]", error.message);
      set({ syncing: false });
      return;
    }

    const cloudTrips = (data ?? []).map(rowToTrip).map(migrateTrip);
    bases.clear();
    for (const t of cloudTrips) bases.set(t.id, t);
    set({ trips: cloudTrips, syncing: false });
    await persistLocal(cloudTrips);
  },

  createTrip: async (form) => {
    const trip = createEmptyTrip(form);
    set((state) => ({ trips: [trip, ...state.trips] }));
    await persistLocal(get().trips);
    await commit(trip);
    return get().trips.find((t) => t.id === trip.id) ?? trip;
  },

  updateTrip: async (id, patch) => {
    const next = get().trips.map((trip) =>
      trip.id === id
        ? { ...trip, ...patch, updatedAt: new Date().toISOString() }
        : trip,
    );
    set({ trips: next });
    await persistLocal(next);
    const updated = next.find((t) => t.id === id);
    if (updated) await commit(updated);
  },

  deleteTrip: async (id) => {
    const trip = get().trips.find((t) => t.id === id);
    const userId = get().userId ?? (await currentUserId());
    const next = get().trips.filter((t) => t.id !== id);
    bases.delete(id);
    set({ trips: next });
    await persistLocal(next);
    if (trip?.ownerId && userId && trip.ownerId !== userId) {
      // 함께 편집 중인 남의 일정 → 삭제가 아니라 나가기
      await leaveCloud(id, userId);
    } else {
      await deleteCloud(id);
    }
  },

  getTrip: (id) => get().trips.find((trip) => trip.id === id),

  addPlace: async (tripId, day, slotItem) => {
    const next = get().trips.map((trip) =>
      trip.id === tripId ? updateDaySlot(trip, day, slotItem) : trip,
    );
    set({ trips: next });
    await persistLocal(next);
    const updated = next.find((t) => t.id === tripId);
    if (updated) {
      await commit(updated);
      if (slotItem.place?.placeId) {
        // fire-and-forget; trip 저장 실패와 분리
        recordPlaceSelection({
          placeId: slotItem.place.placeId,
          name: slotItem.place.name,
          address: slotItem.place.address,
          destination: updated.destination,
        });
      }
    }
  },

  removePlace: async (tripId, day, slotId) => {
    const next = get().trips.map((trip) => {
      if (trip.id !== tripId) return trip;
      return {
        ...trip,
        days: trip.days.map((dayPlan) => {
          if (dayPlan.day !== day) return dayPlan;
          return {
            ...dayPlan,
            slots: dayPlan.slots.map((slot) =>
              slot.slot === slotId
                ? { slot: slot.slot, time: slot.time }
                : slot,
            ),
          };
        }),
        updatedAt: new Date().toISOString(),
      };
    });
    set({ trips: next });
    await persistLocal(next);
    const updated = next.find((t) => t.id === tripId);
    if (updated) await commit(updated);
  },

  deleteSlot: async (tripId, day, slotId) => {
    const isDefault = TIME_SLOTS.some((s) => s.id === slotId);
    const next = get().trips.map((trip) => {
      if (trip.id !== tripId) return trip;
      return {
        ...trip,
        days: trip.days.map((dayPlan) => {
          if (dayPlan.day !== day) return dayPlan;
          const hidden = new Set(dayPlan.hiddenSlots ?? []);
          if (isDefault) hidden.add(slotId);
          return {
            ...dayPlan,
            slots: dayPlan.slots.filter((s) => s.slot !== slotId),
            ...(hidden.size ? { hiddenSlots: [...hidden] } : {}),
          };
        }),
        updatedAt: new Date().toISOString(),
      };
    });
    set({ trips: next });
    await persistLocal(next);
    const updated = next.find((t) => t.id === tripId);
    if (updated) await commit(updated);
  },

  restoreDefaultSlots: async (tripId, day) => {
    const next = get().trips.map((trip) => {
      if (trip.id !== tripId) return trip;
      const cleared = {
        ...trip,
        days: trip.days.map((dayPlan) => {
          if (dayPlan.day !== day) return dayPlan;
          const { hiddenSlots: _hidden, ...rest } = dayPlan;
          return rest;
        }),
        updatedAt: new Date().toISOString(),
      };
      return fillDefaultSlots(cleared); // 빠진 기본 시간대를 다시 채운다
    });
    set({ trips: next });
    await persistLocal(next);
    const updated = next.find((t) => t.id === tripId);
    if (updated) await commit(updated);
  },

  setSlotTime: async (tripId, day, slotId, time) => {
    const next = get().trips.map((trip) => {
      if (trip.id !== tripId) return trip;
      return {
        ...trip,
        days: trip.days.map((dayPlan) => {
          if (dayPlan.day !== day) return dayPlan;
          const slots = dayPlan.slots
            .map((s) => (s.slot === slotId ? { ...s, time } : s))
            .sort((a, b) => a.time.localeCompare(b.time));
          return { ...dayPlan, slots };
        }),
        updatedAt: new Date().toISOString(),
      };
    });
    set({ trips: next });
    await persistLocal(next);
    const updated = next.find((t) => t.id === tripId);
    if (updated) await commit(updated);
  },

  updateSlot: async (tripId, day, slotItem) => {
    const next = get().trips.map((trip) =>
      trip.id === tripId ? updateDaySlot(trip, day, slotItem) : trip,
    );
    set({ trips: next });
    await persistLocal(next);
    const updated = next.find((t) => t.id === tripId);
    if (updated) await commit(updated);
  },

  fillAISlot: async (tripId, day, slotItem) => {
    await get().addPlace(tripId, day, { ...slotItem, isAIFilled: true });
  },

  clearLocal: () => {
    bases.clear();
    set({ trips: [], userId: null });
    AsyncStorage.removeItem(TRIPS_STORAGE_KEY).catch(() => {});
  },
  };
});

// 앱 시작 시 한 번 로컬 캐시 hydrate
useTripStore.getState().hydrateLocal();
