// UI Components Index
export { Card } from './Card';
export { MetricRow } from './MetricRow';
export { SectionHeader } from './SectionHeader';
export { CTAButton } from './CTAButton';
export { ProgressRing } from './ProgressRing';
export { EmptyState } from './EmptyState';
export { Badge } from './Badge';
export { Header } from './Header';

// ============================================
// SWEETSNAP DESIGN SYSTEM v2.0
// WHOOP-Inspired Premium Dark Theme
// ============================================

export const COLORS = {
  // Primary Gradient (Purple-Pink)
  primary: '#8B5CF6',
  primaryDark: '#7C3AED',
  primaryLight: '#A78BFA',
  primaryGlow: 'rgba(139, 92, 246, 0.4)',
  primarySoft: 'rgba(139, 92, 246, 0.15)',
  
  // Accent (Magenta/Pink for gradients)
  accent: '#EC4899',
  accentLight: '#F472B6',
  accentGlow: 'rgba(236, 72, 153, 0.3)',
  
  // Status Colors
  success: '#10B981',
  successGlow: 'rgba(16, 185, 129, 0.3)',
  warning: '#F59E0B',
  warningGlow: 'rgba(245, 158, 11, 0.3)',
  error: '#EF4444',
  errorGlow: 'rgba(239, 68, 68, 0.3)',
  info: '#3B82F6',
  
  // Backgrounds (Deep Navy)
  background: '#0F0F1A',
  surface: '#161625',
  surfaceElevated: '#1E1E32',
  surfaceHighlight: '#252540',
  
  // Cards with Depth
  cardBg: 'rgba(30, 30, 50, 0.8)',
  cardBorder: 'rgba(139, 92, 246, 0.15)',
  cardGlow: 'rgba(139, 92, 246, 0.08)',
  
  // Borders
  border: 'rgba(255, 255, 255, 0.06)',
  borderLight: 'rgba(255, 255, 255, 0.1)',
  borderAccent: 'rgba(139, 92, 246, 0.3)',
  
  // Text
  textPrimary: '#FFFFFF',
  textSecondary: '#A1A1B5',
  textMuted: '#6B6B80',
  textAccent: '#A78BFA',
  
  // Special States
  evening: '#A78BFA',
  eveningGlow: 'rgba(167, 139, 250, 0.3)',
  streak: '#F59E0B',
  streakGlow: 'rgba(245, 158, 11, 0.3)',
  
  // Score Colors
  scoreExcellent: '#10B981',
  scoreGood: '#8B5CF6',
  scoreModerate: '#F59E0B',
  scoreLow: '#EF4444',
  
  // CGM Colors
  cgmInRange: '#10B981',
  cgmHigh: '#F59E0B',
  cgmLow: '#EF4444',
  
  // Chart Colors
  chartPrimary: '#8B5CF6',
  chartSecondary: '#EC4899',
  chartTertiary: '#06B6D4',
  chartGrid: 'rgba(255, 255, 255, 0.05)',
};

// Gradient definitions for use with react-native-svg or LinearGradient
export const GRADIENTS = {
  primary: ['#8B5CF6', '#EC4899'],
  primaryReverse: ['#EC4899', '#8B5CF6'],
  success: ['#10B981', '#059669'],
  warning: ['#F59E0B', '#D97706'],
  evening: ['#A78BFA', '#8B5CF6'],
  card: ['rgba(30, 30, 50, 0.9)', 'rgba(20, 20, 35, 0.95)'],
  scoreRing: ['#8B5CF6', '#EC4899', '#8B5CF6'],
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const RADIUS = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  xxl: 28,
  round: 9999,
};

export const SHADOWS = {
  card: {
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  button: {
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 10,
  },
  glow: {
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 15,
  },
};

export const TYPOGRAPHY = {
  heroLarge: {
    fontSize: 64,
    fontWeight: '800' as const,
    letterSpacing: -2,
  },
  heroMedium: {
    fontSize: 48,
    fontWeight: '700' as const,
    letterSpacing: -1,
  },
  title: {
    fontSize: 28,
    fontWeight: '700' as const,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 20,
    fontWeight: '600' as const,
  },
  body: {
    fontSize: 16,
    fontWeight: '400' as const,
  },
  bodyBold: {
    fontSize: 16,
    fontWeight: '600' as const,
  },
  caption: {
    fontSize: 13,
    fontWeight: '500' as const,
  },
  micro: {
    fontSize: 11,
    fontWeight: '600' as const,
    letterSpacing: 1,
    textTransform: 'uppercase' as const,
  },
};
