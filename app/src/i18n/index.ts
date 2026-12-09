import en from './en.json';

export type TextKey = keyof typeof en;

export function t(key: TextKey, values: Record<string, string> = {}): string {
  return en[key].replace(/\{(\w+)\}/g, (whole, name) => values[name] ?? whole);
}

/** For codes that come from the server or the base unit: undefined when en.json doesn't have a text. */
export const lookup = (key: string): string | undefined => (en as Record<string, string>)[key];
