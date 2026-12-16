/**
 * useRainMoves — the Care Plan's per-plot rain banners and their Move / Undo.
 *
 * Builds one banner per plot from that plot's own forecast
 * (`buildPlotRainBanner`), and moves a plot's waterings past coming rain in
 * one batched write (`rescheduleTaskTemplates`). Undo puts them back on their
 * previous due dates. Moves last for one visit to the screen: coming back to
 * it forgets them. See docs/DOMAIN_LOGIC.md → Rain-moved watering.
 */

import { useCallback, useMemo, useState } from 'react';
import { Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { TaskTemplate, WeatherForecast } from '@/types/database.types';
import { rescheduleTaskTemplates, type TaskReschedule } from '@/services/tasks';
import { computeSkipDate } from '@/services/taskSchedulingLogic';
import { buildPlotRainBanner, RAIN_MOVE_DAYS, type PlotRainBanner } from '@/utils/plotRainMove';
import { locationKey } from '@/utils/locationHelpers';
import { getErrorMessage } from '@/utils/errorLogging';

/** Per plot (by `locationKey`): moved task id → its due date before the move. */
export type RainMoves = Record<string, Record<string, string>>;

export interface UseRainMovesInput {
  /** Each plot's forecast, keyed by display name, in the farm's plot order. */
  forecastsByPlot: ReadonlyMap<string, WeatherForecast | null>;
  /** Every task the screen holds; moves and undos find their tasks here. */
  tasks: readonly TaskTemplate[];
  /** The tasks the plan is showing (after its filters); banners count these. */
  visibleTasks: readonly TaskTemplate[];
  isOpen: (task: TaskTemplate) => boolean;
  taskPlotName: (task: TaskTemplate) => string | null;
  /** Re-read the tasks after a move, so the plan shows the new dates. */
  reload: () => Promise<void>;
}

export interface UseRainMovesResult {
  /** Plot `locationKey` → its banner, for plots with rain coming. */
  bannerByPlot: ReadonlyMap<string, PlotRainBanner>;
  /** Plots carrying a banner, by display name, in the farm's plot order. */
  rainPlots: string[];
  /** The plot whose move or undo is in flight, if any. */
  busyPlot: string | null;
  moveWatering: (plot: string, taskIds: readonly string[]) => Promise<void>;
  undoMove: (plot: string) => Promise<void>;
}

const EMPTY_MOVES: RainMoves = {};

const notAllMovedText = (failed: number, total: number): string =>
  `${failed} of ${total} waterings could not be changed. Pull to refresh and try again.`;

export function useRainMoves({
  forecastsByPlot,
  tasks,
  visibleTasks,
  isOpen,
  taskPlotName,
  reload,
}: UseRainMovesInput): UseRainMovesResult {
  const [moves, setMoves] = useState<RainMoves>(EMPTY_MOVES);
  const [busyPlot, setBusyPlot] = useState<string | null>(null);

  const bannerByPlot = useMemo(() => {
    const banners = new Map<string, PlotRainBanner>();
    const at = new Date();
    for (const [plotName, forecast] of forecastsByPlot) {
      const key = locationKey(plotName);
      const plotTasks = visibleTasks.filter(
        (task) => isOpen(task) && locationKey(taskPlotName(task) ?? '') === key
      );
      const movedIds = Object.keys(moves[key] ?? {});
      const banner = buildPlotRainBanner(forecast, plotTasks, movedIds, at);
      if (banner) banners.set(key, banner);
    }
    return banners;
  }, [forecastsByPlot, visibleTasks, isOpen, taskPlotName, moves]);

  const rainPlots = useMemo(
    () => [...forecastsByPlot.keys()].filter((name) => bannerByPlot.has(locationKey(name))),
    [forecastsByPlot, bannerByPlot]
  );

  const moveWatering = useCallback(
    async (plot: string, taskIds: readonly string[]): Promise<void> => {
      const wanted = new Set(taskIds);
      const targets = tasks.filter((task) => wanted.has(task.id));
      if (targets.length === 0 || busyPlot) return;
      setBusyPlot(plot);
      try {
        const changes: TaskReschedule[] = targets.map((task) => ({
          template: task,
          nextDueAt: computeSkipDate(task, RAIN_MOVE_DAYS).toISOString(),
        }));
        const { movedIds, failedIds } = await rescheduleTaskTemplates(changes);
        // Record every task that did move, even when some did not, so Undo
        // can still put those back.
        const moved = new Set(movedIds);
        const previous = Object.fromEntries(
          targets.filter((task) => moved.has(task.id)).map((task) => [task.id, task.next_due_at])
        );
        const key = locationKey(plot);
        setMoves((prev) => ({ ...prev, [key]: { ...prev[key], ...previous } }));
        if (failedIds.length > 0) {
          Alert.alert('Watering not moved', notAllMovedText(failedIds.length, targets.length));
        }
        await reload();
      } catch (error: unknown) {
        Alert.alert('Watering not moved', getErrorMessage(error));
        void reload();
      } finally {
        setBusyPlot(null);
      }
    },
    [tasks, busyPlot, reload]
  );

  const undoMove = useCallback(
    async (plot: string): Promise<void> => {
      const key = locationKey(plot);
      const previous = moves[key];
      if (!previous || busyPlot) return;
      const byId = new Map(tasks.map((task) => [task.id, task]));
      // A task deleted since the move has nothing to put back.
      const changes: TaskReschedule[] = Object.entries(previous).flatMap(([id, dueAt]) => {
        const template = byId.get(id);
        return template ? [{ template, nextDueAt: dueAt }] : [];
      });
      setBusyPlot(plot);
      try {
        const { movedIds, failedIds } =
          changes.length > 0
            ? await rescheduleTaskTemplates(changes)
            : { movedIds: [], failedIds: [] };
        const failed = new Set(failedIds);
        // Keep only what is still moved, so a second Undo can finish the job.
        setMoves((prev) => {
          const remaining = Object.fromEntries(
            Object.entries(prev[key] ?? {}).filter(([id]) => failed.has(id))
          );
          const next = { ...prev };
          if (Object.keys(remaining).length > 0) next[key] = remaining;
          else delete next[key];
          return next;
        });
        if (failedIds.length > 0) {
          Alert.alert(
            'Watering not moved back',
            notAllMovedText(failedIds.length, movedIds.length + failedIds.length)
          );
        }
        await reload();
      } catch (error: unknown) {
        Alert.alert('Watering not moved back', getErrorMessage(error));
        void reload();
      } finally {
        setBusyPlot(null);
      }
    },
    [moves, tasks, busyPlot, reload]
  );

  // Forget every move on each visit. Guarded: a fresh `{}` every focus would
  // rebuild every banner, and with them the plan's section headers.
  const clearMoves = useCallback(() => {
    setMoves((prev) => (Object.keys(prev).length === 0 ? prev : EMPTY_MOVES));
  }, []);
  useFocusEffect(clearMoves);

  return { bannerByPlot, rainPlots, busyPlot, moveWatering, undoMove };
}
