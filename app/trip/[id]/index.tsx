import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Linking, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { captureRef } from "react-native-view-shot";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TripMap } from "@/components/map/TripMap";
import { CalendarPicker } from "@/components/ui/CalendarPicker";
import { AIRecommendSheet } from "@/components/trip/AIRecommendSheet";
import { CollabSheet } from "@/components/trip/CollabSheet";
import { FlightTimeSheet } from "@/components/trip/FlightTimeSheet";
import { AddPlaceInline } from "@/components/trip/AddPlaceInline";
import { TimelineItem } from "@/components/trip/TimelineItem";
import { DayTabs } from "@/components/ui/DayTabs";
import { sceneFor } from "@/components/ui/Scene";
import { RoundButton, TripHero } from "@/components/ui/TripHero";
import { goBack } from "@/services/nav";
import { Colors, Display, Page } from "@/constants/colors";
import { REGION_MAP } from "@/constants/regions";
import { useAIRecommend } from "@/hooks/useAIRecommend";
import { useTrip } from "@/hooks/useTrip";
import { useTripWeather } from "@/hooks/useTripWeather";
import { daysInclusive, durationLabelKo, formatShortKo } from "@/services/dates";
import { naverPlaceUrl, usesNaverMap } from "@/services/maps";
import { buildScheduleText, createShareUrl } from "@/services/share";
import { droppedDaysWithPlaces, isSlotInFlightWindow, resizeTripDays, tripStatus } from "@/services/tripHelpers";
import { describeWeather, isForecastAvailable, weatherDetailLine, weatherSourceLabel } from "@/services/weather";
import type { Place, SlotId, SlotItem } from "@/types/trip";
import { useTripStore } from "@/stores/tripStore";

const PIN_COLORS = ["#C93A2B", "#1277B8", "#1F7D50", "#B45F06", "#5553B5", "#B8326F"];

