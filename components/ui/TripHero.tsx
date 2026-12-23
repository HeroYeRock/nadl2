import { Ionicons } from "@expo/vector-icons";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Scene, type SceneKind } from "@/components/ui/Scene";
import { Colors, Display, Page } from "@/constants/colors";

interface Props {
  scene: SceneKind;
  title: string;
  kicker?: string;
  sub?: string;
  onBack?: () => void;
  actions?: ReactNode;
  /** 휴대폰에서 그림 영역 높이 (상단 안전 영역 제외) */
  height?: number;
  large?: boolean;
  /** 넓은 화면에서 낮게 (아래 내용이 화면을 많이 쓰는 경우) */
  slim?: boolean;
  children?: ReactNode;
}

/** 풍경 그림이 깔린 화면 머리. 넓은 화면에서는 왼쪽 글, 오른쪽 그림으로 나뉜다. */
export function TripHero({ scene, title, kicker, sub, onBack, actions, height = 150, large, slim, children }: Props) {
  const insets = useSafeAreaInsets();
  const wide = useWindowDimensions().width >= 600;

  const head = (
    <View style={styles.head}>
      {onBack ? <RoundButton icon="chevron-back" label="뒤로" onPress={onBack} /> : null}
      <View style={styles.copy}>
        {kicker ? <Text style={styles.sub}>{kicker}</Text> : null}
        <Text style={[styles.title, large && styles.titleLarge]} numberOfLines={2}>
          {title}
        </Text>
        {sub ? <Text style={styles.sub}>{sub}</Text> : null}
      </View>
      {actions ? <View style={styles.actions}>{actions}</View> : null}
    </View>
  );

  if (wide) {
    return (
      <View style={[Page, { paddingHorizontal: 16, paddingTop: insets.top + 20 }]}>
      <View style={[styles.wide, slim && { minHeight: 104 }]}>
        <View style={styles.wideCopy}>
          {head}
          {children}
        </View>
        <View style={styles.wideArt}>
          <Scene kind={scene} height="100%" />
        </View>
      </View>
      </View>
    );
  }

  return (
    <View>
      <View style={{ height: height + insets.top }}>
        <View style={StyleSheet.absoluteFill}>
          <Scene kind={scene} height={height + insets.top} />
        </View>
        <View style={{ paddingTop: insets.top + (large ? 24 : 12), paddingHorizontal: 16 }}>{head}</View>
      </View>
      {children ? <View style={styles.overlap}>{children}</View> : null}
    </View>
  );
}

export function RoundButton({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.round}>
      <Ionicons name={icon} size={20} color={Colors.textPrimary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  copy: { flex: 1, minHeight: 42, justifyContent: "center" },
  title: { ...Display, fontSize: 24, lineHeight: 29, color: Colors.textPrimary },
  titleLarge: { fontSize: 34, lineHeight: 40 },
  sub: { fontSize: 13, lineHeight: 19, fontWeight: "500", color: "#254F68" },
  actions: { flexDirection: "row", gap: 8 },
  round: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(255,255,255,0.88)",
    alignItems: "center",
    justifyContent: "center",
  },
  overlap: { marginTop: -24, paddingHorizontal: 16 },
  wide: {
    flexDirection: "row",
    minHeight: 220,
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: Colors.tint,
  },
  wideCopy: { flex: 1.1, padding: 20, justifyContent: "space-between", gap: 20 },
  wideArt: { flex: 1 },
});
