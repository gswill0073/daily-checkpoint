import type { Topic } from './topic';

export const TOPIC_LABELS = {
  gaming: { text: 'Gaming', icon: 'game' },
  coding: { text: 'Java & Angular', icon: 'code' },
  ai: { text: 'AI', icon: 'spark' }
} satisfies Record<Topic, { text: string; icon: string }>;
