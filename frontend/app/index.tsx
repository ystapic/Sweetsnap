import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useUser } from '../src/context/UserContext';
import { useAuth } from '../src/context/AuthContext';
import Animated, { 
  FadeIn, 
  useSharedValue, 
  useAnimatedStyle, 
  withRepeat, 
  withTiming,
  withSequence,
  Easing 
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { COLORS } from '../src/components/ui';

// ========================================
// ANIMATED LOGO RING
// ========================================
const AnimatedLogoRing = ({ size = 120 }: { size?: number }) => {
  const rotation = useSharedValue(0);
  const glowOpacity = useSharedValue(0.3);
  
  useEffect(() => {
    rotation.value = withRepeat(
      withTiming(360, { duration: 4000, easing: Easing.linear }),
      -1,
      false
    );
    glowOpacity.value = withRepeat(
      withSequence(
        withTiming(0.6, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.3, { duration: 1500, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
  }, []);
  
  const rotationStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));
  
  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));

  const strokeWidth = 5;
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;

  return (
    <View style={[ringStyles.container, { width: size, height: size }]}>
      <Animated.View style={[ringStyles.glow, { width: size + 40, height: size + 40 }, glowStyle]} />
      <Animated.View style={rotationStyle}>
        <Svg width={size} height={size}>
          <Defs>
            <LinearGradient id="splashGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor={COLORS.primary} />
              <Stop offset="50%" stopColor={COLORS.accent} />
              <Stop offset="100%" stopColor={COLORS.primary} />
            </LinearGradient>
          </Defs>
          <Circle
            stroke="url(#splashGradient)"
            fill="none"
            cx={size / 2}
            cy={size / 2}
            r={radius}
            strokeWidth={strokeWidth}
            strokeDasharray={`${circumference * 0.3} ${circumference * 0.05}`}
            strokeLinecap="round"
          />
        </Svg>
      </Animated.View>
    </View>
  );
};

const ringStyles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  glow: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: COLORS.primary,
  },
});

// ========================================
// MAIN SPLASH SCREEN
// ========================================
export default function SplashScreen() {
  const router = useRouter();
  const { isLoading: userLoading, isOnboarded, profile } = useUser();
  const { isLoading: authLoading, isAuthenticated, isDemoMode } = useAuth();

  useEffect(() => {
    // Wait for both auth and user context to finish loading
    if (!authLoading && !userLoading) {
      const timer = setTimeout(() => {
        if (!isAuthenticated && !isDemoMode) {
          // Not authenticated, go to login
          router.replace('/login');
        } else if (!isOnboarded || !profile) {
          // Authenticated but not onboarded
          router.replace('/onboarding');
        } else {
          // Fully set up, go to home
          router.replace('/(tabs)/home');
        }
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [authLoading, userLoading, isAuthenticated, isDemoMode, isOnboarded, profile]);

  return (
    <View style={styles.container}>
      {/* Background Decoration */}
      <View style={styles.bgDecoration}>
        <View style={[styles.bgCircle, styles.bgCircle1]} />
        <View style={[styles.bgCircle, styles.bgCircle2]} />
      </View>

      <Animated.View entering={FadeIn.duration(800)} style={styles.content}>
        <AnimatedLogoRing size={120} />
        
        <View style={styles.titleContainer}>
          <Text style={styles.title}>Sweet</Text>
          <Text style={styles.titleAccent}>Snap</Text>
        </View>
        
        <Text style={styles.subtitle}>Your Intelligent Diabetes Companion</Text>
      </Animated.View>
      
      <ActivityIndicator size="large" color={COLORS.primary} style={styles.loader} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: COLORS.background, 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  bgDecoration: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  bgCircle: {
    position: 'absolute',
    borderRadius: 999,
  },
  bgCircle1: {
    width: 400,
    height: 400,
    backgroundColor: COLORS.primaryGlow,
    opacity: 0.12,
    top: -100,
    right: -150,
  },
  bgCircle2: {
    width: 300,
    height: 300,
    backgroundColor: COLORS.accentGlow,
    opacity: 0.08,
    bottom: 100,
    left: -100,
  },
  content: { 
    alignItems: 'center' 
  },
  titleContainer: {
    flexDirection: 'row',
    marginTop: 24,
  },
  title: { 
    fontSize: 52, 
    fontWeight: '800', 
    color: COLORS.textPrimary, 
    letterSpacing: -2 
  },
  titleAccent: { 
    fontSize: 52, 
    fontWeight: '800', 
    color: COLORS.primary, 
    letterSpacing: -2,
  },
  subtitle: { 
    fontSize: 14, 
    color: COLORS.textMuted, 
    marginTop: 12, 
    letterSpacing: 1, 
  },
  loader: { 
    position: 'absolute', 
    bottom: 100 
  },
});
