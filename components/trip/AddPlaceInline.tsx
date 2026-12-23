import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { Colors } from "@/constants/colors";
import { PLACE_CATEGORIES, SLOT_MAP, categoryByKey, categoryByLabel } from "@/constants/timeSlots";
import { getPlaceDetail, searchPlaces, type PlaceSuggestion } from "@/services/api";
import { useTripStore } from "@/stores/tripStore";
import type { Place, SlotId, SlotItem } from "@/types/trip";
import { PlaceInsights } from "@/components/trip/PlaceInsights";

interface Props {
  tripId: string;
  day: number;
  destination: string;
  /** (호환용) 예전 모드 값 — 지금은 한 화면에서 시간대 아이콘 + 직접 시각을 함께 씀 */
  initialMode?: "slot" | "custom";
  /** 미리 선택할 기본 시간대 */
  initialSlot?: SlotId;
  /** 이미 장소가 든 칸을 고칠 때: 그 칸(같은 id)을 새 장소/시각/라벨로 바꾼다 */
  editSlot?: SlotItem;
  onClose: () => void;
  /** 카드 위치/여백 덮어쓰기 (타임라인 칸 아래에 붙일 때) */
  style?: StyleProp<ViewStyle>;
}

function normalizeTimeInput(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

function isValidTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/**
 * 페이지 이동 없이 그 자리에서 장소를 추가/변경하는 인라인 패널.
 * - 시간대 아이콘(아침/점심/…)을 누르면 그 시간대 시각이 채워짐
 * - 시각을 그대로 두면 그 기본 시간대 칸에, 바꾸면 새 칸(직접 입력)으로 추가
 */
export function AddPlaceInline({
  tripId,
  day,
  destination,
  initialSlot,
  editSlot,
  onClose,
  style,
}: Props) {
  const addPlace = useTripStore((state) => state.addPlace);
  const updateSlot = useTripStore((state) => state.updateSlot);
  const trip = useTripStore((state) => state.trips.find((t) => t.id === tripId));
  const customIdRef = useRef(`custom-${Date.now()}`);
  const dayPlan = trip?.days.find((p) => p.day === day);

  const slotTime = (id: SlotId) =>
    dayPlan?.slots.find((s) => s.slot === id)?.time ?? SLOT_MAP[id]?.defaultTime ?? "12:00";

  const editIsDefault = !!editSlot && !!SLOT_MAP[editSlot.slot as SlotId];
  // 빈 칸(아침/오후/…)을 눌러 열었으면 그 칸에 채운다
  const targetSlot: SlotId | null = !editSlot && initialSlot ? initialSlot : null;
  const startCat =
    categoryByKey(editSlot?.category) ??
    categoryByLabel(editSlot?.customLabel) ??
    PLACE_CATEGORIES.find((c) => c.slotId && c.slotId === (editIsDefault ? editSlot!.slot : initialSlot));

  const [catKey, setCatKey] = useState<string | null>(startCat?.key ?? null);
  const [time, setTime] = useState(
    editSlot ? editSlot.time : initialSlot ? slotTime(initialSlot) : "",
  );
  const [label, setLabel] = useState(editSlot?.customLabel ?? "");
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [preview, setPreview] = useState<Place | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);

  const cat = PLACE_CATEGORIES.find((c) => c.key === catKey);

  // 아이콘은 종류만 고른다 (라벨은 그대로 유지)
  function pickCategory(key: string) {
    if (catKey === key) {
      setCatKey(null);
      return;
    }
    const next = PLACE_CATEGORIES.find((c) => c.key === key)!;
    setCatKey(key);
    // 특정 칸을 채우거나 고치는 중이면 시각은 그대로, 새로 추가할 땐 종류별 추천 시각
    if (!targetSlot && !editSlot) {
      setTime(next.slotId ? slotTime(next.slotId as SlotId) : next.defaultTime);
    }
  }

  const searchHint = useMemo(() => {
    const desc = cat?.description ?? (targetSlot ? SLOT_MAP[targetSlot]?.description : undefined);
    return `${destination || ""} ${desc ?? ""}`.trim() || "장소 검색";
  }, [cat, targetSlot, destination]);

  useEffect(() => {
    const text = query.trim();
    if (text.length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      setIsSearching(true);
      const results = await searchPlaces(text);
      setSuggestions(results);
      setIsSearching(false);
    }, 360);
    return () => clearTimeout(timer);
  }, [query]);

  const timeOk = isValidTime(time);
  const canPick = timeOk;
  const trimmedLabel = label.trim() || undefined;
  const labelFor = (slotId?: string) =>
    slotId && SLOT_MAP[slotId]?.label === trimmedLabel ? undefined : trimmedLabel;

  async function openPreview(s: PlaceSuggestion) {
    if (!canPick) return;
    setIsLoadingPreview(true);
    setPreview(null);
    const detail = await getPlaceDetail(s.placeId, { withInsights: true });
    setIsLoadingPreview(false);
    if (detail) setPreview(detail);
  }

  // 변경 모드: 장소는 그대로 두고 시각·라벨만 저장
  const detailsChanged =
    !!editSlot &&
    (time !== editSlot.time ||
      trimmedLabel !== (editSlot.customLabel || undefined) ||
      (catKey ?? undefined) !== editSlot.category);
  async function saveDetails() {
    if (!editSlot || !timeOk) return;
    setIsSaving(true);
    await updateSlot(tripId, day, { ...editSlot, time, customLabel: trimmedLabel, category: catKey ?? undefined });
    setIsSaving(false);
    onClose();
  }

  async function confirmAdd() {
    if (!preview || !timeOk) return;
    setIsSaving(true);
    if (editSlot) {
      // 같은 칸(id)을 새 장소로 교체 (메모·소요시간 등은 유지)
      await updateSlot(tripId, day, {
        ...editSlot,
        time,
        customLabel: trimmedLabel,
        category: catKey ?? undefined,
        place: preview,
        isAIFilled: false,
      });
    } else if (targetSlot) {
      // 눌러서 연 빈 칸에 채우기
      await addPlace(tripId, day, {
        slot: targetSlot,
        time,
        place: preview,
        customLabel: labelFor(targetSlot),
        category: catKey ?? undefined,
      });
    } else if (
      cat?.slotId &&
      time === slotTime(cat.slotId as SlotId) &&
      !dayPlan?.slots.find((s) => s.slot === cat.slotId)?.place
    ) {
      // 아침/점심/일몰: 비어 있는 기본 칸에 그대로 넣기
      await addPlace(tripId, day, {
        slot: cat.slotId,
        time,
        place: preview,
        customLabel: labelFor(cat.slotId),
        category: catKey ?? undefined,
      });
    } else {
      await addPlace(tripId, day, {
        slot: customIdRef.current,
        time,
        place: preview,
        customLabel: trimmedLabel ?? cat?.label,
        category: catKey ?? undefined,
      });
    }
    setIsSaving(false);
    onClose();
  }

  return (
    <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(120)} style={[styles.card, style]}>
      <View style={styles.headerRow}>
        <Text style={styles.title} numberOfLines={1}>
          {editSlot ? `변경: ${editSlot.place?.name ?? "장소"}` : "장소 추가"}
        </Text>
        <Pressable onPress={onClose} hitSlop={8} style={styles.closeBtn}>
          <Ionicons name="close" size={18} color={Colors.textSecond} />
        </Pressable>
      </View>

      {/* 가로 스크롤 대신 줄바꿈: 마우스·작은 화면에서도 모든 아이콘이 보이게 */}
      <View style={styles.slotList}>
        {PLACE_CATEGORIES.map((item) => {
          const active = catKey === item.key;
          return (
            <Pressable
              key={item.key}
              onPress={() => pickCategory(item.key)}
              style={[styles.slotChip, active && styles.slotChipActive]}
            >
              <Ionicons name={item.icon as any} size={14} color={active ? "white" : item.color} />
              <Text style={[styles.slotText, active && styles.slotTextActive]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.fieldRow}>
        <View style={styles.timeBox}>
          <Ionicons name="time-outline" size={16} color={Colors.textThird} />
          <TextInput
            value={time}
            onChangeText={(t) => setTime(normalizeTimeInput(t))}
            placeholder="HH:MM"
            placeholderTextColor={Colors.textThird}
            keyboardType="numbers-and-punctuation"
            maxLength={5}
            style={styles.timeInput}
          />
        </View>
        <View style={styles.labelBox}>
          <Ionicons
            name={(cat?.icon ?? "bookmark-outline") as any}
            size={16}
            color={cat?.color ?? Colors.textThird}
          />
          <TextInput
            value={label}
            onChangeText={setLabel}
            placeholder="라벨 (선택, 예: 호텔 체크인)"
            placeholderTextColor={Colors.textThird}
            maxLength={20}
            style={styles.labelInput}
          />
        </View>
      </View>

      {editSlot && !preview ? (
        <Pressable
          onPress={saveDetails}
          disabled={!timeOk || isSaving}
          style={[styles.saveDetailsBtn, (!timeOk || isSaving) && { opacity: 0.5 }]}
        >
          <Ionicons name="checkmark" size={16} color="white" />
          <Text style={styles.previewConfirmText}>
            {detailsChanged ? "변경 저장" : "변경 저장 (장소를 바꾸려면 아래에서 검색)"}
          </Text>
        </Pressable>
      ) : null}

      <View style={styles.searchBox}>
        <Ionicons name="search" size={16} color={Colors.textThird} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={searchHint}
          placeholderTextColor={Colors.textThird}
          style={styles.searchInput}
        />
        {isSearching || isSaving ? <ActivityIndicator size="small" color={Colors.primary} /> : null}
      </View>

      {!timeOk ? (
        <Text style={[styles.errorText, !time && { color: Colors.textSecond }]}>
          {time.length > 0
            ? "시각 형식이 올바르지 않아요 (예: 16:30)"
            : "위 아이콘을 누르거나 시각을 입력해 주세요"}
        </Text>
      ) : null}

      {preview || isLoadingPreview ? (
        <View style={styles.previewBox}>
          {isLoadingPreview || !preview ? (
            <View style={styles.previewLoading}>
              <ActivityIndicator size="small" color={Colors.primary} />
              <Text style={styles.emptyText}>장소 정보 불러오는 중…</Text>
            </View>
          ) : (
            <>
              <Text style={styles.previewName}>{preview.name}</Text>
              <Text style={styles.previewAddress} numberOfLines={2}>
                {preview.address}
              </Text>
              {preview.rating ? (
                <Text style={styles.previewRating}>
                  ★ {preview.rating}
                  {preview.userRatingsTotal ? ` (${preview.userRatingsTotal.toLocaleString()})` : ""}
                </Text>
              ) : null}
              <PlaceInsights place={preview} compact />
              <View style={styles.previewBtnRow}>
                <Pressable onPress={() => setPreview(null)} style={styles.previewCancel} disabled={isSaving}>
                  <Text style={styles.previewCancelText}>다시 고르기</Text>
                </Pressable>
                <Pressable
                  onPress={confirmAdd}
                  style={[styles.previewConfirm, isSaving && { opacity: 0.6 }]}
                  disabled={isSaving}
                >
                  {isSaving ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <>
                      <Ionicons name={editSlot ? "swap-horizontal" : "add"} size={16} color="white" />
                      <Text style={styles.previewConfirmText}>
                        {editSlot ? "이 장소로 변경" : "일정에 추가"}
                      </Text>
                    </>
                  )}
                </Pressable>
              </View>
            </>
          )}
        </View>
      ) : suggestions.length > 0 ? (
        <View style={styles.results}>
          {suggestions.slice(0, 5).map((s) => (
            <Pressable
              key={s.placeId}
              onPress={() => openPreview(s)}
              disabled={!canPick || isSaving}
              style={[styles.resultCard, (!canPick || isSaving) && { opacity: 0.5 }]}
            >
              <View style={styles.resultIcon}>
                <Ionicons name="location-outline" size={16} color={Colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.resultTitleRow}>
                  <Text style={styles.resultTitle} numberOfLines={1}>
                    {s.mainText}
                  </Text>
                  {s.badge ? (
                    <View
                      style={[
                        styles.badge,
                        s.badge === "인기" ? styles.badgePopular : styles.badgeRecommend,
                      ]}
                    >
                      <Text style={styles.badgeText}>{s.badge}</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.resultDesc} numberOfLines={1}>
                  {s.secondaryText || s.description}
                  {s.selectionCount ? `  · ${s.selectionCount}명 선택` : ""}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.textThird} />
            </Pressable>
          ))}
        </View>
      ) : query.trim().length >= 2 && !isSearching ? (
        <Text style={styles.emptyText}>일치하는 장소가 없어요.</Text>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 20,
    marginBottom: 16,
    padding: 14,
    borderRadius: 16,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 10,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: { flex: 1, fontSize: 14, fontWeight: "700", color: Colors.textPrimary },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 12,
    backgroundColor: Colors.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  saveDetailsBtn: {
    height: 38,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  slotList: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  slotChip: {
    height: 34,
    borderRadius: 12,
    paddingHorizontal: 10,
    backgroundColor: Colors.bg,
    borderWidth: 1,
    borderColor: Colors.border,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  slotChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  slotText: { fontSize: 13, color: Colors.textSecond, fontWeight: "700" },
  slotTextActive: { color: "white" },
  fieldRow: { flexDirection: "row", gap: 8 },
  timeBox: {
    width: 110,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.bg,
  },
  timeInput: { flex: 1, fontSize: 15, fontWeight: "600", color: Colors.textPrimary },
  labelBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.bg,
  },
  labelInput: { flex: 1, fontSize: 13, color: Colors.textPrimary },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.bg,
  },
  searchInput: { flex: 1, fontSize: 14, color: Colors.textPrimary },
  errorText: { fontSize: 12, color: Colors.error, fontWeight: "500" },
  results: { gap: 6 },
  resultCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    borderRadius: 12,
    backgroundColor: Colors.bg,
  },
  resultIcon: {
    width: 30,
    height: 30,
    borderRadius: 12,
    backgroundColor: Colors.tint,
    alignItems: "center",
    justifyContent: "center",
  },
  resultTitleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  resultTitle: { fontSize: 13, fontWeight: "700", color: Colors.textPrimary },
  resultDesc: { fontSize: 12, color: Colors.textSecond, marginTop: 2 },
  emptyText: { fontSize: 12, color: Colors.textThird, paddingVertical: 6 },
  badge: { paddingHorizontal: 5, paddingVertical: 1, borderRadius: 6 },
  badgeRecommend: { backgroundColor: Colors.tint },
  badgePopular: { backgroundColor: Colors.errorTint },
  badgeText: { fontSize: 11, fontWeight: "700", color: Colors.error },
  previewBox: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: Colors.bg,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 4,
  },
  previewLoading: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8 },
  previewName: { fontSize: 14, fontWeight: "700", color: Colors.textPrimary },
  previewAddress: { fontSize: 12, color: Colors.textSecond, marginTop: 2, lineHeight: 17 },
  previewRating: { fontSize: 12, color: Colors.warning, fontWeight: "600", marginTop: 4 },
  previewBtnRow: { flexDirection: "row", gap: 8, marginTop: 10 },
  previewCancel: {
    height: 38,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  previewCancelText: { fontSize: 12, fontWeight: "600", color: Colors.textSecond },
  previewConfirm: {
    flex: 1,
    height: 38,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  previewConfirmText: { fontSize: 13, fontWeight: "700", color: "white" },
});
