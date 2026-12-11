import type { Metascore } from './metascore';

export interface GameRelease {
  id: string;
  title: string;
  url: string;
  date: string;
  platforms: string[];
  image: string;
  kind?: 'expansion';
  isFree?: boolean;
  // An empty array means RAWG was checked and had no score.
  metascores?: Metascore[];
  gameInformerScore?: number;
}
