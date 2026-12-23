import "react-native-gesture-handler";
import { Stack, useGlobalSearchParams, useRouter, useSegments } from "expo-router";
import { useFonts } from "expo-font";
import { useEffect, useState } from "react";
import { ActivityIndicator, AppState, StatusBar, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Colors } from "@/constants/colors";
import { getCurrentSession, onAuthChange } from "@/services/auth";
import { savePendingJoin, takePendingJoin } from "@/services/collab";
import { checkForAppUpdate } from "@/services/appUpdate";
import { useTripStore } from "@/stores/tripStore";
import type { Session } from "@supabase/supabase-js";

export default function RootLayout() {
  // 글꼴이 늦게 와도 화면은 먼저 보여준다 (도착하면 제목만 바뀜)
  useFonts({ Jua_400Regular: require("@expo-google-fonts/jua/400Regular/Jua_400Regular.ttf") });
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const segments = useSegments();
  const router = useRouter();
  const params = useGlobalSearchParams<{ trip?: string; code?: string }>();

  // 안드로이드 앱: 새 버전이 올라오면 팝업 (실행 시 + 앱으로 돌아올 때)
  useEffect(() => {
    checkForAppUpdate(true);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") checkForAppUpdate();
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    getCurrentSession().then((s) => {
      setSession(s);
      setReady(true);
    });
    return onAuthChange((s) => setSession(s));
  }, []);

  useEffect(() => {
    if (!ready) return;
    const first = segments[0];
    const inAuthGroup = first === "login";
    const inCallback = first === "auth-callback" || first === "google-callback";
    const inShare = first === "share" || first === "embed";
    const inJoin = first === "join";

    // 콜백 라우트는 세션 유무와 무관하게 통과 (OAuth 토큰 처리해야 함)
    if (inCallback) return;
    // 공유 보기 페이지는 로그인 없이 누구나 볼 수 있어야 함
    if (inShare) return;

    if (!session && inJoin) {
      // 초대 링크는 로그인 후 다시 열 수 있게 기억해 둔다 (구글 로그인은 페이지를 새로 로드함)
      const trip = typeof params.trip === "string" ? params.trip : "";
      const code = typeof params.code === "string" ? params.code : "";
      if (trip && code) {
        savePendingJoin(trip, code).then(() => router.replace("/login"));
        return;
      }
    }

    if (!session && !inAuthGroup) {
      router.replace("/login");
    } else if (session && inAuthGroup) {
      router.replace("/(tabs)");
    }
  }, [ready, session, segments]);

  useEffect(() => {
    if (!session) {
      useTripStore.getState().clearLocal();
      return;
    }
    useTripStore.getState().syncFromCloud();
    // 로그인 전에 열었던 초대 링크가 있으면 이어서 연다
    takePendingJoin().then((pending) => {
      if (pending) router.replace({ pathname: "/join", params: pending });
    });
    // 함께 편집 일정의 변경을 실시간으로 받는다
    return useTripStore.getState().startRealtime();
  }, [session?.user.id]);

  if (!ready) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: Colors.bg }}>
        <ActivityIndicator color={Colors.primary} />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar barStyle="dark-content" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="login" />
        <Stack.Screen name="auth-callback" />
        <Stack.Screen name="google-callback" />
        <Stack.Screen name="share" />
        <Stack.Screen name="embed" />
        <Stack.Screen name="join" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="trip/new" options={{ presentation: "card" }} />
        <Stack.Screen name="trip/[id]/index" />
        <Stack.Screen name="trip/[id]/timeline" />
        <Stack.Screen name="dev/test" />
      </Stack>
    </GestureHandlerRootView>
  );
}
