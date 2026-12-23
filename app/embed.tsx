import { useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { View } from "react-native";
import { EmbedMap, type EmbedMapProps } from "@/components/trip/EmbedMap";

/**
 * 안드로이드 앱의 WebView 가 여는 지도 전용 화면 (로그인 불필요).
 * 지도 키는 웹에만 있고 도메인 제한이 걸릴 수 있어, 앱은 이 주소를 불러와 지도를 보여준다.
 */
export default function EmbedScreen() {
  const { d } = useLocalSearchParams<{ d?: string }>();
  const props = useMemo<EmbedMapProps>(() => {
    try {
      const v = JSON.parse(d ?? "");
      return { ...v, places: Array.isArray(v.places) ? v.places : [], mode: v.mode === "directions" ? "directions" : "browse" };
    } catch {
      return { mode: "browse", places: [] };
    }
  }, [d]);

  return (
    <View style={{ flex: 1 }}>
      <EmbedMap {...props} />
    </View>
  );
}
