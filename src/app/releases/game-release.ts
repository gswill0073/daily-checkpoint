import type { Metascore } from './metascore';

export interface GameRelease {
  id: string;
  title: string;
  url: string;
  date: string;
  platforms: string[];
  image: string;
  metascores?: Metascore[];
}
