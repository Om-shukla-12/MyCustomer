export type ColorScheme = 'light' | 'dark';

export interface ThemeColors {
  bg: string;
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  tint: string;
  accent: string;
  accentSolidText: string;
  accentBg: string;
  whatsapp: string;
  whatsappBg: string;
  warning: string;
  warningBg: string;
  danger: string;
  dangerBg: string;
  dangerBorder: string;
  scrim: string;
  focusRing: string;
  shadow: string;
  tabIconDefault: string;
  tabIconSelected: string;
}

const light: ThemeColors = {
  bg: '#f4f2ec',
  background: '#f4f2ec',
  surface: '#ffffff',
  surfaceAlt: '#ece9e1',
  border: '#dcd8ce',
  text: '#14161a',
  textSecondary: '#504f4a',
  textMuted: '#66645e',
  tint: '#15528f',
  accent: '#15528f',
  accentSolidText: '#ffffff',
  accentBg: '#e3effa',
  whatsapp: '#15733c',
  whatsappBg: '#e2f4ea',
  warning: '#945310',
  warningBg: '#fdf1e1',
  danger: '#9e2525',
  dangerBg: '#fbe9e9',
  dangerBorder: 'rgba(158, 37, 37, 0.28)',
  scrim: 'rgba(20, 22, 26, 0.38)',
  focusRing: 'rgba(21, 82, 143, 0.22)',
  shadow: '#14161a',
  tabIconDefault: '#66645e',
  tabIconSelected: '#15528f',
};

const dark: ThemeColors = {
  bg: '#121417',
  background: '#121417',
  surface: '#1c1f24',
  surfaceAlt: '#252930',
  border: '#30343c',
  text: '#f1f0eb',
  textSecondary: '#b4b2a9',
  textMuted: '#8f908a',
  tint: '#7cb2eb',
  accent: '#7cb2eb',
  accentSolidText: '#0d1824',
  accentBg: '#10355a',
  whatsapp: '#5fd38a',
  whatsappBg: '#103821',
  warning: '#f0b95f',
  warningBg: '#3b2c12',
  danger: '#f29b9b',
  dangerBg: '#451919',
  dangerBorder: 'rgba(242, 155, 155, 0.32)',
  scrim: 'rgba(0, 0, 0, 0.62)',
  focusRing: 'rgba(124, 178, 235, 0.28)',
  shadow: '#000000',
  tabIconDefault: '#858680',
  tabIconSelected: '#7cb2eb',
};

const Colors: Record<ColorScheme, ThemeColors> = {
  light,
  dark,
};

export default Colors;
