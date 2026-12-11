import { Alert, Linking, Platform } from "react-native";

/**
 * 안드로이드 앱 새 버전 알림.
 * APK 는 GitHub Actions 가 빌드해 GitHub Release(android-<번호>)로 올린다.
 * 빌드할 때 그 번호를 EXPO_PUBLIC_APP_BUILD 로 앱에 넣어두고,
 * 실행 시 최신 Release 번호가 더 크면 팝업으로 알려 새 APK 를 받게 한다.
 */
const REPO = "HeroYeRock/nadl2";
export const APK_URL = `https://github.com/${REPO}/releases/latest/download/nadl2.apk`;
const CURRENT_BUILD = Number(process.env.EXPO_PUBLIC_APP_BUILD ?? "0");
const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

let lastCheck = 0;
let prompting = false;
let dismissedBuild = 0;

export function currentAppBuild(): number {
  return CURRENT_BUILD;
}

async function fetchLatest(): Promise<{ build: number; notes: string } | null> {
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      headers: { Accept: "application/vnd.github+json" },
    });
    if (!res.ok) return null;
    const json = await res.json();
    const m = /^android-(\d+)$/.exec(json?.tag_name ?? "");
    if (!m) return null;
    return { build: Number(m[1]), notes: String(json?.body ?? "") };
  } catch {
    return null;
  }
}

/** 새 버전이 있으면 팝업. force 가 아니면 6시간에 한 번만 확인한다. */
export async function checkForAppUpdate(force = false): Promise<void> {
  if (Platform.OS !== "android" || !CURRENT_BUILD || prompting) return;
  const now = Date.now();
  if (!force && now - lastCheck < CHECK_INTERVAL_MS) return;
  lastCheck = now;

  const latest = await fetchLatest();
  if (!latest || latest.build <= CURRENT_BUILD) return;
  if (!force && latest.build === dismissedBuild) return;

  // 릴리스 노트의 '변경 내용' 줄만 짧게 보여준다
  const changes = latest.notes
    .split("\n")
    .filter((l) => l.trim().startsWith("-"))
    .slice(0, 5)
    .join("\n");

  prompting = true;
  Alert.alert(
    "새 버전이 나왔어요",
    `${changes ? `${changes}\n\n` : ""}지금 받아서 설치할까요?\n(받은 파일을 열어 설치하면 일정은 그대로 유지돼요)`,
    [
      {
        text: "나중에",
        style: "cancel",
        onPress: () => {
          dismissedBuild = latest.build;
          prompting = false;
        },
      },
      {
        text: "업데이트",
        onPress: () => {
          prompting = false;
          Linking.openURL(APK_URL).catch(() => {});
        },
      },
    ],
    { cancelable: false },
  );
}
