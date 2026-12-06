import { heroTaskFigure } from '@/utils/heroTaskFigure';

describe('heroTaskFigure', () => {
  it('states what is left as a bare count before anything is done', () => {
    expect(heroTaskFigure(4, 0)).toEqual({
      value: '4',
      label: 'Tasks',
      isWord: false,
      spoken: '4 tasks left today',
    });
  });

  it('adds the completions once there are some', () => {
    expect(heroTaskFigure(4, 2)).toEqual({
      value: '4',
      label: 'Tasks · 2 done',
      isWord: false,
      spoken: '4 tasks left today, 2 done',
    });
  });

  it('keeps the noun singular for one task left', () => {
    expect(heroTaskFigure(1, 0).label).toBe('Task');
    expect(heroTaskFigure(1, 3).label).toBe('Task · 3 done');
    expect(heroTaskFigure(1, 0).spoken).toBe('1 task left today');
  });

  it('calls a finished day finished rather than nought', () => {
    expect(heroTaskFigure(0, 6)).toEqual({
      value: 'All done',
      label: '6 tasks today',
      isWord: true,
      spoken: 'All 6 tasks done today',
    });
  });

  it('does not say "all 1 tasks"', () => {
    const figure = heroTaskFigure(0, 1);
    expect(figure.label).toBe('1 task today');
    expect(figure.spoken).toBe('The 1 task for today is done');
  });

  it('tells an empty day apart from a finished one', () => {
    expect(heroTaskFigure(0, 0)).toEqual({
      value: 'Nothing due',
      label: 'Today',
      isWord: true,
      spoken: 'Nothing due today',
    });
  });
});