function mapsUrl(places: Place[], region?: string) {
  if (!places.length) {
    return usesNaverMap(region) ? "https://map.naver.com" : "https://www.google.com/maps";
  }
  if (usesNaverMap(region)) {
    // 네이버 웹은 좌표 기반 다구간 길찾기 URL 이 불안정하므로, 첫 장소를 네이버 지도로 연다.
    // (구간별 길찾기는 각 장소 카드의 '길찾기' 버튼 사용)
    return naverPlaceUrl(places[0]);
  }
  const origin = `${places[0].lat},${places[0].lng}`;
  const destination = `${places[places.length - 1].lat},${places[places.length - 1].lng}`;
  const waypoints = places.slice(1, -1).map((place) => `${place.lat},${place.lng}`).join("|");
  const params = new URLSearchParams({
    api: "1",
    origin,
    destination,
    travelmode: "walking",
  });
  if (waypoints) params.set("waypoints", waypoints);
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export default function TripDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const timelineRef = useRef<View>(null);
  const [activeDay, setActiveDay] = useState(1);
  const [addOpen, setAddOpen] = useState(false);
  const [addSlot, setAddSlot] = useState<SlotId | undefined>(undefined);
  const [editSlot, setEditSlot] = useState<SlotItem | undefined>(undefined);
  // 패널을 띄울 위치: null 이면 상단, 아니면 그 칸 바로 아래
  const [panelAnchor, setPanelAnchor] = useState<string | null>(null);
  const restoreDefaultSlots = useTripStore((s) => s.restoreDefaultSlots);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [collabOpen, setCollabOpen] = useState(false);
  const [flightOpen, setFlightOpen] = useState(false);
  const [pendingStart, setPendingStart] = useState<string>();
  const [pendingEnd, setPendingEnd] = useState<string>();
  const { trip, removePlace, deleteSlot, setSlotTime, updateTrip } = useTrip(id);
  const ai = useAIRecommend(trip);
  const { refresh: refreshWeather } = useTripWeather(trip);
  const [weatherUpdating, setWeatherUpdating] = useState(false);

  async function updateWeather() {
    if (weatherUpdating) return;
    setWeatherUpdating(true);
    try {
      await refreshWeather();
    } finally {
      setWeatherUpdating(false);
    }
  }

  // 기간을 줄이면 활성 day 가 사라질 수 있으니, 없으면 첫 날로 폴백.
  const dayPlan = trip?.days.find((day) => day.day === activeDay) ?? trip?.days[0];
  const places = useMemo(() => dayPlan?.slots.map((slot) => slot.place).filter(Boolean) as Place[] ?? [], [dayPlan]);
  const [listOpen, setListOpen] = useState(false);
  const region = trip ? REGION_MAP[trip.region] : undefined;
  const sortedDays = useMemo(() => (trip ? [...trip.days].sort((a, b) => a.day - b.day) : []), [trip]);
  const startDate = sortedDays[0]?.date;
  const endDate = sortedDays[sortedDays.length - 1]?.date;

  // 기간이 줄어 활성 day 가 범위를 벗어나면 1일차로 되돌린다.
  useEffect(() => {
    if (trip && activeDay > trip.duration) setActiveDay(1);
  }, [trip, activeDay]);

  if (!trip || !dayPlan) {
    return (
      <View style={[styles.notFound, { paddingTop: insets.top + 24 }]}>
        <Text style={styles.notFoundTitle}>여행을 찾을 수 없어요</Text>
        <Pressable onPress={() => router.replace("/")} style={styles.primaryButton}>
          <Text style={styles.primaryText}>홈으로 가기</Text>
        </Pressable>
      </View>
    );
  }

  const status = tripStatus(trip);

  async function saveImage() {
    if (Platform.OS === "web") {
      try {
        const uri = await captureRef(timelineRef, { format: "png", quality: 1 });
        const link = document.createElement("a");
        link.href = uri;
        link.download = `${trip?.title ?? "nadl2"}-${activeDay}일차.png`;
        link.click();
      } catch {
        Alert.alert("저장 실패", "이미지를 저장하지 못했어요.");
      }
      return;
    }
    try {
      // 네이티브에서만 expo-media-library 동적 로드 (웹에는 네이티브 모듈이 없음)
      const MediaLibrary = await import("expo-media-library");
      const permission = await MediaLibrary.requestPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("권한이 필요해요", "일정 이미지를 저장하려면 사진 접근 권한이 필요합니다.");
        return;
      }
      const uri = await captureRef(timelineRef, { format: "png", quality: 1 });
      await MediaLibrary.saveToLibraryAsync(uri);
      Alert.alert("저장 완료", "일정 이미지가 사진 앱에 저장됐어요.");
    } catch {
      Alert.alert("저장 실패", "이미지를 저장하지 못했어요.");
    }
  }

  async function shareTrip() {
    if (!trip) return;
    const origin =
      Platform.OS === "web" && typeof window !== "undefined"
        ? window.location.origin
        : "https://nadl2.vercel.app";
    const url = await createShareUrl(origin, trip);
    // 일정표 텍스트는 링크와 분리해 둔다. 링크는 항상 메시지 맨 끝 단독 줄에
    // 두거나 url 필드로 따로 보내, 본문이 붙어도 링크가 깨지지 않게 한다.
    const schedule = buildScheduleText(trip);
    const message = `${schedule}\n\n🔗 ${url}`;

    if (Platform.OS === "web" && typeof navigator !== "undefined") {
      if (navigator.share) {
        try {
          // 일정표는 text 로, 링크는 url 필드로 따로 전달 → 링크가 깨지지 않게 함
          await navigator.share({ title: trip.title, text: schedule, url });
          return;
        } catch (e) {
          // 사용자가 공유를 취소한 경우 → 조용히 무시
          if ((e as DOMException)?.name === "AbortError") return;
          // 링크 생성 대기 중 사용자 제스처가 만료된 경우 등 → 클립보드 복사로 폴백
        }
      }
      try {
        await navigator.clipboard.writeText(message);
        Alert.alert("일정 복사됨", "일정표와 공유 링크를 클립보드에 복사했어요. 붙여넣어 공유하세요.");
      } catch {}
      return;
    }

    await Share.share({ message, url });
  }

  // 페이지 이동 없이 인라인 패널로 추가. 기본 슬롯이면 시간대 선택 모드로 미리 선택,
  // 커스텀(custom-*) 슬롯이면 일반 추가로 연다.
  function openAddPanel(slot?: string) {
    const isDefault = !!slot && !slot.startsWith("custom");
    setAddSlot(isDefault ? (slot as SlotId) : undefined);
    setEditSlot(undefined);
    setPanelAnchor(slot ?? null);
    setAddOpen(true);
  }

  // 이미 장소가 든 칸 변경
  function openEditPanel(slot: SlotItem) {
    setEditSlot(slot);
    setAddSlot(undefined);
    setPanelAnchor(slot.slot);
    setAddOpen(true);
  }

  function openDatePicker() {
    setPendingStart(startDate);
    setPendingEnd(endDate);
    setDatePickerOpen(true);
  }

  async function applyDateRange(start: string, duration: number) {
    if (!trip) return;
    await updateTrip(trip.id, {
      duration,
      days: resizeTripDays(trip.days, start, duration),
    });
    setDatePickerOpen(false);
  }

  // 달력에서 기간(시작~종료)을 다 고르면 호출. 날짜가 줄어 장소가 사라질 땐 확인.
  function handleRangeChange(start: string, end?: string) {
    setPendingStart(start);
    setPendingEnd(end);
    if (!trip || !end) return;
    const duration = daysInclusive(start, end);
    const dropped = droppedDaysWithPlaces(trip.days, duration);
    if (dropped.length > 0) {
      Alert.alert(
        "일정이 짧아져요",
        `${dropped.length}개 날의 장소가 함께 삭제됩니다. 계속할까요?`,
        [
          { text: "취소", style: "cancel" },
          { text: "변경", style: "destructive", onPress: () => applyDateRange(start, duration) },
        ],
      );
      return;
    }
    applyDateRange(start, duration);
  }


  return (
    <View style={styles.screen}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}>
        <TripHero
          scene={sceneFor(trip.destination, trip.region, trip.transport)}
          title={trip.title}
          sub={`${region?.label ?? "여행"}, ${durationLabelKo(trip.duration)}`}
          onBack={() => goBack()}
          actions={
            <>
              <RoundButton icon="people-outline" label="함께 편집" onPress={() => setCollabOpen(true)} />
              <RoundButton icon="share-outline" label="공유" onPress={shareTrip} />
            </>
          }
        >
          <View style={styles.infoCard}>
            <Pressable onPress={openDatePicker} accessibilityRole="button" style={styles.infoRow}>
              <Ionicons name="calendar-outline" size={17} color={Colors.primary} />
              <Text style={styles.infoText}>
                {startDate ? formatShortKo(startDate) : "날짜 미정"}
                {trip.duration > 1 && endDate ? ` ~ ${formatShortKo(endDate)}` : ""}
              </Text>
              <Text style={styles.infoEdit}>변경</Text>
            </Pressable>
            <Pressable onPress={() => setFlightOpen(true)} accessibilityRole="button" style={styles.infoRow}>
              <Ionicons
                name={trip.transport === "ferry" ? "boat-outline" : "airplane-outline"}
                size={17}
                color={Colors.primary}
              />
              <Text style={styles.infoText}>
                {trip.arrivalTime || trip.departureTime
                  ? `${trip.arrivalTime ?? "--"} 도착, ${trip.departureTime ?? "--"} 출발`
                  : "비행기·배 시간 넣기"}
              </Text>
              <Text style={styles.infoEdit}>변경</Text>
            </Pressable>
          </View>
        </TripHero>

        <View style={Page}>
        <View style={styles.statusRow}>
          <Text style={[styles.statusText, status.done && { color: Colors.success }]}>{status.label}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: "/trip/[id]/timeline", params: { id: trip.id } })}
            style={styles.viewTimelineBtn}
          >
            <Text style={styles.viewTimelineText}>일정 보기</Text>
          </Pressable>
        </View>

        <DayTabs days={trip.days} active={activeDay} onChange={setActiveDay} />

        {dayPlan.weather ? (
          <View style={styles.weatherBar}>
            <Text style={styles.weatherText}>
              {describeWeather(dayPlan.weather.code).label}, 최고 {dayPlan.weather.tempMax}° 최저{" "}
              {dayPlan.weather.tempMin}°
              {weatherDetailLine(dayPlan.weather, dayPlan.date)
                ? ` · ${weatherDetailLine(dayPlan.weather, dayPlan.date)}`
                : ""}
            </Text>
            {dayPlan.weather.isClimate && isForecastAvailable(dayPlan.date) ? (
              <Pressable onPress={updateWeather} disabled={weatherUpdating} hitSlop={10}>
                {weatherUpdating ? (
                  <ActivityIndicator size="small" color={Colors.primary} />
                ) : (
                  <Text style={styles.infoEdit}>예보로 바꾸기</Text>
                )}
              </Pressable>
            ) : (
              <Text style={styles.weatherTag}>{weatherSourceLabel(dayPlan.weather)}</Text>
            )}
          </View>
        ) : null}

        <View style={styles.actions}>
          <Pressable
            onPress={() => (addOpen ? setAddOpen(false) : openAddPanel())}
            style={[styles.actionButton, styles.actionMain]}
          >
            <Text style={[styles.actionText, styles.actionTextMain]}>{addOpen ? "닫기" : "장소 추가"}</Text>
          </Pressable>
          <Pressable onPress={() => ai.run()} style={styles.actionButton}>
            <Text style={styles.actionText}>빈 시간 추천</Text>
          </Pressable>
          <Pressable onPress={() => Linking.openURL(mapsUrl(places, trip.region))} style={styles.actionButton}>
            <Text style={styles.actionText}>{usesNaverMap(trip.region) ? "네이버지도" : "구글맵"}</Text>
          </Pressable>
        </View>

        {addOpen && panelAnchor === null ? (
          <AddPlaceInline
            key={editSlot ? `edit-${editSlot.slot}` : addSlot ?? "top"}
            tripId={trip.id}
            day={activeDay}
            destination={trip.destination}
            initialSlot={addSlot}
            editSlot={editSlot}
            onClose={() => setAddOpen(false)}
          />
        ) : null}

        <View ref={timelineRef} collapsable={false} style={styles.timelineWrap}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{activeDay}일차 일정</Text>
            <View style={{ flex: 1 }} />
            <Pressable onPress={() => setListOpen((v) => !v)} hitSlop={8}>
              <Text style={styles.imageButtonText}>{listOpen ? "장소 목록 닫기" : "장소 목록"}</Text>
            </Pressable>
            <Pressable onPress={saveImage} hitSlop={8}>
              <Text style={styles.imageButtonText}>이미지 저장</Text>
            </Pressable>
          </View>
          {listOpen ? (
            <View style={styles.placeList}>
              <TripMap places={places} pinColors={PIN_COLORS} />
            </View>
          ) : null}
          {dayPlan.slots.map((slot, index) => {
            const inWindow = isSlotInFlightWindow(trip, activeDay, slot);
            const reason = !inWindow
              ? activeDay === 1
                ? `${trip.transport === "ferry" ? "항구" : "공항"} 도착 / 호텔 이동`
                : `${trip.transport === "ferry" ? "항구로 이동 / 승선 수속" : "공항으로 이동 / 체크인"}`
              : undefined;
            const panelHere = addOpen && panelAnchor === slot.slot;
            return (
              <View key={slot.slot}>
              <TimelineItem
                slot={slot}
                isLast={index === dayPlan.slots.length - 1}
                pinColor={PIN_COLORS[index % PIN_COLORS.length]}
                onAdd={() => openAddPanel(slot.slot)}
                onRemove={() => removePlace(trip.id, activeDay, slot.slot)}
                onChangeTime={(time) => setSlotTime(trip.id, activeDay, slot.slot, time)}
                onDelete={() => deleteSlot(trip.id, activeDay, slot.slot)}
                onEdit={() => openEditPanel(slot)}
                blocked={!inWindow}
                blockedReason={reason}
              />
              {panelHere ? (
                <AddPlaceInline
                  key={editSlot ? `edit-${editSlot.slot}` : `add-${slot.slot}`}
                  tripId={trip.id}
                  day={activeDay}
                  destination={trip.destination}
                  initialSlot={addSlot}
                  editSlot={editSlot}
                  onClose={() => setAddOpen(false)}
                  style={styles.inlinePanel}
                />
              ) : null}
              </View>
            );
          })}
          {dayPlan.hiddenSlots?.length ? (
            <Pressable
              onPress={() => restoreDefaultSlots(trip.id, activeDay)}
              style={styles.restoreBtn}
            >
              <Ionicons name="refresh" size={14} color={Colors.textSecond} />
              <Text style={styles.restoreText}>
                지운 기본 시간대 {dayPlan.hiddenSlots.length}개 다시 보기
              </Text>
            </Pressable>
          ) : null}
        </View>
        </View>
      </ScrollView>

      <CollabSheet trip={trip} visible={collabOpen} onClose={() => setCollabOpen(false)} />

      <FlightTimeSheet
        visible={flightOpen}
        destination={trip.destination}
        arrivalTime={trip.arrivalTime}
        departureTime={trip.departureTime}
        transport={trip.transport}
        onClose={() => setFlightOpen(false)}
        onSave={async (arrivalTime, departureTime, mode) => {
          setFlightOpen(false);
          // 비행기는 기본값이라 원래 값이 없으면 저장하지 않는다 (교통편 컬럼이 없는 DB 에서도 동작)
          const transport = mode === "ferry" ? "ferry" : trip.transport ? "flight" : undefined;
          await updateTrip(trip.id, { arrivalTime, departureTime, transport });
        }}
      />

      <AIRecommendSheet
        recommendation={ai.recommendation}
        isLoading={ai.isLoading}
        error={ai.error}
        onAccept={ai.accept}
        onClose={ai.dismiss}
      />

      <Modal
        visible={datePickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setDatePickerOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setDatePickerOpen(false)}>
          <Pressable style={[styles.modalCard, { paddingBottom: insets.bottom + 20 }]}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>여행 날짜</Text>
                <Text style={styles.modalSubtitle}>
                  {pendingEnd
                    ? `${formatShortKo(pendingStart)} ~ ${formatShortKo(pendingEnd)} · ${durationLabelKo(daysInclusive(pendingStart!, pendingEnd))}`
                    : `${formatShortKo(pendingStart)} 출발 · 돌아오는 날을 선택하세요`}
                </Text>
              </View>
              <Pressable onPress={() => setDatePickerOpen(false)} style={styles.modalClose}>
                <Ionicons name="close" size={20} color={Colors.textSecond} />
              </Pressable>
            </View>
            <CalendarPicker
              mode="range"
              startDate={pendingStart}
              endDate={pendingEnd}
              onRangeChange={handleRangeChange}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  infoCard: { borderRadius: 20, backgroundColor: Colors.card, paddingHorizontal: 16, paddingVertical: 4 },
  infoRow: { minHeight: 42, flexDirection: "row", alignItems: "center", gap: 9 },
  infoText: { flex: 1, fontSize: 14, fontWeight: "600", color: Colors.textPrimary },
  infoEdit: { fontSize: 13, fontWeight: "600", color: Colors.primary },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  statusText: { fontSize: 14, fontWeight: "700", color: Colors.textSecond },
  actionMain: { backgroundColor: Colors.primary },
  actionTextMain: { color: "white" },
  placeList: { marginHorizontal: -20 },
  inlinePanel: {
    marginHorizontal: 0,
    marginLeft: 58,
    marginTop: 4,
    marginBottom: 12,
    borderColor: Colors.primary,
    borderWidth: 1.5,
  },
  restoreBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 8,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: Colors.border,
  },
  restoreText: { fontSize: 12, fontWeight: "600", color: Colors.textSecond },
  screen: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  notFound: {
    flex: 1,
    backgroundColor: Colors.bg,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  notFoundTitle: {
    fontSize: 22,
    ...Display,
    color: Colors.textPrimary,
    marginBottom: 16,
  },
  viewTimelineBtn: { height: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: Colors.tint, justifyContent: "center" },
  viewTimelineText: { color: Colors.primary, fontWeight: "700", fontSize: 14 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: Colors.bg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    ...Display,
    color: Colors.textPrimary,
  },
  modalSubtitle: {
    fontSize: 13,
    fontWeight: "500",
    color: Colors.primary,
    marginTop: 4,
  },
  modalClose: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.card,
    alignItems: "center",
    justifyContent: "center",
  },
  weatherBar: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 20, paddingTop: 12 },
  weatherText: { flex: 1, fontSize: 13, color: Colors.textSecond },
  weatherTag: { fontSize: 13, color: Colors.textThird },
  actions: { flexDirection: "row", gap: 8, paddingHorizontal: 16, paddingTop: 14, marginBottom: 20 },
  actionButton: { flex: 1, height: 44, borderRadius: 22, backgroundColor: Colors.card, alignItems: "center", justifyContent: "center" },
  actionText: { fontSize: 14, fontWeight: "600", color: Colors.primary },
  timelineWrap: { paddingHorizontal: 16, backgroundColor: Colors.bg },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 16, marginBottom: 12 },
  sectionTitle: {
    fontSize: 22,
    ...Display,
    color: Colors.textPrimary,
  },
  imageButtonText: { fontSize: 13, fontWeight: "600", color: Colors.primary },
  primaryButton: {
    height: 46,
    borderRadius: 12,
    paddingHorizontal: 18,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: {
    color: "white",
    fontSize: 15,
    fontWeight: "700",
  },
});
