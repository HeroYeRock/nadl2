import BottomSheet, { BottomSheetBackdrop, BottomSheetView } from "@gorhom/bottom-sheet";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef } from "react";
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Colors, Display } from "@/constants/colors";
import { SLOT_MAP } from "@/constants/timeSlots";
import { placeMapsUrl } from "@/services/maps";
import type { AIRecommendation, Place } from "@/types/trip";

interface Props {
  recommendation: AIRecommendation | null;
  isLoading: boolean;
  error?: string | null;
  onAccept: (place: Place) => void;
  onClose: () => void;
}

/**
 * 지도 페이지 열기. 웹은 진짜 <a target="_blank"> 링크로 렌더해 팝업 차단을 피한다
 * (바텀시트 안에서는 제스처 처리 때문에 window.open 이 사용자 클릭으로 인정되지 않을 수 있음).
 */
function MapLink({ url, label, children }: { url: string; label: string; children: React.ReactNode }) {
  if (Platform.OS === "web") {
    const linkProps = { href: url, hrefAttrs: { target: "_blank", rel: "noopener noreferrer" } } as any;
    return (
      <View {...linkProps} accessibilityLabel={label} style={styles.placeInfo}>
        {children}
      </View>
    );
  }
  return (
    <Pressable onPress={() => Linking.openURL(url).catch(() => {})} style={styles.placeInfo} accessibilityLabel={label}>
      {children}
    </Pressable>
  );
}

export function AIRecommendSheet({ recommendation, isLoading, error, onAccept, onClose }: Props) {
  const sheetRef = useRef<BottomSheet>(null);
  const snapPoints = useMemo(() => ["46%", "72%"], []);

  useEffect(() => {
    if (recommendation || isLoading || error) {
      sheetRef.current?.snapToIndex(0);
    } else {
      sheetRef.current?.close();
    }
  }, [error, isLoading, recommendation]);

  const slotInfo = recommendation ? SLOT_MAP[recommendation.slot] : null;

  return (
    <BottomSheet
      ref={sheetRef}
      index={-1}
      snapPoints={snapPoints}
      enablePanDownToClose
      onClose={onClose}
      backdropComponent={(props) => (
        <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} opacity={0.35} />
      )}
    >
      <BottomSheetView style={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={styles.kicker}>AI 추천</Text>
            <Text style={styles.title}>
              {slotInfo ? `${recommendation?.day}일차 ${slotInfo.label} 후보` : "빈 시간 추천 중"}
            </Text>
          </View>
          <Pressable onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={18} color={Colors.textSecond} />
          </Pressable>
        </View>

        {isLoading ? (
          <View style={styles.center}>
            <ActivityIndicator color={Colors.primary} />
            <Text style={styles.centerText}>동선과 시간대에 맞는 후보를 찾고 있어요</Text>
          </View>
        ) : error ? (
          <View style={styles.center}>
            <Ionicons name="warning-outline" size={24} color={Colors.warning} />
            <Text style={styles.centerText}>{error}</Text>
          </View>
        ) : (
          <>
            {recommendation?.reason ? <Text style={styles.reason}>{recommendation.reason}</Text> : null}
            <Text style={styles.hint}>장소를 누르면 구글 지도에서 정보를 볼 수 있어요. 마음에 들면 '추가'를 누르세요.</Text>
            <View style={styles.list}>
              {recommendation?.candidates.map((place) => (
                <View key={place.placeId} style={styles.placeCard}>
                  <MapLink url={placeMapsUrl(place)} label={`${place.name} 구글 지도에서 보기`}>
                    <View style={styles.placeIcon}>
                      <Ionicons name="map-outline" size={20} color={Colors.primary} />
                    </View>
                    <View style={styles.placeBody}>
                      <Text style={styles.placeName} numberOfLines={1}>
                        {place.name}
                      </Text>
                      <Text style={styles.placeMeta} numberOfLines={1}>
                        {place.rating ? `★ ${place.rating} · ` : ""}
                        {place.distanceMeters ? `${place.distanceMeters}m · ` : ""}
                        {place.address}
                      </Text>
                      <Text style={styles.mapLink}>구글 지도에서 보기 ›</Text>
                    </View>
                  </MapLink>
                  <Pressable onPress={() => onAccept(place)} style={styles.addButton} accessibilityLabel={`${place.name} 일정에 추가`}>
                    <Ionicons name="add" size={16} color="white" />
                    <Text style={styles.addText}>추가</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          </>
        )}
      </BottomSheetView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  kicker: {
    fontSize: 12,
    fontWeight: "600",
    color: Colors.primary,
    marginBottom: 3,
  },
  title: {
    fontSize: 22,
    ...Display,
    color: Colors.textPrimary,
  },
  closeButton: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: Colors.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  center: {
    minHeight: 180,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  centerText: {
    fontSize: 14,
    color: Colors.textSecond,
    textAlign: "center",
    lineHeight: 20,
  },
  reason: {
    fontSize: 13,
    color: Colors.textSecond,
    lineHeight: 19,
    marginBottom: 14,
  },
  list: {
    gap: 10,
  },
  placeCard: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  placeInfo: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  hint: {
    fontSize: 12,
    color: Colors.textThird,
    marginBottom: 10,
  },
  mapLink: {
    fontSize: 12,
    fontWeight: "600",
    color: Colors.info,
    marginTop: 4,
  },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  addText: {
    color: "white",
    fontSize: 13,
    fontWeight: "700",
  },
  placeIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: Colors.tint,
    alignItems: "center",
    justifyContent: "center",
  },
  placeBody: {
    flex: 1,
  },
  placeName: {
    fontSize: 15,
    fontWeight: "600",
    color: Colors.textPrimary,
  },
  placeMeta: {
    fontSize: 12,
    color: Colors.textSecond,
    marginTop: 3,
  },
});
