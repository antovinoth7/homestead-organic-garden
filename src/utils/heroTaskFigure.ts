/**
 * Hero task figure — what the Today header says about the day's scheduled work.
 *
 * A bare count of what is left cannot tell a finished day from an empty one:
 * both are "0 Tasks". The completions decide which it is, and while work is
 * still owed they are the progress the count alone never showed.
 *
 * Pure — no React Native — so it is directly unit-testable.
 */

export interface HeroTaskFigure {
  /** The large line: the count still owed, or the day's verdict in words. */
  value: string;
  /** The small line under it. */
  label: string;
  /** `true` when `value` is words, which need a smaller size than a figure. */
  isWord: boolean;
  /** The whole statement as a sentence, for a screen reader. */
  spoken: string;
}

const taskWord = (count: number): string => (count === 1 ? 'task' : 'tasks');

/**
 * @param remaining Work still owed today — due plus overdue, completions removed.
 * @param completed Tasks logged as done today.
 */
export function heroTaskFigure(remaining: number, completed: number): HeroTaskFigure {
  if (remaining > 0) {
    const noun = remaining === 1 ? 'Task' : 'Tasks';
    const left = `${remaining} ${taskWord(remaining)} left today`;
    return completed > 0
      ? {
          value: String(remaining),
          label: `${noun} · ${completed} done`,
          isWord: false,
          spoken: `${left}, ${completed} done`,
        }
      : { value: String(remaining), label: noun, isWord: false, spoken: left };
  }

  if (completed > 0) {
    return {
      value: 'All done',
      label: `${completed} ${taskWord(completed)} today`,
      isWord: true,
      spoken:
        completed === 1 ? 'The 1 task for today is done' : `All ${completed} tasks done today`,
    };
  }

  return { value: 'Nothing due', label: 'Today', isWord: true, spoken: 'Nothing due today' };
}
