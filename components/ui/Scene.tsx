import { memo, useId } from "react";
import { StyleSheet } from "react-native";
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";

export type SceneKind = "sea" | "mountain" | "castle" | "tower" | "palace" | "skyline" | "island" | "lantern";

/**
 * 풍경 색 묶음. 계절 테마는 여기에 묶음을 하나 더 만들고
 * <Scene season="..."> 로 넘기면 같은 그림이 그 계절 색으로 바뀐다.
 */
const PALETTES = {
  base: {
    sky: ["#8FD0F7", "#E3F4FD"],
    dusk: ["#F7BE8E", "#FDEEDD"],
    sun: "#FFF6C9",
    leaf: "#8CC09A",
    leafLight: "#A9D3AC",
    leafDark: "#4F9069",
    sea: "#2F8FC9",
    seaDark: "#1F78B4",
    snow: "#FFFFFF",
  },
} as const;
export type Season = keyof typeof PALETTES;

const KEYWORDS: [SceneKind, RegExp][] = [
  ["mountain", /속초|설악|강릉|평창|삿포로|홋카이도|덴버|화롄|알프스/],
  ["island", /제주|하와이|오키나와|괌|발리|이시가키|미야코|LA|로스앤젤레스|라스베이거스/i],
  ["sea", /부산|히타카|대마도|쓰시마|츠시마|이즈하라|울릉|칭다오|가오슝|시모노세키|항$/],
  ["castle", /오사카|나고야|히메지|구마모토|후쿠오카/],
  ["palace", /교토|나라|베이징|북경|경주|전주|서울|시안|청두/],
  ["tower", /도쿄|동경|요코하마|후지/],
  ["skyline", /뉴욕|상하이|샌프란시스코|시카고|홍콩|싱가포르|광저우/],
  ["lantern", /타이베이|타이중|타이난|지우펀/],
];
const BY_REGION: Record<string, SceneKind> = { kr: "palace", jp: "castle", cn: "skyline", tw: "lantern", us: "skyline" };

/** 목적지 이름 → 풍경. 모르는 곳은 배편이면 바다, 아니면 나라별 기본 그림. */
export function sceneFor(destination = "", region = "", transport?: string): SceneKind {
  for (const [kind, re] of KEYWORDS) if (re.test(destination.trim())) return kind;
  if (transport === "ferry") return "sea";
  return BY_REGION[region] ?? "mountain";
}

