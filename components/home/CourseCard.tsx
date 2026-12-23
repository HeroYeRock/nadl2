import { Pressable, StyleSheet, Text, View } from "react-native";
import { Scene, sceneFor } from "@/components/ui/Scene";
import { Colors } from "@/constants/colors";

export interface Course {
  id: string;
  title: string;
  region: string;
  destination: string;
  duration: number;
  places: number;
  theme: string;
}

const THEME_LABEL: Record<string, string> = {
  food: "맛집",
  sightseeing: "관광",
  activity: "액티비티",
  nature: "자연",
};

export function CourseCard({ course, onPress }: { course: Course; onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
    >
      <View style={{ aspectRatio: 2 }}>
        <Scene kind={sceneFor(course.destination, course.region)} height="100%" />
      </View>
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {course.title}
        </Text>
        <Text style={styles.meta}>
          {THEME_LABEL[course.theme] ?? "여행"}, {course.places}곳
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    flexBasis: 150,
    maxWidth: "49%",
    backgroundColor: Colors.card,
    borderRadius: 20,
    overflow: "hidden",
  },
  body: { paddingHorizontal: 14, paddingTop: 10, paddingBottom: 14 },
  title: { fontSize: 15, lineHeight: 21, fontWeight: "700", color: Colors.textPrimary },
  meta: { fontSize: 13, color: Colors.textSecond, marginTop: 3 },
});
