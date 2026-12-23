import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";
import { supabase } from "@/services/supabase";

/**
 * 구글 로그인을 Supabase 주소 대신 우리 사이트로 직접 받는다.
 * (구글 계정 선택 화면에 xxx.supabase.co 가 아니라 nadl2.vercel.app 이 보이게)
 *
 * 웹: 구글 → https://nadl2.vercel.app/google-callback#id_token → Supabase 에 id_token 으로 로그인
 * 앱: 구글 → 같은 웹 주소 → nadl2://auth-callback#id_token → 앱이 로그인
 *
 * nonce 원본은 시작한 기기에만 있고 구글에는 해시만 보낸다.
 * 그래서 id_token 이 중간에 새도 다른 기기에서는 쓸 수 없다.
 */
const WEB_ORIGIN = "https://nadl2.vercel.app";
const APP_CALLBACK = "nadl2://auth-callback";
const PENDING_KEY = "nadl2.google.pending";
const FALLBACK_KEY = "nadl2.google.fallback";

/** 구글 OAuth 클라이언트 ID (공개 값). */
const CLIENT_ID = 
  process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ||
  "1097435333098-4gulhg5eqebde5d9u27bsi8rcc9i5b3k.apps.googleusercontent.com";

type Result = { error: string | null };

/** 구글에 등록된 주소에서만 쓸 수 있다 (Vercel 미리보기 주소 등은 기존 방식) */
export async function canUseDirectGoogle(): Promise<boolean> {
  // 직전에 Supabase 가 거절했으면 이번 한 번은 기존 방식으로 (로그인이 막히지 않게)
  if (await AsyncStorage.getItem(FALLBACK_KEY)) {
    await AsyncStorage.removeItem(FALLBACK_KEY);
    return false;
  }
  if (Platform.OS !== "web") return true;
  return window.location.origin === WEB_ORIGIN || window.location.hostname === "localhost";
}

function randomHex(): string {
  return Array.from(Crypto.getRandomBytes(32), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function begin(): Promise<string> {
  const nonce = randomHex();
  const state = `${Platform.OS === "web" ? "web" : "app"}.${randomHex()}`;
  await AsyncStorage.setItem(PENDING_KEY, JSON.stringify({ nonce, state }));
  const origin = Platform.OS === "web" ? window.location.origin : WEB_ORIGIN;
  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: `${origin}/google-callback`,
    response_type: "id_token",
    scope: "openid email profile",
    nonce: await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce),
    state,
    prompt: "select_account",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

async function finish(fragment: string): Promise<Result> {
  const params = new URLSearchParams(fragment);
  const saved = await AsyncStorage.getItem(PENDING_KEY);
  await AsyncStorage.removeItem(PENDING_KEY);
  const pending = saved ? (JSON.parse(saved) as { nonce: string; state: string }) : null;

  if (params.get("error")) {
    return { error: params.get("error") === "access_denied" ? "로그인을 취소했어요" : "구글 로그인에 실패했어요" };
  }
  const token = params.get("id_token");
  if (!token || !pending || params.get("state") !== pending.state) {
    return { error: "로그인 정보가 맞지 않아요. 다시 시도해 주세요." };
  }
  const { error } = await supabase.auth.signInWithIdToken({ provider: "google", token, nonce: pending.nonce });
  if (error) {
    console.error("[Nadl2 google]", error.message);
    await AsyncStorage.setItem(FALLBACK_KEY, "1");
    return { error: "구글 로그인에 실패했어요. 다시 시도해 주세요." };
  }
  return { error: null };
}

// 같은 콜백이 두 번 처리되지 않게 한 번 시작한 작업을 공유한다
let finishing: Promise<Result> | null = null;
export function finishGoogle(fragment: string): Promise<Result> {
  finishing ??= finish(fragment).finally(() => {
    finishing = null;
  });
  return finishing;
}

let running: Promise<Result> | null = null;
/** 앱에서 진행 중인 구글 로그인 (딥링크로 콜백 화면이 함께 열렸을 때 결과를 기다리는 용도) */
export function runningGoogle(): Promise<Result> | null {
  return running;
}

export function startGoogle(): Promise<Result> {
  running = (async () => {
    const url = await begin();
    if (Platform.OS === "web") {
      window.location.assign(url);
      return { error: null };
    }
    const result = await WebBrowser.openAuthSessionAsync(url, APP_CALLBACK);
    if (result.type !== "success" || !result.url) {
      // 앱으로 돌아오지 못한 경우일 수도 있어 다음 시도는 기존 방식으로
      await AsyncStorage.setItem(FALLBACK_KEY, "1");
      return { error: result.type === "cancel" || result.type === "dismiss" ? null : "로그인이 취소되었어요" };
    }
    return finishGoogle(result.url.split("#")[1] ?? "");
  })()
    .catch((e): Result => ({ error: e instanceof Error ? e.message : "구글 로그인에 실패했어요" }))
    .finally(() => {
      running = null;
    });
  return running;
}
