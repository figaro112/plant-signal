import { Appearance } from 'react-native';

import { load, save } from './storage';

const KEY = 'appearance';

export const appearances = ['auto', 'light', 'dark'] as const;
/** auto = like the phone */
export type AppearanceChoice = (typeof appearances)[number];

export function savedAppearance(): AppearanceChoice {
  const saved = load(KEY);
  return appearances.find((choice) => choice === saved) ?? 'auto';
}

// useColorScheme, and with it every colour in the app, follows this.
export const applyAppearance = (choice: AppearanceChoice) => Appearance.setColorScheme(choice === 'auto' ? 'unspecified' : choice);

export function saveAppearance(choice: AppearanceChoice) {
  save(KEY, choice);
  applyAppearance(choice);
}
