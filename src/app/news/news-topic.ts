export const NEWS_TOPICS = ['tech', 'movies', 'anime'] as const;

export type NewsTopic = typeof NEWS_TOPICS[number];
