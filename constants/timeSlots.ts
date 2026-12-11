export interface TimeSlot {
  id: string;
  label: string;
  icon: string;
  defaultTime: string;
  color: string;
  bgColor: string;
  description: string;
}

export const TIME_SLOTS: TimeSlot[] = [
  {
    id: "morning",
    label: "아침",
    icon: "sunny-outline",
    defaultTime: "08:00",
    color: "#FF9500",
    bgColor: "#FFF3E0",
    description: "아침 식사, 카페, 오전 관광",
  },
  {
    id: "lunch",
    label: "점심",
    icon: "restaurant-outline",
    defaultTime: "12:00",
    color: "#30D158",
    bgColor: "#E8F8EE",
    description: "점심 맛집, 브런치",
  },
  {
    id: "afternoon",
    label: "오후",
    icon: "camera-outline",
    defaultTime: "14:00",
    color: "#0A84FF",
    bgColor: "#E8F0FF",
    description: "관광지, 쇼핑, 카페 디저트",
  },
  {
    id: "tea",
    label: "티타임",
    icon: "cafe-outline",
    defaultTime: "16:00",
    color: "#5856D6",
    bgColor: "#EEEEFA",
    description: "디저트 카페, 가벼운 산책",
  },
  {
    id: "sunset",
    label: "일몰",
    icon: "partly-sunny-outline",
    defaultTime: "17:30",
    color: "#FF6B35",
    bgColor: "#FFF0E8",
    description: "야경 명소, 전망대, 일몰 포인트",
  },
  {
    id: "dinner",
    label: "저녁",
    icon: "wine-outline",
    defaultTime: "19:00",
    color: "#FF3B30",
    bgColor: "#FFE8E8",
    description: "저녁 식사, 이자카야, 레스토랑",
  },
  {
    id: "night",
    label: "밤",
    icon: "moon-outline",
    defaultTime: "21:00",
    color: "#5E5CE6",
    bgColor: "#EEEEFF",
    description: "야경, 바, 야시장",
  },
];

export const SLOT_MAP = Object.fromEntries(TIME_SLOTS.map((slot) => [slot.id, slot])) as Record<string, TimeSlot>;

const CUSTOM_FALLBACK: TimeSlot = {
  id: "custom",
  label: "추가 일정",
  icon: "ellipse-outline",
  defaultTime: "12:00",
  color: "#6E6E73",
  bgColor: "#EFEFF4",
  description: "직접 추가한 일정",
};

export function isCustomSlotId(id: string): boolean {
  return id.startsWith("custom-");
}

export function getSlotInfo(id: string): TimeSlot {
  return SLOT_MAP[id] ?? CUSTOM_FALLBACK;
}

/**
 * 장소 추가/변경 패널의 종류 아이콘.
 * slotId 가 있으면 그 기본 시간대 칸과 연결된다 (나머지는 직접 입력 칸으로 추가).
 */
export interface PlaceCategory {
  key: string;
  label: string;
  icon: string;
  color: string;
  bgColor: string;
  defaultTime: string;
  description: string;
  slotId?: string;
}

export const PLACE_CATEGORIES: PlaceCategory[] = [
  { key: "morning", label: "아침", icon: "sunny-outline", color: "#FF9500", bgColor: "#FFF3E0", defaultTime: "08:00", description: "아침 식사, 브런치", slotId: "morning" },
  { key: "lunch", label: "점심", icon: "restaurant-outline", color: "#30D158", bgColor: "#E8F8EE", defaultTime: "12:00", description: "점심 맛집", slotId: "lunch" },
  { key: "food", label: "맛집", icon: "fast-food-outline", color: "#FF3B30", bgColor: "#FFE8E8", defaultTime: "18:30", description: "현지 맛집, 레스토랑" },
  { key: "cafe", label: "카페", icon: "cafe-outline", color: "#8E5B3A", bgColor: "#F5ECE6", defaultTime: "15:00", description: "카페, 디저트" },
  { key: "sight", label: "관광", icon: "camera-outline", color: "#0A84FF", bgColor: "#E8F0FF", defaultTime: "10:00", description: "관광지, 명소" },
  { key: "shopping", label: "쇼핑", icon: "bag-handle-outline", color: "#FF2D92", bgColor: "#FFE8F3", defaultTime: "16:00", description: "쇼핑, 시장, 드럭스토어" },
  { key: "bar", label: "술집", icon: "beer-outline", color: "#D4A000", bgColor: "#FFF8DC", defaultTime: "20:00", description: "이자카야, 바, 술집" },
  { key: "activity", label: "체험", icon: "bicycle-outline", color: "#00A3A3", bgColor: "#E0F7F7", defaultTime: "13:00", description: "액티비티, 체험" },
  { key: "nature", label: "자연", icon: "leaf-outline", color: "#34A853", bgColor: "#E6F4EA", defaultTime: "11:00", description: "공원, 해변, 산책로" },
  { key: "spa", label: "온천", icon: "water-outline", color: "#5AC8FA", bgColor: "#E6F7FE", defaultTime: "17:00", description: "온천, 사우나, 스파" },
  { key: "sunset", label: "일몰", icon: "partly-sunny-outline", color: "#FF6B35", bgColor: "#FFF0E8", defaultTime: "17:30", description: "일몰 포인트, 전망대", slotId: "sunset" },
  { key: "nightview", label: "야경", icon: "sparkles-outline", color: "#5E5CE6", bgColor: "#EEEEFF", defaultTime: "20:30", description: "야경 명소, 야시장" },
  { key: "hotel", label: "숙소", icon: "bed-outline", color: "#6E6E73", bgColor: "#EFEFF4", defaultTime: "15:00", description: "호텔 체크인, 숙소" },
];

export function categoryByKey(key?: string): PlaceCategory | undefined {
  return key ? PLACE_CATEGORIES.find((c) => c.key === key) : undefined;
}

/** 라벨(아침/쇼핑/…)에 맞는 아이콘·색 정보 */
export function categoryByLabel(label?: string): PlaceCategory | undefined {
  const t = label?.trim();
  return t ? PLACE_CATEGORIES.find((c) => c.label === t) : undefined;
}
