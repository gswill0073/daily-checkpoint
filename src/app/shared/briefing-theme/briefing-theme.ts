import type { NewsTopic } from '../../news/news-topic';
import type { Topic } from '../../briefing/stories/topic';

export type BriefingTheme = Topic | NewsTopic;

const TITLE_THEMES = ['gaming', 'anime', 'coding'] as const satisfies readonly BriefingTheme[];
export type TitleTheme = typeof TITLE_THEMES[number];

export function pickTitleTheme(previous?: TitleTheme): TitleTheme {
  const options = TITLE_THEMES.filter(theme => theme !== previous);
  return options[Math.floor(Math.random() * options.length)]!;
}
