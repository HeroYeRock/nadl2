import { Tabs } from "expo-router";
import { FloatingTabBar } from "@/components/ui/FloatingTabBar";

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <FloatingTabBar {...props} />}>
      <Tabs.Screen name="index" options={{ title: "홈" }} />
      <Tabs.Screen name="explore" options={{ title: "탐색" }} />
      <Tabs.Screen name="new-trip" options={{ title: "새 여행" }} />
      <Tabs.Screen name="trips" options={{ title: "내 여행" }} />
      <Tabs.Screen name="profile" options={{ title: "설정" }} />
    </Tabs>
  );
}