function Art({ kind, c }: { kind: SceneKind; c: (typeof PALETTES)[Season] }) {
  switch (kind) {
    case "sea":
      return (
        <G>
          <Circle cx="238" cy="34" r="15" fill={c.sun} />
          <Path d="M0 84Q50 52 104 80T300 70V170H0Z" fill={c.leaf} />
          <Path d="M0 84Q50 52 104 80L70 96 0 100Z" fill={c.leafLight} />
          <Rect y="92" width="300" height="80" fill={c.sea} />
          <Path d="M0 110q15-7 30 0t30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0V170H0Z" fill={c.seaDark} />
          <Path d="M112 88h92l-12 20h-68Z" fill="#FFFFFF" />
          <Path d="M112 88h92l-3 6h-86Z" fill="#E8583A" />
          <Path d="M130 76h50v12h-50Z" fill="#F2F7FA" />
          <Path d="M160 64h12v12h-12Z" fill="#E8583A" />
          <Path d="M136 80h6v4h-6zM147 80h6v4h-6zM158 80h6v4h-6z" fill="#2F6F97" />
        </G>
      );
    case "mountain":
      return (
        <G>
          <Circle cx="262" cy="28" r="13" fill={c.sun} />
          <Path d="M0 104 58 38 96 78 148 22 212 86 248 56 300 104V170H0Z" fill="#7FA9B8" />
          <Path d="M148 22 212 86 180 104 150 60Z" fill="#628FA1" />
          <Path d="M148 22 130 42 146 50 158 44 166 40Z" fill={c.snow} />
          <Path d="M58 38 44 54 60 60 72 53Z" fill={c.snow} />
          <Path d="M0 100Q80 76 160 98T300 92V170H0Z" fill={c.leaf} />
          <Path d="M0 124Q90 104 190 122T300 116V170H0Z" fill={c.leafDark} />
        </G>
      );
    case "castle":
      return (
        <G>
          <Circle cx="60" cy="40" r="17" fill="#FFF3D6" />
          <Path d="M0 70h34v90H0zM40 86h26v80H40zM222 62h30v100h-30zM258 80h42v80h-42z" fill="#DDA381" />
          <Path d="M104 92h92l14 40H90Z" fill="#8A7A72" />
          <Path d="M150 92h46l14 40h-60Z" fill="#776860" />
          <Path d="M116 66h68v28h-68Z" fill="#FFFFFF" />
          <Path d="M106 70 124 54h52l18 16Z" fill="#3F8F7C" />
          <Path d="M130 40h40v16h-40Z" fill="#FFFFFF" />
          <Path d="M120 42 138 26h24l18 16Z" fill="#3F8F7C" />
          <Path d="M128 76h8v10h-8zM146 76h8v10h-8zM164 76h8v10h-8z" fill="#4A4A4A" />
          <Path d="M0 122Q80 108 150 122T300 118V170H0Z" fill={c.leafDark} />
        </G>
      );
    case "tower":
      return (
        <G>
          <Path d="M168 104 226 44 292 104Z" fill="#7FA9C6" />
          <Path d="M226 44 206 65 220 62 228 70 236 62 248 64Z" fill={c.snow} />
          <Path d="M0 82h26v80H0zM30 68h24v90H30zM60 90h30v70H60zM140 84h26v80h-26zM172 94h34v70h-34z" fill="#B9D6E6" />
          <Path d="M112 18 118 18 122 62 134 112H122L115 84 108 112H96L108 62Z" fill="#E8583A" />
          <Path d="M103 62h24v7h-24zM109 40h12v5h-12z" fill="#FFFFFF" />
          <Path d="M0 116Q80 100 160 112T300 106V170H0Z" fill={c.leaf} />
          <Path d="M0 128Q100 116 200 126T300 122V170H0Z" fill={c.leafDark} />
        </G>
      );
    case "palace":
      return (
        <G>
          <Circle cx="248" cy="32" r="14" fill={c.sun} />
          <Path d="M0 96Q70 48 140 80T300 72V170H0Z" fill={c.leafLight} />
          <Path d="M92 78h116v40H92Z" fill="#C4513B" />
          <Path d="M92 78h116v8H92Z" fill="#3F8F7C" />
          <Path d="M104 86h10v32h-10zM134 86h10v32h-10zM158 86h10v32h-10zM188 86h10v32h-10z" fill="#9C3A29" />
          <Path d="M70 80Q92 74 108 54H192Q208 74 230 80Z" fill="#405C6B" />
          <Path d="M104 54h92v5h-92z" fill="#2F4754" />
          <Path d="M78 118h144v8H78zM68 126h164v8H68z" fill="#E4DCCB" />
          <Path d="M0 130Q100 122 200 132T300 128V170H0Z" fill={c.leafDark} />
        </G>
      );
    case "skyline":
      return (
        <G>
          <Circle cx="44" cy="32" r="14" fill={c.sun} />
          <Path d="M0 74h32v90H0zM92 62h26v100H92zM196 70h30v90h-30zM268 80h32v90h-32z" fill="#A9CDE0" />
          <Path d="M36 56h36v110H36zM162 58h30v110h-30zM232 48h30v120h-30z" fill="#6FA6C4" />
          <Path d="M122 42h36v130h-36zM130 30h20v12h-20zM138 10h4v20h-4z" fill="#3F7FA3" />
          <Path d="M140 30h10v12h8v130h-18Z" fill="#326C8E" />
          <Path d="M128 52h6v5h-6zM128 64h6v5h-6zM128 76h6v5h-6zM44 66h6v5h-6zM56 66h6v5h-6zM44 80h6v5h-6zM240 60h6v5h-6zM240 74h6v5h-6z" fill="#FFF1B8" />
          <Rect y="112" width="300" height="60" fill={c.sea} />
          <Path d="M0 124q15-6 30 0t30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0V170H0Z" fill={c.seaDark} />
        </G>
      );
    case "island":
      return (
        <G>
          <Circle cx="70" cy="34" r="16" fill={c.sun} />
          <Path d="M96 92Q150 78 176 44L186 50 198 43Q226 80 300 90V110H96Z" fill={c.leaf} />
          <Path d="M198 43Q226 80 300 90V110H214Z" fill={c.leafDark} />
          <Rect y="90" width="300" height="80" fill={c.sea} />
          <Path d="M0 104q15-6 30 0t30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0V170H0Z" fill="#59B2DB" />
          <Path d="M0 112Q90 100 170 124T300 128V170H0Z" fill="#F4E2B8" />
          <Path d="M56 116Q64 86 58 62L63 61Q72 88 65 117Z" fill="#8F6A4B" />
          <Path d="M60 62Q40 46 26 62 44 56 60 62 48 34 32 38 54 42 60 62 66 34 84 36 68 44 60 62 82 48 94 64 78 58 60 62Z" fill={c.leafDark} />
        </G>
      );
    case "lantern":
      return (
        <G>
          <Path d="M0 96Q60 60 130 84T300 74V170H0Z" fill="#C9A08C" />
          <Path d="M138 110h36l-3-14h-30zM140 96h32l3-13h-38zM142 83h28l3-13h-34zM144 70h24l3-13h-30zM146 57h20l2-12h-24zM152 45h8V32h-8zM155 32h2V14h-2z" fill="#3F8F7C" />
          <Path d="M156 14h1v18h3v13h8l-2 12h5l-3 13h5l-3 13h5l-3 13h4l3 14h-20Z" fill="#33776A" />
          <Path d="M0 112h300v60H0Z" fill="#6D4E57" />
          <Path d="M20 100h46v40H20zM78 94h40v46H78zM196 98h44v42h-44zM250 92h38v46h-38z" fill="#8D5F62" />
          <Path d="M14 100 26 90h34l12 10zM72 94 84 84h28l12 10zM190 98 202 88h32l12 10zM244 92 256 82h26l12 10z" fill="#5A3F49" />
          <Path d="M0 24Q70 52 150 34T300 26" stroke="#6D4E57" strokeWidth="1.5" fill="none" />
          <G fill="#E8432E">
            <Circle cx="42" cy="46" r="9" />
            <Circle cx="96" cy="50" r="9" />
            <Circle cx="206" cy="41" r="9" />
            <Circle cx="258" cy="41" r="9" />
          </G>
          <Path d="M28 112h10v12H28zM88 108h10v12H88zM206 110h10v12h-10zM262 106h10v12h-10z" fill="#FFD98A" />
        </G>
      );
  }
}

interface Props {
  kind: SceneKind;
  /** 숫자면 그 높이로, 없으면 부모 칸을 채운다 */
  height?: number;
  season?: Season;
}

/** 여행지 풍경 그림. 가로는 부모를 채우고 비율은 잘라서 맞춘다. */
export const Scene = memo(function Scene({ kind, height, season = "base" }: Props) {
  const id = `sky${useId().replace(/\W/g, "")}`;
  const c = PALETTES[season];
  const sky = kind === "castle" || kind === "lantern" ? c.dusk : c.sky;
  return (
    <Svg
      width="100%"
      height={height ?? "100%"}
      // 부모를 채울 때는 레이아웃에서 빼 둔다. 안드로이드에서는 100% 높이가 부모를 밀어 늘리기 때문.
      style={height === undefined ? StyleSheet.absoluteFill : undefined}
      viewBox="0 0 300 130"
      preserveAspectRatio="xMidYMax slice"
    >
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={sky[0]} />
          <Stop offset="1" stopColor={sky[1]} />
        </LinearGradient>
      </Defs>
      <Rect x="-600" y="-300" width="1500" height="480" fill={`url(#${id})`} />
      <Art kind={kind} c={c} />
    </Svg>
  );
});
