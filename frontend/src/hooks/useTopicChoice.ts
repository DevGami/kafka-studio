import { useState } from 'react';
import type { TopicInfo } from '../lib/log';

/** The topic picked in a form, falling back to the first one when it has been deleted. */
export function useTopicChoice(topics: TopicInfo[]) {
  const [choice, setChoice] = useState('');
  const current = topics.some((t) => t.name === choice) ? choice : topics[0]?.name ?? '';
  return [current, setChoice] as const;
}
