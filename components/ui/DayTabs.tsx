import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { Colors, Display } from "@/constants/colors";
import { formatShortKo } from "@/services/dates";
import { describeWeather } from "@/services/weather";
import type { DayPlan } from "@/types/trip";

/** 일차 선택. 날이 많으면 좁아지는 대신 옆으로 넘긴다. */
export function DayTabs({
  days,
  active,
  onChange,
}: {
  days: DayPlan[];
  active: number;
  onChange: (day: number) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0 }}
      contentContainerStyle={styles.row}
    >
      {days.map((day) => {
        const on = day.day === active;
        return (
          <Pressable
            key={day.day}
            onPress={() => onChange(day.day)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[styles.tab, on && styles.tabOn]}
          >
            <Text style={[styles.label, on && styles.on]}>{day.day}일차</Text>
            {day.date ? (
              <Text style={[styles.date, on && styles.on]}>
                {formatShortKo(day.date)}
                {day.weather ? ` ${describeWeather(day.weather.code).emoji}` : ""}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexGrow: 1, gap: 8, paddingHorizontal: 16 },
  tab: {
    flexGrow: 1,
    minWidth: 98,
    minHeight: 54,
    borderRadius: 18,
    backgroundColor: Colors.card,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 7,
  },
  tabOn: { backgroundColor: Colors.primary },
  label: { ...Display, fontSize: 17, color: Colors.textPrimary },
  date: { fontSize: 12, color: Colors.textSecond, marginTop: 1 },
  on: { color: "white" },
});
