import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { CourseCard, type Course } from "@/components/home/CourseCard";
import { TripCard } from "@/components/home/TripCard";
import { sceneFor } from "@/components/ui/Scene";
import { TripHero } from "@/components/ui/TripHero";
import { useTabBarSpace } from "@/components/ui/FloatingTabBar";
import { Colors, Display, Page } from "@/constants/colors";
import { REGIONS } from "@/constants/regions";
import { generateCourseTrip, type CourseProgress } from "@/services/aiCourse";
import { daysInclusive, formatShortKo, ymdFromToday } from "@/services/dates";
import { tripStatus } from "@/services/tripHelpers";
import { useTripStore } from "@/stores/tripStore";
import type { Trip } from "@/types/trip";

// 지역별 3개씩. 도시·기간·테마를 다양하게 두고, 각 도시는 itineraryTemplates 의
// 검증된 권역(day-area)을 따라 일자별로 다른 동선이 채워진다.
const COURSES: Course[] = [
  // 일본
  { id: "tokyo-classic", title: "도쿄 첫 여행 4박5일 핵심", region: "jp", destination: "도쿄", duration: 5, places: 16, theme: "sightseeing" },
  { id: "osaka-food", title: "오사카 먹방 2박3일", region: "jp", destination: "오사카", duration: 3, places: 11, theme: "food" },
  { id: "kyoto-zen", title: "교토 감성 사찰 2박3일", region: "jp", destination: "교토", duration: 3, places: 10, theme: "sightseeing" },
  // 한국
  { id: "seoul-core", title: "서울 핵심 2박3일", region: "kr", destination: "서울", duration: 3, places: 11, theme: "sightseeing" },
  { id: "busan-sea", title: "부산 바다 1박2일", region: "kr", destination: "부산", duration: 2, places: 7, theme: "activity" },
  { id: "jeju-drive", title: "제주 렌터카 3박4일", region: "kr", destination: "제주", duration: 4, places: 13, theme: "nature" },
  // 대만
  { id: "taipei-foodie", title: "타이베이 미식·야시장 3박4일", region: "tw", destination: "타이베이", duration: 4, places: 13, theme: "food" },
  { id: "taichung-chill", title: "타이중 감성 2박3일", region: "tw", destination: "타이중", duration: 3, places: 10, theme: "sightseeing" },
  { id: "kaohsiung-port", title: "가오슝 항구 1박2일", region: "tw", destination: "가오슝", duration: 2, places: 7, theme: "activity" },
  // 미국
  { id: "nyc-core", title: "뉴욕 4박5일 핵심", region: "us", destination: "뉴욕", duration: 5, places: 16, theme: "sightseeing" },
  { id: "la-vibes", title: "LA 자유 3박4일", region: "us", destination: "LA", duration: 4, places: 13, theme: "activity" },
  { id: "sf-classic", title: "샌프란시스코 2박3일", region: "us", destination: "샌프란시스코", duration: 3, places: 10, theme: "sightseeing" },
  // 중국
  { id: "shanghai-modern", title: "상하이 3박4일", region: "cn", destination: "상하이", duration: 4, places: 13, theme: "sightseeing" },
  { id: "beijing-history", title: "베이징 역사탐방 3박4일", region: "cn", destination: "베이징", duration: 4, places: 13, theme: "sightseeing" },
  { id: "chengdu-panda", title: "청두 판다·미식 3박4일", region: "cn", destination: "청두", duration: 4, places: 13, theme: "food" },
];

