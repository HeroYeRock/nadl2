import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import type { Tabs } from "expo-router";
import { useEffect, useState, type ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { Colors } from "@/constants/colors";

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>["tabBar"]>>[0];
type IconName = keyof typeof Ionicons.glyphMap;

const BAR_HEIGHT = 64;
const PADDING = 4;

const ITEMS: Record<string, { label: string; icon: IconName; activeIcon: IconName }> = {
  index: { label: "홈", icon: "home-outline", activeIcon: "home" },
  explore: { label: "탐색", icon: "compass-outline", activeIcon: "compass" },
  "new-trip": { label: "새 여행", icon: "add-circle", activeIcon: "add-circle" },
  trips: { label: "내 여행", icon: "albums-outline", activeIcon: "albums" },
  profile: { label: "설정", icon: "person-outline", activeIcon: "person" },
};

function useBarBottom(): number {
  return Math.max(useSafeAreaInsets().bottom, 8) + 8;
}

/** 탭 화면 스크롤 끝이 떠 있는 메뉴에 가리지 않게 두는 아래 여백 */
export function useTabBarSpace(): number {
  return useBarBottom() + BAR_HEIGHT + 24;
}

/** 화면 위에 떠 있는 하단 메뉴. 선택한 칸은 회색 알약이 미끄러져 와서 감싼다. */
export function FloatingTabBar({ state, navigation }: TabBarProps) {
  const bottom = useBarBottom();
  const [width, setWidth] = useState(0);
  const x = useSharedValue(-1);
  const itemWidth = width ? (width - PADDING * 2) / state.routes.length : 0;

  useEffect(() => {
    if (!itemWidth) return;
    const target = state.index * itemWidth;
    // 처음 나타날 때는 바로 제자리에
    x.value = x.value < 0 ? target : withTiming(target, { duration: 220 });
  }, [state.index, itemWidth, x]);

  const pillStyle = useAnimatedStyle(() => ({ transform: [{ translateX: Math.max(0, x.value) }] }));

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <View style={[styles.fade, { height: bottom + BAR_HEIGHT + 20 }]} pointerEvents="none">
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="tabfade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={Colors.bg} stopOpacity="0" />
              <Stop offset="0.75" stopColor={Colors.bg} stopOpacity="0.92" />
              <Stop offset="1" stopColor={Colors.bg} stopOpacity="1" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#tabfade)" />
        </Svg>
      </View>

      <View
        style={[styles.bar, { marginBottom: bottom }]}
        accessibilityRole="tablist"
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      >
        {itemWidth ? <Animated.View style={[styles.pill, { width: itemWidth }, pillStyle]} /> : null}
        {state.routes.map((route, i) => {
          const item = ITEMS[route.name];
          if (!item) return null;
          const isNew = route.name === "new-trip";
          const on = state.index === i;
          return (
            <Pressable
              key={route.key}
              accessibilityRole={isNew ? "button" : "tab"}
              accessibilityLabel={isNew ? "새 여행 만들기" : item.label}
              accessibilityState={isNew ? undefined : { selected: on }}
              style={styles.item}
              onPress={() => {
                if (isNew) {
                  router.push("/trip/new");
                  return;
                }
                const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
                if (!on && !event.defaultPrevented) navigation.navigate(route.name);
              }}
            >
              <Ionicons
                name={on ? item.activeIcon : item.icon}
                size={23}
                color={isNew ? Colors.primary : on ? INK : MUTED}
              />
              <Text style={[styles.label, on && styles.labelOn, isNew && styles.labelNew]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const INK = "#15191C";
const MUTED = "#4B5358";

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 0, right: 0, bottom: 0, alignItems: "center", paddingHorizontal: 16 },
  fade: { position: "absolute", left: 0, right: 0, bottom: 0 },
  bar: {
    flexDirection: "row",
    width: "100%",
    maxWidth: 400,
    height: BAR_HEIGHT,
    padding: PADDING,
    borderRadius: BAR_HEIGHT / 2,
    backgroundColor: "#FCFDFD",
    boxShadow: "0px 3px 14px rgba(18, 40, 54, 0.16), 0px 0px 1px rgba(18, 40, 54, 0.22)",
  },
  pill: {
    position: "absolute",
    left: PADDING,
    top: PADDING,
    bottom: PADDING,
    borderRadius: BAR_HEIGHT / 2,
    backgroundColor: "#DEE1E3",
  },
  item: { flex: 1, alignItems: "center", justifyContent: "center" },
  // lineHeight 가 작으면 웹에서 한글 받침이 잘린다
  label: { fontSize: 12, lineHeight: 17, fontWeight: "500", color: MUTED, marginTop: 1 },
  labelOn: { fontWeight: "700", color: INK },
  labelNew: { color: Colors.primary, fontWeight: "600" },
});
