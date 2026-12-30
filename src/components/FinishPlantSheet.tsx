import React, { useCallback, useMemo, useState } from 'react';
import {
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerChangeEvent,
} from '@react-native-community/datetimepicker';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheetModal } from '@/components/BottomSheetModal';
import { SheetHandle } from '@/components/SheetHandle';
import type { FinishPlantOptions } from '@/services/plants';
import { createStyles } from '@/styles/finishPlantStyles';
import { useTheme } from '@/theme';
import type { FinishReason, Plant } from '@/types/database.types';
import { defaultFinishReason } from '@/utils/cropFinish';
import {
  calendarDateFromKey,
  calendarDateKey,
  farmDateKey,
  formatFarmDate,
} from '@/utils/farmDate';
import { FINISH_REASON_DESCRIPTIONS, FINISH_REASON_LABELS } from '@/utils/plantLabels';

interface Props {
  plant: Plant;
  busy: boolean;
  /** Reason to start on; left out, it follows from the crop. */
  initialReason?: FinishReason;
  onClose: () => void;
  onConfirm: (options: FinishPlantOptions) => void | Promise<void>;
}

const REASONS: readonly FinishReason[] = ['harvested', 'died', 'removed', 'replaced'];

/**
 * How a crop ended, and when. Mount it only while it is open, keyed by the
 * plant, so each opening starts from that plant's own answers.
 *
 * The date can be in the past, back to the planting date: a crop closed late
 * still belongs to the year it ended.
 */
export function FinishPlantSheet({
  plant,
  busy,
  initialReason,
  onClose,
  onConfirm,
}: Readonly<Props>): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const todayKey = farmDateKey(new Date()) ?? '';
  const [reason, setReason] = useState<FinishReason | null>(
    () => initialReason ?? defaultFinishReason(plant)
  );
  const [dateKey, setDateKey] = useState(todayKey);
  // iOS shows its calendar inside the sheet; Android opens its own dialog.
  const [showInline, setShowInline] = useState(false);

  const pickHandlers = useMemo(() => REASONS.map((value) => () => setReason(value)), []);

  // Called only for a chosen date; dismissing the picker keeps the current one.
  const handleDateChange = useCallback((_: DateTimePickerChangeEvent, selected: Date): void => {
    const key = calendarDateKey(selected);
    if (key) setDateKey(key);
  }, []);

  const plantedKey = plant.planting_date ? farmDateKey(plant.planting_date) : null;
  const pickerRange = {
    value: calendarDateFromKey(dateKey) ?? new Date(),
    maximumDate: calendarDateFromKey(todayKey) ?? new Date(),
    minimumDate:
      plantedKey && plantedKey <= todayKey
        ? (calendarDateFromKey(plantedKey) ?? undefined)
        : undefined,
  };

  const openPicker = (): void => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({ ...pickerRange, mode: 'date', onValueChange: handleDateChange });
      return;
    }
    setShowInline(true);
  };

  const handleConfirm = (): void => {
    if (!reason || busy) return;
    void onConfirm({ reason, finishedOn: dateKey });
  };

  const dateLabel =
    dateKey === todayKey
      ? 'Today'
      : formatFarmDate(dateKey, { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <BottomSheetModal
      visible
      onClose={onClose}
      dismissOnBackdropPress={!busy}
      sheetStyle={[
        styles.sheet,
        { maxHeight: height * 0.9, paddingBottom: Math.max(insets.bottom, 16) },
      ]}
    >
      <SheetHandle onClose={onClose} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <Text style={styles.title} accessibilityRole="header">
          Finish {plant.name}
        </Text>
        <Text style={styles.intro}>
          It leaves your plants and its care tasks stop. Its record, photos and journal are kept
          under Past Crops.
        </Text>

        <Text style={styles.label}>How did it end?</Text>
        {REASONS.map((value, index) => {
          const active = reason === value;
          return (
            <TouchableOpacity
              key={value}
              style={[styles.option, active && styles.optionActive]}
              onPress={pickHandlers[index]}
              disabled={busy}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              accessibilityLabel={`${FINISH_REASON_LABELS[value]}. ${FINISH_REASON_DESCRIPTIONS[value]}`}
            >
              <Ionicons
                name={active ? 'radio-button-on' : 'radio-button-off'}
                size={20}
                color={active ? theme.primary : theme.textTertiary}
              />
              <View style={styles.optionBody}>
                <Text style={styles.optionLabel}>{FINISH_REASON_LABELS[value]}</Text>
                <Text style={styles.optionHint}>{FINISH_REASON_DESCRIPTIONS[value]}</Text>
              </View>
            </TouchableOpacity>
          );
        })}

        <Text style={styles.label}>Finished on</Text>
        {showInline ? (
          <DateTimePicker
            {...pickerRange}
            mode="date"
            display="inline"
            onValueChange={handleDateChange}
            accentColor={theme.primary}
          />
        ) : (
          <TouchableOpacity
            style={styles.dateRow}
            onPress={openPicker}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={`Finished on ${dateLabel}. Change date`}
          >
            <Ionicons name="calendar-outline" size={21} color={theme.primary} />
            <Text style={styles.dateValue}>{dateLabel}</Text>
            <Text style={styles.dateChange}>Change</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      <TouchableOpacity
        style={[styles.confirmButton, (!reason || busy) && styles.confirmButtonDisabled]}
        onPress={handleConfirm}
        disabled={!reason || busy}
        accessibilityRole="button"
        accessibilityState={{ disabled: !reason || busy, busy }}
      >
        <Text style={styles.confirmText}>{busy ? 'Finishing…' : 'Finish plant'}</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.cancelButton}
        onPress={onClose}
        disabled={busy}
        accessibilityRole="button"
      >
        <Text style={styles.cancelText}>Cancel</Text>
      </TouchableOpacity>
    </BottomSheetModal>
  );
}
