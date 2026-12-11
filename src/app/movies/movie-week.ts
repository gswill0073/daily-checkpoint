import type { MovieRelease } from './movie-release';

export interface MovieWeek {
  start: string;
  end: string;
  theaters: MovieRelease[];
  streaming: MovieRelease[];
  unavailableSources: string[];
}
