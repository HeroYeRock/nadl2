import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { Colors } from "@/constants/colors";
import { categoryByKey, categoryByLabel, getSlotInfo, isCustomSlotId } from "@/constants/timeSlots";
import type { SlotItem } from "@/types/trip";

interface Props {
  slot: SlotItem;
  isLast: boolean;
  pinColor: string;
  onAdd: () => void;
  onRemove: () => void;
  onChangeTime?: (time: string) => void;
  onDelete?: () => void;
  /** 장소가 든 칸을 다른 장소/시각/라벨로 바꾸기 */
  onEdit?: () => void;
  blocked?: boolean;
  blockedReason?: string;
}

function normalizeTimeInput(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

function isValidTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/** 탭하면 시각을 직접 편집할 수 있는 타임라인 좌측 시간 표시 */
function EditableTime({
  time,
  onChangeTime,
  blocked,
}: {
  time: string;
  onChangeTime?: (time: string) => void;
  blocked?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(time);

  if (!onChangeTime) {
    return <Text style={[styles.time, blocked && styles.timeBlocked]}>{time}</Text>;
  }

  function commit() {
    setEditing(false);
    if (isValidTime(draft) && draft !== time) onChangeTime?.(draft);
    else setDraft(time);
  }

  if (editing) {
    return (
      <TextInput
        value={draft}
        onChangeText={(t) => setDraft(normalizeTimeInput(t))}
        onBlur={commit}
        onSubmitEditing={commit}
        autoFocus
        keyboardType="numbers-and-punctuation"
        maxLength={5}
        placeholder="HH:MM"
        placeholderTextColor={Colors.textThird}
        style={styles.timeEdit}
      />
    );
  }

  return (
    <Pressable
      onPress={() => {
        setDraft(time);
        setEditing(true);
      }}
      hitSlop={6}
      style={styles.timeTapWrap}
      accessibilityLabel={`${time} 시각 바꾸기`}
    >
      <Text style={[styles.time, blocked && styles.timeBlocked]}>{time}</Text>
    </Pressable>
  );
}

export function TimelineItem({
  slot,
  isLast,
  pinColor,
  onAdd,
  onRemove,
  onChangeTime,
  onDelete,
  onEdit,
  blocked,
  blockedReason,
}: Props) {
  const isCustom = isCustomSlotId(slot.slot);
  // 라벨이 기본 시간대 이름(아침/점심/…)이면 그 시간대 아이콘·색을 쓴다
  const base = getSlotInfo(slot.slot);
  const cat = categoryByKey(slot.category) ?? categoryByLabel(slot.customLabel);
  const info = cat ? { ...base, icon: cat.icon, color: cat.color, bgColor: cat.bgColor } : base;
  // 배지: 아이콘 + 종류 이름(점심/쇼핑/…). 직접 적은 라벨은 옆에 회색 글씨로 따로.
  const custom = slot.customLabel?.trim();
  const kindLabel = cat?.label ?? (isCustom ? custom || info.label : info.label);
  const subLabel = custom && custom !== kindLabel ? custom : undefined;

  if (blocked && !slot.place) {
    return (
      <Animated.View entering={FadeInDown.duration(220)} style={styles.row}>
        <View style={styles.spine}>
          <EditableTime time={slot.time} onChangeTime={onChangeTime} blocked />
          <View style={[styles.dot, styles.dotBlocked]} />
          {!isLast ? <View style={styles.line} /> : null}
        </View>
        <View style={styles.cardWrap}>
          <View style={[styles.card, styles.cardBlocked]}>
            <View style={styles.blockedRow}>
              <Text style={styles.blockedText}>
                {blockedReason ?? "비행기 이동 시간대"}
              </Text>
              {onDelete ? (
                <Pressable onPress={onDelete} hitSlop={8} accessibilityLabel="이 칸 삭제" style={styles.deleteInline}>
                  <Ionicons name="trash-outline" size={16} color={Colors.textThird} />
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>
      </Animated.View>
    );
  }

  return (
    <Animated.View entering={FadeInDown.duration(220)} style={styles.row}>
      <View style={styles.spine}>
        <EditableTime time={slot.time} onChangeTime={onChangeTime} />
        <View style={[styles.dot, { backgroundColor: slot.place ? pinColor : Colors.borderLight }]} />
        {!isLast ? <View style={styles.line} /> : null}
      </View>

      <Pressable onPress={slot.place ? onEdit : onAdd} style={styles.cardWrap}>
        <View style={[styles.card, !slot.place && styles.cardEmpty]}>
          <View style={styles.badgeRow}>
            <View style={styles.badge}>
              <Ionicons name={info.icon as any} size={15} color={info.color} />
              <Text style={[styles.badgeText, { color: info.color }]}>{kindLabel}</Text>
            </View>
            {subLabel ? (
              <Text style={styles.subLabel} numberOfLines={1}>
                {subLabel}
              </Text>
            ) : null}
            <View style={{ flex: 1 }} />
            <View style={styles.actionRow}>
              {slot.place && onEdit ? (
                <Pressable onPress={onEdit} hitSlop={8} style={styles.deleteBtn}>
                  <Text style={styles.editText}>변경</Text>
                </Pressable>
              ) : null}
              {slot.place && !isCustom ? (
                <Pressable onPress={onRemove} hitSlop={8} accessibilityLabel="장소만 비우기" style={styles.deleteBtn}>
                  <Text style={[styles.editText, { color: Colors.textThird }]}>비우기</Text>
                </Pressable>
              ) : null}
              {onDelete ? (
                <Pressable onPress={onDelete} hitSlop={8} accessibilityLabel="이 칸 삭제" style={styles.deleteBtn}>
                  <Ionicons name="trash-outline" size={17} color={Colors.textThird} />
                </Pressable>
              ) : null}
            </View>
          </View>

          {slot.place ? (
            <View style={styles.placeRow}>
              <View style={styles.placeInfo}>
                <Text style={styles.placeName} numberOfLines={1}>
                  {slot.place.name}
                </Text>
                <Text style={styles.placeAddress} numberOfLines={1}>
                  {slot.place.address}
                </Text>
                <View style={styles.placeMeta}>
                  {slot.place.rating ? <Text style={styles.rating}>★ {slot.place.rating}</Text> : null}
                  {slot.isAIFilled ? (
                    <View style={styles.aiBadge}>
                      <Text style={styles.aiText}>AI 추천</Text>
                    </View>
                  ) : null}
                  {slot.durationMin ? <Text style={styles.duration}>약 {slot.durationMin}분</Text> : null}
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.emptyRow}>
              <Text style={styles.emptyText}>{info.description}</Text>
              <Ionicons name="add-circle-outline" size={19} color={Colors.primary} />
            </View>
          )}
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  subLabel: { flexShrink: 1, marginLeft: 8, fontSize: 13, color: Colors.textThird },
  actionRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  editText: { fontSize: 13, fontWeight: "600", color: Colors.primary },
  row: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 4,
  },
  spine: {
    width: 46,
    alignItems: "center",
    paddingTop: 12,
  },
  time: { fontSize: 13, fontWeight: "700", color: Colors.textPrimary },
  timeTapWrap: { marginBottom: 5, borderBottomWidth: 1, borderStyle: "dashed", borderBottomColor: Colors.borderLight },
  timeEdit: {
    width: 44,
    fontSize: 12,
    fontWeight: "600",
    color: Colors.primary,
    textAlign: "center",
    borderBottomWidth: 1,
    borderBottomColor: Colors.primary,
    paddingVertical: 0,
    marginBottom: 4,
  },
  dot: {
    width: 13,
    height: 13,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: "white",
  },
  line: {
    flex: 1,
    width: 1.5,
    minHeight: 14,
    backgroundColor: Colors.border,
    marginTop: 4,
  },
  cardWrap: {
    flex: 1,
    paddingBottom: 10,
  },
  card: { backgroundColor: Colors.card, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 11 },
  cardEmpty: { backgroundColor: "transparent", borderWidth: 1.5, borderStyle: "dashed", borderColor: Colors.borderLight },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 3,
  },
  badge: { flexDirection: "row", alignItems: "center", gap: 5 },
  deleteBtn: { minWidth: 28, height: 28, alignItems: "center", justifyContent: "center" },
  deleteInline: {
    marginLeft: "auto",
    padding: 2,
  },
  badgeText: { fontSize: 13, fontWeight: "700" },
  placeRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  placeInfo: {
    flex: 1,
  },
  placeName: {
    fontSize: 16,
    fontWeight: "700",
    color: Colors.textPrimary,
  },
  placeAddress: {
    fontSize: 12,
    color: Colors.textSecond,
    marginTop: 3,
  },
  placeMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 7,
    flexWrap: "wrap",
  },
  rating: {
    fontSize: 12,
    color: Colors.warning,
    fontWeight: "600",
  },
  aiBadge: {
    backgroundColor: Colors.aiBg,
    borderRadius: 8,
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  aiText: {
    fontSize: 11,
    color: Colors.aiText,
    fontWeight: "600",
  },
  duration: {
    fontSize: 12,
    color: Colors.textThird,
  },
  emptyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  emptyText: {
    flex: 1,
    fontSize: 13,
    color: Colors.textThird,
    lineHeight: 18,
  },
  timeBlocked: {
    color: Colors.textThird,
  },
  dotBlocked: {
    backgroundColor: Colors.border,
    borderColor: Colors.bg,
  },
  cardBlocked: { backgroundColor: "transparent", paddingVertical: 8 },
  blockedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 4,
  },
  blockedText: {
    fontSize: 12,
    color: Colors.textThird,
    fontWeight: "500",
  },
});
