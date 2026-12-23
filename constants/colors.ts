/** 하늘 나들이 테마. 화면에서는 색을 직접 적지 말고 여기 이름을 쓴다. */
export const Colors = {
  primary: "#1277B8",
  /** 선택·안내용 옅은 하늘색 배경 */
  tint: "#E3F2FC",
  tintBorder: "#B5DAF1",
  dark: "#12344A",
  transport: "#1277B8",
  food: "#1F7D50",
  activity: "#B45F06",
  sightseeing: "#1277B8",
  bg: "#F1F8FC",
  card: "#FFFFFF",
  border: "#D5E5EE",
  borderLight: "#A9C5D4",
  textPrimary: "#12344A",
  textSecond: "#4A6575",
  textThird: "#5F7988",
  success: "#1F7D50",
  warning: "#A65B00",
  error: "#C93A2B",
  errorTint: "#FCEAE7",
  info: "#1277B8",
  aiBg: "#E3F2FC",
  aiText: "#0D5E93",
} as const;

export type ColorKey = keyof typeof Colors;

/** 제목용 둥근 글꼴. 굵기가 하나뿐이라 항상 이 묶음으로 쓴다. */
export const Display = { fontFamily: "Jua_400Regular", fontWeight: "400" } as const;

/** 넓은 화면에서 내용이 끝없이 늘어나지 않게 하는 가운데 정렬 */
export const Page = { width: "100%", maxWidth: 920, alignSelf: "center" } as const;
