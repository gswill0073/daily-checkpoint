export const TOPICS = ['gaming', 'coding', 'ai'] as const;

export type Topic = typeof TOPICS[number];
