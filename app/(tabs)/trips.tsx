import { router } from "expo-router";
import { Alert, FlatList, Platform, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TripCard } from "@/components/home/TripCard";
import { useTabBarSpace } from "@/components/ui/FloatingTabBar";
import { Colors, Display, Page } from "@/constants/colors";
import { useTripStore } from "@/stores/tripStore";

function confirmDelete(title: string, shared: boolean): Promise<boolean> {
  const message = shared
    ? `'${title}' 일정에서 나갈까요? 주인이 다시 승인해야 돌아올 수 있어요.`
    : `'${title}' 일정을 삭제할까요? 되돌릴 수 없어요.`;
  if (Platform.OS === "web") {
    return Promise.resolve(window.confirm(message));
  }
  return new Promise((resolve) => {
    Alert.alert(shared ? "일정 나가기" : "일정 삭제", message, [
      { text: "취소", style: "cancel", onPress: () => resolve(false) },
      { text: shared ? "나가기" : "삭제", style: "destructive", onPress: () => resolve(true) },
    ]);
  });
}

export default function TripsScreen() {
  const tabSpace = useTabBarSpace();
  const insets = useSafeAreaInsets();
  const columns = useWindowDimensions().width >= 700 ? 2 : 1;
  const trips = useTripStore((state) => state.trips);
  const deleteTrip = useTripStore((state) => state.deleteTrip);
  const userId = useTripStore((state) => state.userId);
  const isShared = (ownerId?: string) => !!ownerId && !!userId && ownerId !== userId;

  async function handleDelete(id: string, title: string, shared: boolean) {
    const ok = await confirmDelete(title, shared);
    if (ok) await deleteTrip(id);
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 24 }]}>
      <Text style={[Page, styles.title]}>내 여행</Text>
      {trips.length ? (
        <FlatList
          key={columns}
          numColumns={columns}
          columnWrapperStyle={columns > 1 ? { gap: 14 } : undefined}
          style={Page}
          data={trips}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.list, { paddingBottom: tabSpace }]}
          renderItem={({ item }) => (
            <View style={{ flex: 1, maxWidth: columns > 1 ? "49%" : "100%" }}>
            <TripCard
              trip={item}
              showActions
              shared={isShared(item.ownerId)}
              onPress={() =>
                router.push({ pathname: "/trip/[id]/timeline", params: { id: item.id } })
              }
              onEdit={() => router.push({ pathname: "/trip/[id]", params: { id: item.id } })}
              onDelete={() => handleDelete(item.id, item.title, isShared(item.ownerId))}
            />
            </View>
          )}
        />
      ) : (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>아직 만든 여행이 없어요</Text>
          <Text style={styles.emptyCopy}>아래 새 여행 버튼을 눌러 첫 일정을 시작해보세요.</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  title: {
    fontSize: 30,
    ...Display,
    color: Colors.textPrimary,
    paddingHorizontal: 20,
    marginBottom: 18,
  },
  list: {
    paddingHorizontal: 20,
    gap: 14,
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  emptyTitle: {
    fontSize: 22,
    ...Display,
    color: Colors.textPrimary,
  },
  emptyCopy: {
    fontSize: 14,
    color: Colors.textSecond,
    lineHeight: 21,
    textAlign: "center",
    marginTop: 8,
  },
});
