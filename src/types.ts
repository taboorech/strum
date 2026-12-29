// Shared types of the app.

/** How an answer button looks. */
export type OptionState = 'waiting' | 'correct' | 'wrong' | 'dimmed';

/** Which screen is shown. */
export type Screen =
  | { name: 'map' }
  | { name: 'lesson'; lessonId: string }
  | { name: 'review' }
  | { name: 'workshop' }
  | { name: 'reference' }
  | { name: 'settings' };
