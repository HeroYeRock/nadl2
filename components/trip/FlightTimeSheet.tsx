import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Colors, Display } from "@/constants/colors";
import {
  arrivalReadyMinutes,
  departureCutoffMinutes,
  formatMinutes,
  getTerminalInfo,
  type TransportMode,
} from "@/services/airports";

interface Props {
  visible: boolean;
  destination: string;
  arrivalTime?: string;
  departureTime?: string;
  transport?: TransportMode;
  onClose: () => void;
  /** 시각이 둘 다 undefined 면 교통편 시간 반영 안 함 */
  onSave: (arrivalTime: string | undefined, departureTime: string | undefined, transport: TransportMode) => void;
}

type Choice = TransportMode | "none";

function normalizeTimeInput(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

const isValidTime = (v: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

/** 일정 생성 후 교통편(비행기/배)과 도착/출발 시각을 고치는 시트 */
export function FlightTimeSheet({ visible, destination, arrivalTime, departureTime, transport, onClose, onSave }: Props) {
  const insets = useSafeAreaInsets();
  const [choice, setChoice] = useState<Choice>("flight");
  const useFlight = choice !== "none";
  const mode: TransportMode = choice === "ferry" ? "ferry" : "flight";
  const [arrival, setArrival] = useState("14:00");
  const [departure, setDeparture] = useState("18:00");

  useEffect(() => {
    if (!visible) return;
    setChoice(arrivalTime || departureTime ? (transport ?? "flight") : "none");
    setArrival(arrivalTime ?? "14:00");
    setDeparture(departureTime ?? "18:00");
  }, [visible, arrivalTime, departureTime]);

  const info = getTerminalInfo(destination, mode);
  const arrivalOk = isValidTime(arrival);
  const departureOk = isValidTime(departure);
  const canSave = !useFlight || (arrivalOk && departureOk);
  const ready = useFlight && arrivalOk ? arrivalReadyMinutes(arrival, destination, mode) : null;
  const cutoff = useFlight && departureOk ? departureCutoffMinutes(departure, destination, mode) : null;

  function save() {
    if (!canSave) return;
    if (useFlight) onSave(arrival, departure, mode);
    else onSave(undefined, undefined, transport ?? "flight");
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}>
          <View style={styles.header}>
            <Text style={styles.title}>교통편 시간</Text>
            <Pressable onPress={onClose} style={styles.close}>
              <Ionicons name="close" size={20} color={Colors.textSecond} />
            </Pressable>
          </View>

          <View style={styles.toggleRow}>
            {(
              [
                ["flight", "airplane-outline", "비행기"],
                ["ferry", "boat-outline", "배"],
                ["none", "close-circle-outline", "반영 안 함"],
              ] as const
            ).map(([value, icon, label]) => {
              const active = choice === value;
              return (
                <Pressable key={value} onPress={() => setChoice(value)} style={[styles.chip, active && styles.chipActive]}>
                  <Ionicons name={icon} size={14} color={active ? "white" : Colors.textSecond} />
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>

          {useFlight ? (
            <>
              <Text style={styles.airport}>
                {mode === "ferry" ? "⛴️" : "✈️"} {info.label} · 시내까지 약 {info.transitMinutes}분
              </Text>

              <Text style={styles.label}>1일차 도착 시각 (현지)</Text>
              <View style={styles.row}>
                <TextInput
                  value={arrival}
                  onChangeText={(t) => setArrival(normalizeTimeInput(t))}
                  placeholder="HH:MM"
                  placeholderTextColor={Colors.textThird}
                  keyboardType="numbers-and-punctuation"
                  maxLength={5}
                  style={[styles.input, !arrivalOk && styles.inputError]}
                />
                <Text style={styles.hint}>호텔 도착 ≈ {ready !== null ? formatMinutes(ready) : "--:--"}</Text>
              </View>

              <Text style={styles.label}>마지막 날 출발 시각 (현지)</Text>
              <View style={styles.row}>
                <TextInput
                  value={departure}
                  onChangeText={(t) => setDeparture(normalizeTimeInput(t))}
                  placeholder="HH:MM"
                  placeholderTextColor={Colors.textThird}
                  keyboardType="numbers-and-punctuation"
                  maxLength={5}
                  style={[styles.input, !departureOk && styles.inputError]}
                />
                <Text style={styles.hint}>
                  {info.kind} 도착 권장 ≈ {cutoff !== null ? formatMinutes(cutoff) : "--:--"}
                </Text>
              </View>
              {!arrivalOk || !departureOk ? (
                <Text style={styles.error}>시각은 24시간제 HH:MM 으로 입력해 주세요 (예: 09:30, 21:05)</Text>
              ) : null}
            </>
          ) : (
            <Text style={styles.note}>교통편 시간을 빼면 첫날과 마지막 날의 모든 시간대에 일정을 넣을 수 있어요.</Text>
          )}

          <Text style={styles.note}>
            이미 넣은 장소는 지워지지 않아요. 교통편 시간 때문에 가려지는 시간대만 '이동' 표시로 바뀌어요.
          </Text>

          <Pressable onPress={save} disabled={!canSave} style={[styles.saveBtn, !canSave && { opacity: 0.4 }]}>
            <Text style={styles.saveText}>저장</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  sheet: { backgroundColor: Colors.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 10 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  title: { fontSize: 20, ...Display, color: Colors.textPrimary },
  close: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.card,
    alignItems: "center",
    justifyContent: "center",
  },
  toggleRow: { flexDirection: "row", gap: 8 },
  chip: {
    flex: 1,
    flexDirection: "row",
    gap: 4,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    alignItems: "center",
    justifyContent: "center",
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: 13, fontWeight: "700", color: Colors.textSecond },
  chipTextActive: { color: "white" },
  airport: { fontSize: 13, fontWeight: "600", color: Colors.primary },
  label: { fontSize: 14, fontWeight: "700", color: Colors.textPrimary, marginTop: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  input: {
    width: 120,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    paddingHorizontal: 14,
    fontSize: 20,
    ...Display,
    color: Colors.textPrimary,
  },
  inputError: { borderColor: Colors.error },
  hint: { flex: 1, fontSize: 12, fontWeight: "500", color: Colors.textSecond },
  error: { fontSize: 12, color: Colors.error },
  note: { fontSize: 12, color: Colors.textSecond, lineHeight: 17 },
  saveBtn: {
    height: 48,
    borderRadius: 16,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  saveText: { color: "white", fontSize: 15, fontWeight: "700" },
});
