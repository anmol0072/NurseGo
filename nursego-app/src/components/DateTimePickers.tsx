import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export function formatDisplayDate(date: Date): string {
  const monthsShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${date.getDate().toString().padStart(2, '0')} ${monthsShort[date.getMonth()]}, ${date.getFullYear()}`;
}

export function CalendarModal({
  visible,
  selectedDate,
  onSelect,
  onClose,
  accentColor = '#1d4ed8',
}: {
  visible: boolean;
  selectedDate: Date;
  onSelect: (date: Date) => void;
  onClose: () => void;
  accentColor?: string;
}) {
  const [viewYear, setViewYear] = useState(selectedDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(selectedDate.getMonth());

  useEffect(() => {
    if (visible) {
      setViewYear(selectedDate.getFullYear());
      setViewMonth(selectedDate.getMonth());
    }
  }, [visible, selectedDate]);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDayOfMonth; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.calendarCard}>
          <View style={styles.headerRow}>
            <Text style={styles.modalTitle}>Select Date</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color="#64748b" />
            </TouchableOpacity>
          </View>

          <View style={styles.monthBar}>
            <TouchableOpacity onPress={goPrevMonth} style={styles.navIconBtn}>
              <Ionicons name="chevron-back" size={20} color="#0f172a" />
            </TouchableOpacity>
            <Text style={styles.monthTitle}>
              {MONTH_NAMES[viewMonth]} {viewYear}
            </Text>
            <TouchableOpacity onPress={goNextMonth} style={styles.navIconBtn}>
              <Ionicons name="chevron-forward" size={20} color="#0f172a" />
            </TouchableOpacity>
          </View>

          <View style={styles.weekRow}>
            {WEEKDAYS.map((w) => (
              <Text key={w} style={styles.weekDayText}>
                {w}
              </Text>
            ))}
          </View>

          <View style={styles.daysGrid}>
            {cells.map((day, idx) => {
              if (!day) return <View key={`empty-${idx}`} style={styles.dayCell} />;

              const cellDate = new Date(viewYear, viewMonth, day);
              cellDate.setHours(0, 0, 0, 0);
              const isPast = cellDate < today;
              const isSelected =
                cellDate.getDate() === selectedDate.getDate() &&
                cellDate.getMonth() === selectedDate.getMonth() &&
                cellDate.getFullYear() === selectedDate.getFullYear();

              return (
                <TouchableOpacity
                  key={`day-${day}`}
                  disabled={isPast}
                  onPress={() => {
                    onSelect(cellDate);
                    onClose();
                  }}
                  style={[
                    styles.dayCell,
                    isSelected && { backgroundColor: accentColor, borderRadius: 20 },
                  ]}
                >
                  <Text
                    style={[
                      styles.dayText,
                      isPast && styles.dayDisabled,
                      isSelected && styles.daySelectedText,
                    ]}
                  >
                    {day}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const ITEM_HEIGHT = 44;
const HOURS = Array.from({ length: 12 }, (_, i) => (i + 1).toString().padStart(2, '0'));
const MINUTES = Array.from({ length: 12 }, (_, i) => (i * 5).toString().padStart(2, '0'));
const PERIODS = ['AM', 'PM'];

function WheelColumn({
  items,
  selectedIndex,
  onSelectIndex,
}: {
  items: string[];
  selectedIndex: number;
  onSelectIndex: (idx: number) => void;
}) {
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      scrollRef.current?.scrollTo({ y: selectedIndex * ITEM_HEIGHT, animated: false });
    }, 50);
    return () => clearTimeout(timer);
  }, [selectedIndex]);

  const handleMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    const idx = Math.max(0, Math.min(items.length - 1, Math.round(y / ITEM_HEIGHT)));
    onSelectIndex(idx);
  };

  return (
    <View style={styles.wheelColWrapper}>
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_HEIGHT}
        decelerationRate="fast"
        onMomentumScrollEnd={handleMomentumEnd}
        contentContainerStyle={{ paddingVertical: ITEM_HEIGHT }}
      >
        {items.map((item, idx) => {
          const active = idx === selectedIndex;
          return (
            <TouchableOpacity
              key={item}
              style={styles.wheelItem}
              onPress={() => {
                onSelectIndex(idx);
                scrollRef.current?.scrollTo({ y: idx * ITEM_HEIGHT, animated: true });
              }}
            >
              <Text style={[styles.wheelText, active && styles.wheelTextActive]}>{item}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

export function WheelTimeModal({
  visible,
  initialTime,
  onConfirm,
  onClose,
  accentColor = '#1d4ed8',
}: {
  visible: boolean;
  initialTime: string;
  onConfirm: (formattedTime: string) => void;
  onClose: () => void;
  accentColor?: string;
}) {
  const [hourIdx, setHourIdx] = useState(9); // 10
  const [minIdx, setMinIdx] = useState(0); // 00
  const [periodIdx, setPeriodIdx] = useState(0); // AM

  useEffect(() => {
    if (visible && initialTime) {
      const match = initialTime.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
      if (match) {
        const h = Math.max(1, Math.min(12, parseInt(match[1], 10)));
        const m = Math.round(parseInt(match[2], 10) / 5) * 5;
        const p = match[3].toUpperCase() === 'PM' ? 1 : 0;
        setHourIdx(h - 1);
        setMinIdx(Math.min(11, Math.floor(m / 5)));
        setPeriodIdx(p);
      }
    }
  }, [visible, initialTime]);

  const formatted = `${HOURS[hourIdx]}:${MINUTES[minIdx]} ${PERIODS[periodIdx]}`;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.calendarCard}>
          <View style={styles.headerRow}>
            <Text style={styles.modalTitle}>Select Time</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color="#64748b" />
            </TouchableOpacity>
          </View>

          <Text style={[styles.previewTime, { color: accentColor }]}>{formatted}</Text>

          <View style={styles.wheelContainer}>
            <View style={styles.centerBand} pointerEvents="none" />
            <WheelColumn items={HOURS} selectedIndex={hourIdx} onSelectIndex={setHourIdx} />
            <Text style={styles.colon}>:</Text>
            <WheelColumn items={MINUTES} selectedIndex={minIdx} onSelectIndex={setMinIdx} />
            <WheelColumn items={PERIODS} selectedIndex={periodIdx} onSelectIndex={setPeriodIdx} />
          </View>

          <TouchableOpacity
            style={[styles.confirmBtn, { backgroundColor: accentColor }]}
            onPress={() => {
              onConfirm(formatted);
              onClose();
            }}
          >
            <Text style={styles.confirmText}>Set Time</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.65)', justifyContent: 'center', padding: 20 },
  calendarCard: { backgroundColor: '#fff', borderRadius: 24, padding: 20 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  monthBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  navIconBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#f1f5f9', alignItems: 'center', justifyContent: 'center' },
  monthTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  weekRow: { flexDirection: 'row', marginBottom: 8 },
  weekDayText: { width: '14.28%', textAlign: 'center', fontSize: 12, fontWeight: '700', color: '#94a3b8' },
  daysGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: { width: '14.28%', height: 40, alignItems: 'center', justifyContent: 'center', marginVertical: 2 },
  dayText: { fontSize: 14, fontWeight: '600', color: '#0f172a' },
  dayDisabled: { color: '#cbd5e1' },
  daySelectedText: { color: '#fff', fontWeight: '800' },
  previewTime: { fontSize: 28, fontWeight: '900', textAlign: 'center', marginBottom: 12 },
  wheelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: ITEM_HEIGHT * 3,
    position: 'relative',
    marginBottom: 20,
  },
  centerBand: {
    position: 'absolute',
    left: 12,
    right: 12,
    top: ITEM_HEIGHT,
    height: ITEM_HEIGHT,
    backgroundColor: '#eff6ff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  wheelColWrapper: { width: 72, height: ITEM_HEIGHT * 3, overflow: 'hidden' },
  wheelItem: { height: ITEM_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  wheelText: { fontSize: 18, fontWeight: '600', color: '#94a3b8' },
  wheelTextActive: { fontSize: 22, fontWeight: '900', color: '#0f172a' },
  colon: { fontSize: 22, fontWeight: '900', color: '#0f172a', marginHorizontal: 4 },
  confirmBtn: { paddingVertical: 14, borderRadius: 14, alignItems: 'center' },
  confirmText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
