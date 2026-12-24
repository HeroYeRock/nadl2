import { router, type Href } from "expo-router";

/** 뒤로 가기. 새로고침이나 링크로 바로 들어와 이전 화면이 없으면 정해 둔 화면으로 간다. */
export function goBack(fallback: Href = "/trips") {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}
