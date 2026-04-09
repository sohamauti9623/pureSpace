// PureSpace AI - Shadow Sovereign Dark Theme with Teal Accents
export const theme = {
  colors: {
    // Primary teal accent
    primary: '#006769',
    primaryLight: '#008B8B',
    primaryDark: '#004D4D',
    
    // Background colors (Shadow Sovereign)
    background: '#0a0a0a',
    surface: '#141414',
    surfaceLight: '#1a1a1a',
    surfaceLighter: '#242424',
    
    // Text colors
    text: '#ffffff',
    textSecondary: '#a0a0a0',
    textMuted: '#666666',
    
    // Status colors
    success: '#10b981',
    warning: '#f59e0b',
    error: '#ef4444',
    
    // Border colors
    border: '#2a2a2a',
    borderLight: '#3a3a3a',
    
    // Overlay
    overlay: 'rgba(0, 0, 0, 0.7)',
  },
  
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
  },
  
  borderRadius: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    full: 9999,
  },
  
  fontSize: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 18,
    xl: 24,
    xxl: 32,
    xxxl: 40,
  },
  
  fontWeight: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
  },
};

export type Theme = typeof theme;
