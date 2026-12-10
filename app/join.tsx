import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Colors } from "@/constants/colors";
import { durationLabelKo } from "@/services/dates";
import { getInviteInfo, requestAccess, type InviteInfo } from "@/services/collab";
import { useTripStore } from "@/stores/tripStore";

/**
 * 함께 편집 초대 링크(/join?trip=...&code=...) 화면.
 * 로그인한 사용자가 편집 권한을 요청하고, 주인이 승인하면 일정으로 이동한다.
 */
export default function JoinScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ trip?: string; code?: string }>();
  const tripId = typeof params.trip === "string" ? params.trip : "";
  const code = typeof params.code === "string" ? params.code : "";

  const [loading, setLoading] = useState(true);
  const [info, setInfo] = useState<InviteInfo | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const memberTick = useTripStore((s) => s.memberTick);
  const hasTrip = useTripStore((s) => s.trips.some((t) => t.id === tripId));

  async function load() {
    if (!tripId || !code) {
      setLoading(false);
      return;
    }
    const result = await getInviteInfo(tripId, code);
    setInfo(result);
    setStatus(result?.isOwner ? "owner" : result?.myStatus ?? null);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [tripId, code]);

  // 주인이 승인하면 실시간으로 상태 갱신
  useEffect(() => {
    if (status === "pending") load();
  }, [memberTick]);

  async function request() {
    setBusy(true);
    setError(null);
    const result = await requestAccess(tripId, code);
    setBusy(false);
    if (!result) {
      setError("요청을 보내지 못했어요. 링크가 만료됐을 수 있어요.");
      return;
    }
    setStatus(result);
  }

  function openTrip() {
    router.replace({ pathname: "/trip/[id]", params: { id: tripId } });
  }

  const canOpen = (status === "approved" || status === "owner") && hasTrip;

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 40 }]}>
      <View style={styles.card}>
        <View style={styles.icon}>
          <Ionicons name="people-outline" size={28} color={Colors.primary} />
        </View>

        {loading ? (
          <ActivityIndicator color={Colors.primary} />
        ) : !info ? (
          <>
            <Text style={styles.title}>초대 링크를 열 수 없어요</Text>
            <Text style={styles.desc}>링크가 잘못됐거나 주인이 초대를 끈 상태예요.</Text>
          </>
        ) : (
          <>
            <Text style={styles.kicker}>{info.ownerName}님의 여행</Text>
            <Text style={styles.title}>{info.title}</Text>
            <Text style={styles.desc}>
              {info.destination} · {durationLabelKo(info.duration)}
            </Text>

            {status === "owner" ? (
              <Text style={styles.note}>내가 만든 일정이에요.</Text>
            ) : status === "approved" ? (
              <Text style={styles.note}>편집 권한이 승인됐어요. 함께 일정을 수정할 수 있어요.</Text>
            ) : status === "pending" ? (
              <View style={styles.waiting}>
                <ActivityIndicator size="small" color={Colors.primary} />
                <Text style={styles.waitingText}>주인의 승인을 기다리는 중이에요</Text>
              </View>
            ) : (
              <Text style={styles.note}>
                편집 권한을 요청하면, 주인이 승인한 뒤 함께 일정을 수정할 수 있어요.
              </Text>
            )}

            {error ? <Text style={styles.error}>{error}</Text> : null}

            {status === "approved" || status === "owner" ? (
              <Pressable
                onPress={openTrip}
                disabled={!canOpen}
                style={[styles.primaryBtn, !canOpen && { opacity: 0.6 }]}
              >
                {canOpen ? (
                  <Text style={styles.primaryText}>일정 열기</Text>
                ) : (
                  <ActivityIndicator color="white" />
                )}
              </Pressable>
            ) : status !== "pending" ? (
              <Pressable onPress={request} disabled={busy} style={[styles.primaryBtn, busy && { opacity: 0.6 }]}>
                {busy ? <ActivityIndicator color="white" /> : <Text style={styles.primaryText}>편집 권한 요청</Text>}
              </Pressable>
            ) : null}
          </>
        )}

        <Pressable onPress={() => router.replace("/(tabs)")} style={styles.secondaryBtn}>
          <Text style={styles.secondaryText}>홈으로</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg, paddingHorizontal: 20 },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 24,
    alignItems: "center",
    gap: 8,
  },
  icon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#FFF3EE",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  kicker: { fontSize: 13, fontWeight: "800", color: Colors.primary },
  title: { fontSize: 22, fontWeight: "900", color: Colors.textPrimary, textAlign: "center" },
  desc: { fontSize: 14, color: Colors.textSecond, textAlign: "center" },
  note: { fontSize: 13, color: Colors.textSecond, textAlign: "center", marginTop: 10, lineHeight: 19 },
  waiting: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12 },
  waitingText: { fontSize: 14, fontWeight: "800", color: Colors.textPrimary },
  error: { fontSize: 13, color: Colors.error, marginTop: 8, textAlign: "center" },
  primaryBtn: {
    alignSelf: "stretch",
    height: 48,
    borderRadius: 10,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 16,
  },
  primaryText: { color: "white", fontSize: 15, fontWeight: "900" },
  secondaryBtn: { paddingVertical: 12, marginTop: 4 },
  secondaryText: { color: Colors.textSecond, fontSize: 13, fontWeight: "700" },
});
