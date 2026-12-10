import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { supabase } from "@/services/supabase";

/**
 * 함께 편집: 초대 링크 → (로그인) → 권한 요청 → 주인 승인.
 * DB 쪽 규칙은 supabase/migrations/0007_trip_members.sql 참고.
 */

export interface TripMember {
  userId: string;
  status: "pending" | "approved";
  displayName: string;
  email: string | null;
  createdAt: string;
}

export interface InviteInfo {
  title: string;
  destination: string;
  duration: number;
  ownerName: string;
  myStatus: "pending" | "approved" | null;
  isOwner: boolean;
}

// 헷갈리기 쉬운 문자(0/O, 1/l/I)를 뺀 알파벳
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

function randomCode(length = 10): string {
  let out = "";
  for (let i = 0; i < length; i++) {
    out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return out;
}

function appOrigin(): string {
  return Platform.OS === "web" && typeof window !== "undefined"
    ? window.location.origin
    : "https://nadl2.vercel.app";
}

export function buildJoinUrl(tripId: string, code: string): string {
  return `${appOrigin()}/join?trip=${encodeURIComponent(tripId)}&code=${encodeURIComponent(code)}`;
}

/** 초대 코드를 가져오거나(없으면) 새로 만든다. 주인만 가능. */
export async function getOrCreateInviteCode(tripId: string, renew = false): Promise<string | null> {
  if (!renew) {
    const { data } = await supabase.from("trips").select("invite_code").eq("id", tripId).maybeSingle();
    if (data?.invite_code) return data.invite_code as string;
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = randomCode();
    const { error } = await supabase.from("trips").update({ invite_code: code }).eq("id", tripId);
    if (!error) return code;
    if (error.code !== "23505") {
      console.error("[Nadl2 collab/invite]", error.message);
      return null;
    }
  }
  return null;
}

/** 초대 링크를 끈다 (이미 승인된 멤버는 유지). */
export async function disableInvite(tripId: string): Promise<boolean> {
  const { error } = await supabase.from("trips").update({ invite_code: null }).eq("id", tripId);
  return !error;
}

export async function listMembers(tripId: string): Promise<TripMember[]> {
  const { data, error } = await supabase
    .from("trip_members")
    .select("user_id, status, display_name, email, created_at")
    .eq("trip_id", tripId)
    .order("created_at", { ascending: true });
  if (error || !data) return [];
  return data.map((row: any) => ({
    userId: row.user_id,
    status: row.status,
    displayName: row.display_name || (row.email ? String(row.email).split("@")[0] : "여행자"),
    email: row.email ?? null,
    createdAt: row.created_at,
  }));
}

export async function approveMember(tripId: string, userId: string): Promise<boolean> {
  const { error } = await supabase
    .from("trip_members")
    .update({ status: "approved" })
    .eq("trip_id", tripId)
    .eq("user_id", userId);
  return !error;
}

/** 요청 거절 또는 멤버 내보내기 */
export async function removeMember(tripId: string, userId: string): Promise<boolean> {
  const { error } = await supabase
    .from("trip_members")
    .delete()
    .eq("trip_id", tripId)
    .eq("user_id", userId);
  return !error;
}

export async function getInviteInfo(tripId: string, code: string): Promise<InviteInfo | null> {
  const { data, error } = await supabase.rpc("get_trip_invite", { p_trip: tripId, p_code: code });
  const row = Array.isArray(data) ? data[0] : data;
  if (error || !row) return null;
  return {
    title: row.title,
    destination: row.destination,
    duration: row.duration,
    ownerName: row.owner_name,
    myStatus: row.my_status ?? null,
    isOwner: !!row.is_owner,
  };
}

/** 편집 권한 요청. 반환: "pending" | "approved" | "owner" | null(실패) */
export async function requestAccess(tripId: string, code: string): Promise<string | null> {
  const { data, error } = await supabase.rpc("request_trip_access", { p_trip: tripId, p_code: code });
  if (error) {
    console.error("[Nadl2 collab/request]", error.message);
    return null;
  }
  return typeof data === "string" ? data : null;
}

// 로그인 전에 연 초대 링크를 기억했다가 로그인 후 다시 연다.
const PENDING_JOIN_KEY = "nadl2-pending-join";

export async function savePendingJoin(trip: string, code: string): Promise<void> {
  try {
    await AsyncStorage.setItem(PENDING_JOIN_KEY, JSON.stringify({ trip, code }));
  } catch {}
}

export async function takePendingJoin(): Promise<{ trip: string; code: string } | null> {
  try {
    const raw = await AsyncStorage.getItem(PENDING_JOIN_KEY);
    if (!raw) return null;
    await AsyncStorage.removeItem(PENDING_JOIN_KEY);
    const parsed = JSON.parse(raw);
    return parsed?.trip && parsed?.code ? parsed : null;
  } catch {
    return null;
  }
}
