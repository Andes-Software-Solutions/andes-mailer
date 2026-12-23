import { ThemePreference } from './theme-preference';

export interface ThemeOption {
  readonly value: ThemePreference;
  readonly label: string;
  /** A Bootstrap Icons class. */
  readonly icon: string;
}

/** The theme choices, wherever a person picks one: the account menu and their profile. */
export const themeOptions: readonly ThemeOption[] = [
  { value: 'light', label: 'Light', icon: 'bi-sun' },
  { value: 'dark', label: 'Dark', icon: 'bi-moon-stars' },
  { value: 'system', label: 'Same as system', icon: 'bi-circle-half' },
];