export default function HomeScreen() {
  const tabSpace = useTabBarSpace();
  const trips = useTripStore((state) => state.trips);
  const [region, setRegion] = useState("all");
  const [progress, setProgress] = useState<(CourseProgress & { course: Course }) | null>(null);
  const filteredCourses = COURSES.filter((course) => region === "all" || course.region === region);

  async function handleCourseSelect(course: Course) {
    if (progress) return;
    setProgress({ course, total: course.duration * 6, filled: 0 });

    const startDate = new Date().toISOString().split("T")[0];
    const tripId = await generateCourseTrip(
      course,
      startDate,
      { arrivalTime: "14:00", departureTime: "18:00" },
      (p) => {
        setProgress((prev) => (prev ? { ...prev, ...p } : prev));
      },
    );

    setProgress(null);

    if (tripId) {
      router.push({ pathname: "/trip/[id]/timeline", params: { id: tripId } });
    }
  }

  const today = ymdFromToday();
  const endOf = (t: Trip) => t.days[t.days.length - 1]?.date ?? "";
  // 진행 중이거나 가장 먼저 떠날 여행
  const next = [...trips]
    .filter((t) => endOf(t) >= today)
    .sort((a, b) => (a.days[0]?.date ?? "").localeCompare(b.days[0]?.date ?? ""))[0];
  const others = trips.filter((t) => t !== next).slice(0, 6);
  const startDate = next?.days[0]?.date;
  const started = !!startDate && startDate <= today;
  const heroDay = next ? (started ? next.days.find((d) => d.date === today) : next.days[0]) : undefined;
  const firstSlot = heroDay?.slots.find((s) => s.place);

  return (
    <View style={styles.screen}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: tabSpace }}>
        {next ? (
          <TripHero
            scene={sceneFor(next.destination, next.region, next.transport)}
            height={268}
            large
            kicker={started ? "여행 중이에요" : `${daysInclusive(today, startDate!) - 1}일 뒤 출발`}
            title={next.title}
            sub={`${formatShortKo(startDate!)}${next.duration > 1 ? ` ~ ${formatShortKo(endOf(next))}` : ""}`}
          >
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.push({ pathname: firstSlot ? "/trip/[id]/timeline" : "/trip/[id]", params: { id: next.id } })
              }
              style={styles.nextCard}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.nextTime}>
                  {firstSlot ? `${started ? "오늘" : "첫"} 일정 ${firstSlot.time}` : tripStatus(next).label}
                </Text>
                <Text style={styles.nextPlace} numberOfLines={1}>
                  {firstSlot?.place?.name ?? "갈 곳을 골라 보세요"}
                </Text>
              </View>
              <View style={styles.pill}>
                <Text style={styles.pillText}>{firstSlot ? "일정 보기" : "일정 짜기"}</Text>
              </View>
            </Pressable>
          </TripHero>
        ) : (
          <TripHero scene="sea" height={268} large title="어디로 나들이 갈까요?" sub="갈 곳만 고르면 빈 시간은 AI가 채워요">
            <Pressable accessibilityRole="button" onPress={() => router.push("/trip/new")} style={styles.nextCard}>
              <Text style={[styles.nextPlace, { flex: 1 }]}>새 여행을 시작해 보세요</Text>
              <View style={styles.pill}>
                <Text style={styles.pillText}>만들기</Text>
              </View>
            </Pressable>
          </TripHero>
        )}

        {others.length ? (
          <View style={[Page, styles.section]}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>다른 여행</Text>
              <Pressable onPress={() => router.push("/trips")} hitSlop={12}>
                <Text style={styles.more}>전체보기</Text>
              </Pressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tripList}>
              {others.map((item) => (
                <TripCard key={item.id} trip={item} onPress={() => router.push(`/trip/${item.id}`)} />
              ))}
            </ScrollView>
          </View>
        ) : null}

        <View style={[Page, styles.section]}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>AI 추천 코스</Text>
            <Text style={styles.sectionHint}>누르면 일정이 만들어져요</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.regionList}>
            {REGIONS.map((item) => {
              const isActive = region === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setRegion(item.id)}
                  style={[styles.regionChip, isActive && styles.regionChipActive]}
                >
                  <Text style={[styles.regionText, isActive && styles.regionTextActive]}>{item.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <View style={styles.courseGrid}>
            {filteredCourses.map((course) => (
              <CourseCard key={course.id} course={course} onPress={() => handleCourseSelect(course)} />
            ))}
          </View>
        </View>
      </ScrollView>

      <GenerateProgressModal progress={progress} />
    </View>
  );
}

function GenerateProgressModal({
  progress,
}: {
  progress: (CourseProgress & { course: Course }) | null;
}) {
  const pct = progress && progress.total > 0 ? Math.round((progress.filled / progress.total) * 100) : 0;
  return (
    <Modal visible={!!progress} transparent animationType="fade">
      <View style={modalStyles.backdrop}>
        <View style={modalStyles.card}>
          <ActivityIndicator color={Colors.primary} />
          <Text style={modalStyles.title}>{progress?.course.title}</Text>
          <Text style={modalStyles.subtitle}>
            {progress?.currentLabel ? `${progress.currentLabel} 추천 중…` : "일정을 만들고 있어요…"}
          </Text>
          <View style={modalStyles.barTrack}>
            <View style={[modalStyles.barFill, { width: `${pct}%` }]} />
          </View>
          <Text style={modalStyles.counter}>
            {progress?.total ?? 0}칸 중 {progress?.filled ?? 0}칸
          </Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg },
  nextCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    paddingLeft: 18,
    borderRadius: 24,
    backgroundColor: Colors.card,
  },
  nextTime: { fontSize: 13, color: Colors.textSecond },
  nextPlace: { fontSize: 16, fontWeight: "700", color: Colors.textPrimary, marginTop: 2 },
  pill: { height: 44, borderRadius: 22, paddingHorizontal: 18, backgroundColor: Colors.primary, justifyContent: "center" },
  pillText: { color: "white", fontSize: 14, fontWeight: "700" },
  section: { marginTop: 28 },
  sectionHeader: {
    paddingHorizontal: 20,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: { ...Display, fontSize: 22, color: Colors.textPrimary },
  sectionHint: { fontSize: 13, color: Colors.textThird },
  more: { fontSize: 14, fontWeight: "600", color: Colors.primary },
  tripList: { paddingHorizontal: 16, gap: 10 },
  regionList: { paddingHorizontal: 16, gap: 8, marginBottom: 14 },
  regionChip: {
    height: 38,
    borderRadius: 19,
    paddingHorizontal: 16,
    backgroundColor: Colors.card,
    alignItems: "center",
    justifyContent: "center",
  },
  regionChipActive: { backgroundColor: Colors.primary },
  regionText: { fontSize: 14, fontWeight: "500", color: Colors.textSecond },
  regionTextActive: { color: "white", fontWeight: "700" },
  courseGrid: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 16, gap: 10 },
});

const modalStyles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: Colors.card,
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    gap: 10,
    shadowColor: Colors.dark,
    shadowOpacity: 0.2,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
  },
  title: {
    fontSize: 17,
    fontWeight: "700",
    color: Colors.textPrimary,
    marginTop: 6,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 13,
    color: Colors.textSecond,
    textAlign: "center",
  },
  barTrack: {
    width: "100%",
    height: 6,
    backgroundColor: Colors.border,
    borderRadius: 3,
    overflow: "hidden",
    marginTop: 8,
  },
  barFill: {
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.primary,
  },
  counter: {
    fontSize: 12,
    color: Colors.textThird,
    fontWeight: "600",
  },
});
