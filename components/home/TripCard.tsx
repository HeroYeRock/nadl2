import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Scene, sceneFor } from "@/components/ui/Scene";
import { Colors } from "@/constants/colors";
import { formatShortKo } from "@/services/dates";
import { tripStatus } from "@/services/tripHelpers";
import type { Trip } from "@/types/trip";

interface Props {
  trip: Trip;
  onPress: () => void;
  /** 일정 보기 / 수정 버튼을 렌더할지. 기본 false (홈의 단순 카드). */
  showActions?: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
  /** 다른 사람 일정을 함께 편집 중이면 true (배지 표시, 삭제 대신 나가기) */
  shared?: boolean;
}

export function TripCard({ trip, onPress, showActions, onEdit, onDelete, shared }: Props) {
  const status = tripStatus(trip);
  const start = trip.days[0]?.date;
  const end = trip.days[trip.days.length - 1]?.date;

  return (
    <View style={showActions ? styles.cardWide : styles.card}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        style={({ pressed }) => pressed && { opacity: 0.85 }}
      >
        <View style={{ aspectRatio: showActions ? 2.5 : 2 }}>
          <Scene kind={sceneFor(trip.destination, trip.region, trip.transport)} height="100%" />
        </View>
        {shared ? (
          <View style={styles.sharedBadge}>
            <Ionicons name="people" size={12} color={Colors.primary} />
            <Text style={styles.sharedBadgeText}>함께 편집</Text>
          </View>
        ) : null}
        <View style={styles.body}>
          <Text style={styles.title} numberOfLines={1}>
            {trip.title}
          </Text>
          {start ? (
            <Text style={styles.meta} numberOfLines={1}>
              {formatShortKo(start)}
              {showActions && end && end !== start ? ` ~ ${formatShortKo(end)}` : ` 출발`}
            </Text>
          ) : null}
          <Text style={[styles.status, status.done && { color: Colors.success }]}>{status.label}</Text>
        </View>
      </Pressable>

      {showActions ? (
        <View style={styles.actions}>
          <Pressable onPress={onPress} accessibilityRole="button" style={styles.viewBtn}>
            <Text style={styles.viewBtnText}>일정 보기</Text>
          </Pressable>
          <Pressable onPress={onEdit} accessibilityRole="button" style={styles.editBtn}>
            <Text style={styles.editBtnText}>수정</Text>
          </Pressable>
          {onDelete ? (
            <Pressable
              onPress={onDelete}
              accessibilityRole="button"
              accessibilityLabel={shared ? "일정 나가기" : "일정 삭제"}
              style={styles.deleteBtn}
            >
              <Ionicons name={shared ? "exit-outline" : "trash-outline"} size={18} color={Colors.textThird} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: 176, borderRadius: 20, backgroundColor: Colors.card, overflow: "hidden" },
  cardWide: { flex: 1, borderRadius: 24, backgroundColor: Colors.card, overflow: "hidden" },
  sharedBadge: {
    position: "absolute",
    top: 10,
    right: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: "white",
  },
  sharedBadgeText: { color: Colors.primary, fontSize: 12, fontWeight: "600" },
  body: { paddingHorizontal: 14, paddingTop: 11, paddingBottom: 13 },
  title: { fontSize: 16, fontWeight: "700", color: Colors.textPrimary },
  meta: { fontSize: 13, color: Colors.textSecond, marginTop: 3 },
  status: { fontSize: 13, fontWeight: "600", color: Colors.primary, marginTop: 4 },
  actions: { flexDirection: "row", gap: 8, paddingHorizontal: 14, paddingBottom: 14 },
  viewBtn: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  viewBtnText: { color: "white", fontSize: 14, fontWeight: "700" },
  editBtn: {
    height: 44,
    paddingHorizontal: 20,
    borderRadius: 22,
    backgroundColor: Colors.tint,
    alignItems: "center",
    justifyContent: "center",
  },
  editBtnText: { fontSize: 14, fontWeight: "600", color: Colors.primary },
  deleteBtn: { width: 40, height: 44, alignItems: "center", justifyContent: "center" },
});
