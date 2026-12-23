import { Ionicons } from "@expo/vector-icons";
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Colors } from "@/constants/colors";
import type { Place } from "@/types/trip";

interface Props {
  places: Place[];
  pinColors: string[];
}

// 한 줄 높이(46) + 간격(10). 이 개수까지 보이고 나머지는 목록 안에서 스크롤.
const ROW_STEP = 56;
const LIST_PADDING = 32;

export function TripMap({ places, pinColors }: Props) {
  const { width } = useWindowDimensions();
  const visibleRows = width >= 768 ? 10 : 5; // PC 10개, 모바일 5개
  const maxHeight = visibleRows * ROW_STEP - 10 + LIST_PADDING;

  return (
    <View style={styles.mapCard}>
      {places.length ? (
        <ScrollView
          style={{ maxHeight }}
          contentContainerStyle={styles.routeList}
          nestedScrollEnabled
          showsVerticalScrollIndicator={places.length > visibleRows}
        >
          {places.map((place, index) => (
            // 같은 장소가 하루에 여러 번 들어갈 수 있어 placeId 만으로는 키가 겹친다
            // (키가 겹치면 갱신 때마다 항목이 중복으로 쌓임) → 순서를 함께 쓴다.
            <View key={`${index}-${place.placeId || place.name}`} style={styles.routeRow}>
              <View style={[styles.pin, { backgroundColor: pinColors[index % pinColors.length] }]}>
                <Text style={styles.pinText}>{index + 1}</Text>
              </View>
              <View style={styles.placeTextWrap}>
                <Text style={styles.placeName} numberOfLines={1}>
                  {place.name}
                </Text>
                <Text style={styles.placeAddress} numberOfLines={1}>
                  {place.address || place.category}
                </Text>
              </View>
            </View>
          ))}
        </ScrollView>
      ) : (
        <View style={styles.mapEmpty}>
          <Ionicons name="map-outline" size={26} color={Colors.primary} />
          <Text style={styles.mapEmptyText}>장소를 추가하면 루트가 표시됩니다</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  mapCard: {
    margin: 20,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  routeList: {
    padding: 16,
    gap: 10,
  },
  routeRow: {
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: Colors.bg,
    borderWidth: 1,
    borderColor: Colors.border,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
  },
  pin: {
    width: 28,
    height: 28,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  pinText: {
    color: "white",
    fontSize: 12,
    fontWeight: "700",
  },
  placeTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  placeName: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: "700",
  },
  placeAddress: {
    color: Colors.textSecond,
    fontSize: 12,
    marginTop: 2,
  },
  mapEmpty: {
    minHeight: 238,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  mapEmptyText: {
    color: Colors.textSecond,
    fontSize: 13,
    fontWeight: "600",
  },
});
