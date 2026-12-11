export type MetascoreStatus =
  | 'available'
  | 'no-matching-scores'
  | 'missing-key'
  | 'access-rejected'
  | 'rate-limited'
  | 'timed-out'
  | 'provider-unavailable';
