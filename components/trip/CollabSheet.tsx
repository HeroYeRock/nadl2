import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Colors, Display } from "@/constants/colors";
import {
  approveMember,
  buildJoinUrl,
  disableInvite,
  getOrCreateInviteCode,
  listMembers,
  removeMember,
  type TripMember,
} from "@/services/collab";
import { useTripStore } from "@/stores/tripStore";
import type { Trip } from "@/types/trip";

interface Props {
  trip: Trip;
  visible: boolean;
  onClose: () => void;
}

function confirm(message: string): Promise<boolean> {
  if (Platform.OS === "web") return Promise.resolve(window.confirm(message));
  return new Promise((resolve) => {
    Alert.alert("확인", message, [
      { text: "취소", style: "cancel", onPress: () => resolve(false) },
      { text: "확인", style: "destructive", onPress: () => resolve(true) },
    ]);
  });
}

/** 함께 편집: 초대 링크, 권한 요청 승인/거절, 멤버 관리 */
export function CollabSheet({ trip, visible, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const userId = useTripStore((s) => s.userId);
  const memberTick = useTripStore((s) => s.memberTick);
  const deleteTrip = useTripStore((s) => s.deleteTrip);
  const isOwner = !trip.ownerId || trip.ownerId === userId;

  const [members, setMembers] = useState<TripMember[]>([]);
  const [loading, setLoading] = useState(false);
  const [linkBusy, setLinkBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function refresh() {
    if (!isOwner) return;
    setLoading(true);
    setMembers(await listMembers(trip.id));
    setLoading(false);
  }

  useEffect(() => {
    if (visible) refresh();
  }, [visible, trip.id, memberTick]);

  async function shareInvite(renew = false) {
    setLinkBusy(true);
    setNotice(null);
    const code = await getOrCreateInviteCode(trip.id, renew);
    setLinkBusy(false);
    if (!code) {
      setNotice("초대 링크를 만들지 못했어요. 잠시 후 다시 시도해 주세요.");
      return;
    }
    const url = buildJoinUrl(trip.id, code);
    const text = `'${trip.title}' 일정을 같이 짜요! 링크를 열고 편집 권한을 요청해 주세요.`;

    if (Platform.OS === "web" && typeof navigator !== "undefined") {
      if (navigator.share) {
        try {
          await navigator.share({ title: trip.title, text, url });
          return;
        } catch (e) {
          if ((e as DOMException)?.name === "AbortError") return;
        }
      }
      try {
        await navigator.clipboard.writeText(`${text}\n${url}`);
        setNotice("초대 링크를 복사했어요. 같이 짤 사람에게 보내 주세요.");
      } catch {
        setNotice(url);
      }
      return;
    }
    await Share.share({ message: `${text}\n${url}`, url });
  }

  async function turnOffInvite() {
    if (!(await confirm("초대 링크를 끌까요? 이미 승인된 사람은 그대로 편집할 수 있어요."))) return;
    if (await disableInvite(trip.id)) setNotice("초대 링크를 껐어요. 새로 공유하면 새 링크가 만들어져요.");
  }

  async function approve(member: TripMember) {
    if (await approveMember(trip.id, member.userId)) refresh();
  }

  async function remove(member: TripMember) {
    const msg =
      member.status === "pending"
        ? `${member.displayName}님의 요청을 거절할까요?`
        : `${member.displayName}님을 내보낼까요? 더 이상 이 일정을 보거나 고칠 수 없어요.`;
    if (!(await confirm(msg))) return;
    if (await removeMember(trip.id, member.userId)) refresh();
  }

  async function leave() {
    if (!(await confirm("이 일정에서 나갈까요? 내 여행 목록에서 사라져요."))) return;
    onClose();
    await deleteTrip(trip.id);
    router.replace("/(tabs)/trips");
  }

  const pending = members.filter((m) => m.status === "pending");
  const approved = members.filter((m) => m.status === "approved");

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}>
          <View style={styles.header}>
            <Text style={styles.title}>함께 편집</Text>
            <Pressable onPress={onClose} style={styles.close}>
              <Ionicons name="close" size={20} color={Colors.textSecond} />
            </Pressable>
          </View>

          {isOwner ? (
            <ScrollView style={{ maxHeight: 460 }} contentContainerStyle={{ gap: 14 }}>
              <Text style={styles.desc}>
                초대 링크를 받은 사람이 로그인하고 편집 권한을 요청하면, 여기서 승인할 수 있어요.
                승인된 사람과는 일정이 실시간으로 함께 바뀌어요.
              </Text>

              <Pressable onPress={() => shareInvite(false)} disabled={linkBusy} style={styles.primaryBtn}>
                {linkBusy ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <>
                    <Ionicons name="link-outline" size={16} color="white" />
                    <Text style={styles.primaryText}>편집 초대 링크 보내기</Text>
                  </>
                )}
              </Pressable>
              <Pressable onPress={turnOffInvite} style={styles.linkBtn}>
                <Text style={styles.linkText}>초대 링크 끄기</Text>
              </Pressable>
              {notice ? <Text style={styles.notice}>{notice}</Text> : null}

              <Text style={styles.section}>권한 요청 {pending.length ? `(${pending.length})` : ""}</Text>
              {loading && !members.length ? (
                <ActivityIndicator color={Colors.primary} />
              ) : pending.length === 0 ? (
                <Text style={styles.empty}>새 요청이 없어요.</Text>
              ) : (
                pending.map((m) => (
                  <View key={m.userId} style={styles.row}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.name}>{m.displayName}</Text>
                      {m.email ? <Text style={styles.email}>{m.email}</Text> : null}
                    </View>
                    <Pressable onPress={() => remove(m)} style={styles.rejectBtn}>
                      <Text style={styles.rejectText}>거절</Text>
                    </Pressable>
                    <Pressable onPress={() => approve(m)} style={styles.approveBtn}>
                      <Text style={styles.approveText}>승인</Text>
                    </Pressable>
                  </View>
                ))
              )}

              <Text style={styles.section}>함께 편집 중 {approved.length ? `(${approved.length})` : ""}</Text>
              {approved.length === 0 ? (
                <Text style={styles.empty}>아직 함께 편집하는 사람이 없어요.</Text>
              ) : (
                approved.map((m) => (
                  <View key={m.userId} style={styles.row}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.name}>{m.displayName}</Text>
                      {m.email ? <Text style={styles.email}>{m.email}</Text> : null}
                    </View>
                    <Pressable onPress={() => remove(m)} style={styles.rejectBtn}>
                      <Text style={styles.rejectText}>내보내기</Text>
                    </Pressable>
                  </View>
                ))
              )}
            </ScrollView>
          ) : (
            <View style={{ gap: 14 }}>
              <Text style={styles.desc}>
                다른 사람의 일정을 함께 편집하고 있어요. 내가 고친 내용은 모두에게 실시간으로 반영돼요.
              </Text>
              <Pressable onPress={leave} style={styles.leaveBtn}>
                <Text style={styles.leaveText}>이 일정에서 나가기</Text>
              </Pressable>
            </View>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: Colors.bg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
  },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  title: { fontSize: 20, ...Display, color: Colors.textPrimary },
  close: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.card,
    alignItems: "center",
    justifyContent: "center",
  },
  desc: { fontSize: 13, color: Colors.textSecond, lineHeight: 19 },
  primaryBtn: {
    height: 46,
    borderRadius: 16,
    backgroundColor: Colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  primaryText: { color: "white", fontSize: 14, fontWeight: "700" },
  linkBtn: { alignSelf: "center", paddingVertical: 2 },
  linkText: { fontSize: 12, color: Colors.textThird, fontWeight: "500", textDecorationLine: "underline" },
  notice: { fontSize: 12, color: Colors.info, textAlign: "center" },
  section: { fontSize: 14, fontWeight: "700", color: Colors.textPrimary, marginTop: 4 },
  empty: { fontSize: 12, color: Colors.textThird },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 12,
  },
  name: { fontSize: 14, fontWeight: "700", color: Colors.textPrimary },
  email: { fontSize: 12, color: Colors.textSecond, marginTop: 2 },
  approveBtn: { backgroundColor: Colors.primary, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  approveText: { color: "white", fontSize: 12, fontWeight: "700" },
  rejectBtn: { backgroundColor: Colors.bg, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  rejectText: { color: Colors.textSecond, fontSize: 12, fontWeight: "600" },
  leaveBtn: {
    height: 46,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.error,
    alignItems: "center",
    justifyContent: "center",
  },
  leaveText: { color: Colors.error, fontSize: 14, fontWeight: "700" },
});
