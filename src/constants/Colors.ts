/**
 * Color palette for the app
 * Supports light and dark mode
 */

const tintColorLight = '#0a7ea4';
const tintColorDark = '#4ECDC4'; // Teal color for better visibility in dark mode

export const Colors = {
  light: {
    text: '#11181C',
    background: '#F5F5F5',
    card: '#FFFFFF',
    tint: tintColorLight,
    icon: '#687076',
    tabIconDefault: '#687076',
    tabIconSelected: tintColorLight,
    border: '#E0E0E0',
    success: '#4CAF50',
    warning: '#FF9800',
    error: '#FF6B6B',
  },
  dark: {
    text: '#ECEDEE',
    background: '#151718',
    card: '#1E2022',
    tint: tintColorDark,
    icon: '#9BA1A6',
    tabIconDefault: '#9BA1A6',
    tabIconSelected: tintColorDark,
    border: '#2E3235',
    success: '#4CAF50',
    warning: '#FF9800',
    error: '#FF6B6B',
  },
};
