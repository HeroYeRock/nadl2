import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Colors } from "@/constants/colors";
import { finishGoogle } from "@/services/googleAuth";

/** 구글이 로그인 결과를 돌려주는 웹 주소. 앱에서 시작한 로그인이면 앱으로 넘긴다. */
export default function GoogleCallback() {
  const [error, setError] = useState<string | null>(null);
  const [appUrl, setAppUrl] = useState<string | null>(null);

  useEffect(() => {
    if (Platform.OS !== "web") {
      router.replace("/login");
      return;
    }
    const fragment = window.location.hash.slice(1);
    if (new URLSearchParams(fragment).get("state")?.startsWith("app.")) {
      const url = `nadl2://auth-callback#${fragment}`;
      setAppUrl(url);
      window.location.replace(url);
      return;
    }
    finishGoogle(fragment).then((r) => (r.error ? setError(r.error) : router.replace("/(tabs)")));
  }, []);

  return (
    <View style={styles.screen}>
      {error ? null : <ActivityIndicator color={Colors.primary} size="large" />}
      <Text style={styles.text}>{error ?? (appUrl ? "Nadl2 앱으로 돌아가는 중이에요" : "로그인하고 있어요")}</Text>
      {error || appUrl ? (
        <Pressable
          accessibilityRole="button"
          style={styles.btn}
          onPress={() => (appUrl ? window.location.assign(appUrl) : router.replace("/login"))}
        >
          <Text style={styles.btnText}>{appUrl ? "앱으로 돌아가기" : "다시 로그인하기"}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg, alignItems: "center", justifyContent: "center", gap: 16, padding: 24 },
  text: { fontSize: 15, color: Colors.textSecond, textAlign: "center" },
  btn: { height: 48, borderRadius: 24, paddingHorizontal: 24, backgroundColor: Colors.primary, justifyContent: "center" },
  btnText: { color: "white", fontSize: 15, fontWeight: "700" },
});
