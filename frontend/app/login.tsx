import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as AppleAuthentication from 'expo-apple-authentication';
import Animated, { 
  FadeIn, 
  FadeInDown, 
  FadeInUp,
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  Easing
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useAuth } from '../src/context/AuthContext';
import { COLORS, RADIUS, SPACING } from '../src/components/ui';

const { width, height } = Dimensions.get('window');

// ========================================
// ANIMATED LOGO RING
// ========================================
const LogoRing = ({ size = 100 }: { size?: number }) => {
  const rotation = useSharedValue(0);
  const glowOpacity = useSharedValue(0.3);
  
  useEffect(() => {
    rotation.value = withRepeat(
      withTiming(360, { duration: 8000, easing: Easing.linear }),
      -1,
      false
    );
    glowOpacity.value = withRepeat(
      withSequence(
        withTiming(0.6, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.3, { duration: 2000, easing: Easing.inOut(Easing.ease) })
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

  const strokeWidth = 4;
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;

  return (
    <View style={[logoRingStyles.container, { width: size, height: size }]}>
      <Animated.View style={[logoRingStyles.glow, { width: size + 30, height: size + 30 }, glowStyle]} />
      <Animated.View style={rotationStyle}>
        <Svg width={size} height={size}>
          <Defs>
            <LinearGradient id="logoGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor={COLORS.primary} />
              <Stop offset="50%" stopColor={COLORS.accent} />
              <Stop offset="100%" stopColor={COLORS.primary} />
            </LinearGradient>
          </Defs>
          <Circle
            stroke="url(#logoGradient)"
            fill="none"
            cx={size / 2}
            cy={size / 2}
            r={radius}
            strokeWidth={strokeWidth}
            strokeDasharray={`${circumference * 0.25} ${circumference * 0.05}`}
            strokeLinecap="round"
          />
        </Svg>
      </Animated.View>
      <View style={logoRingStyles.iconContainer}>
        <Ionicons name="camera" size={40} color={COLORS.primary} />
      </View>
    </View>
  );
};

const logoRingStyles = StyleSheet.create({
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
  iconContainer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

// ========================================
// FEATURE ITEM
// ========================================
function FeatureItem({ icon, text, delay }: { icon: string; text: string; delay: number }) {
  return (
    <Animated.View entering={FadeInDown.delay(delay).duration(500)} style={featureStyles.container}>
      <View style={featureStyles.iconBg}>
        <Ionicons name={icon as any} size={18} color={COLORS.primary} />
      </View>
      <Text style={featureStyles.text}>{text}</Text>
    </Animated.View>
  );
}

const featureStyles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 14,
  },
  iconBg: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  text: {
    fontSize: 14,
    color: COLORS.textSecondary,
    flex: 1,
    lineHeight: 20,
  },
});

// ========================================
// MAIN LOGIN SCREEN
// ========================================
export default function LoginScreen() {
  const router = useRouter();
  const { login, continueAsGuest } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [loadingType, setLoadingType] = useState<'google' | 'apple' | 'guest' | null>(null);

  // Check if user has a profile already (existing user = skip onboarding)
  const navigateAfterLogin = async () => {
    try {
      const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';
      const response = await fetch(`${API_URL}/api/profile`);
      const profile = await response.json();
      
      if (profile && profile.insulin_to_carb_ratio) {
        // Existing user with completed profile → go to home
        router.replace('/(tabs)/home');
      } else {
        // New user or incomplete profile → go to onboarding
        router.replace('/onboarding');
      }
    } catch (error) {
      // If profile check fails, default to onboarding
      router.replace('/onboarding');
    }
  };

  const handleGoogleLogin = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setIsLoading(true);
      setLoadingType('google');
      await login();
      await navigateAfterLogin();
    } catch (error) {
      console.error('Login failed:', error);
    } finally {
      setIsLoading(false);
      setLoadingType(null);
    }
  };

  const handleAppleLogin = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setIsLoading(true);
      setLoadingType('apple');
      
      // Real Apple Sign-In
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
      
      // Successfully authenticated
      console.log('Apple Sign-In successful:', credential.user);
      await navigateAfterLogin();
    } catch (error: any) {
      if (error.code === 'ERR_REQUEST_CANCELED') {
        // User canceled the sign-in flow
        console.log('User canceled Apple Sign-In');
      } else {
        console.error('Apple login failed:', error);
      }
    } finally {
      setIsLoading(false);
      setLoadingType(null);
    }
  };

  const handleGuestMode = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setIsLoading(true);
      setLoadingType('guest');
      await continueAsGuest();
      await navigateAfterLogin();
    } catch (error) {
      console.error('Guest mode failed:', error);
    } finally {
      setIsLoading(false);
      setLoadingType(null);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Background Decorations */}
      <View style={styles.bgDecoration}>
        <View style={[styles.bgCircle, styles.bgCircle1]} />
        <View style={[styles.bgCircle, styles.bgCircle2]} />
        <View style={[styles.bgCircle, styles.bgCircle3]} />
      </View>

      {/* Logo Section */}
      <Animated.View entering={FadeIn.delay(100).duration(800)} style={styles.logoSection}>
        <LogoRing size={100} />
        <View style={styles.logoTextContainer}>
          <Text style={styles.logoText}>Sweet</Text>
          <Text style={styles.logoAccent}>Snap</Text>
        </View>
        <Text style={styles.tagline}>Your Intelligent Diabetes Companion</Text>
      </Animated.View>

      {/* Features Preview */}
      <Animated.View entering={FadeInDown.delay(300).duration(600)} style={styles.featuresSection}>
        <FeatureItem icon="camera" text="Snap meals for instant carb estimates" delay={400} />
        <FeatureItem icon="analytics" text="Track your metabolic health trends" delay={500} />
        <FeatureItem icon="chatbubbles" text="AI coach for personalized guidance" delay={600} />
        <FeatureItem icon="trophy" text="Earn rewards with SnapScore™" delay={700} />
      </Animated.View>

      {/* Auth Buttons */}
      <Animated.View entering={FadeInUp.delay(600).duration(600)} style={styles.authSection}>
        {/* Google Button */}
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={handleGoogleLogin}
          disabled={isLoading}
          activeOpacity={0.85}
        >
          {loadingType === 'google' ? (
            <ActivityIndicator color="#FFF" size="small" />
          ) : (
            <>
              <Ionicons name="logo-google" size={20} color="#FFF" />
              <Text style={styles.primaryButtonText}>Continue with Google</Text>
            </>
          )}
        </TouchableOpacity>

        {/* Apple Sign-In Button - iOS only */}
        {Platform.OS === 'ios' && (
          <TouchableOpacity
            style={styles.appleButton}
            onPress={handleAppleLogin}
            disabled={isLoading}
            activeOpacity={0.85}
          >
            {loadingType === 'apple' ? (
              <ActivityIndicator color="#FFF" size="small" />
            ) : (
              <>
                <Ionicons name="logo-apple" size={22} color="#FFF" />
                <Text style={styles.appleButtonText}>Continue with Apple</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {/* Divider */}
        <View style={styles.divider}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>or</Text>
          <View style={styles.dividerLine} />
        </View>

        {/* Demo Mode Button */}
        <TouchableOpacity
          style={styles.outlineButton}
          onPress={handleGuestMode}
          disabled={isLoading}
          activeOpacity={0.85}
        >
          {loadingType === 'guest' ? (
            <ActivityIndicator color={COLORS.primary} size="small" />
          ) : (
            <>
              <Ionicons name="flask" size={20} color={COLORS.primary} />
              <Text style={styles.outlineButtonText}>Try Demo Mode</Text>
            </>
          )}
        </TouchableOpacity>

        <Text style={styles.demoNote}>
          Explore all features with sample data. No account needed.
        </Text>
      </Animated.View>

      {/* Footer */}
      <Animated.View entering={FadeIn.delay(900).duration(500)} style={styles.footer}>
        <Text style={styles.footerText}>
          By continuing, you agree to our Terms of Service and Privacy Policy
        </Text>
      </Animated.View>
    </SafeAreaView>
  );
}

// ========================================
// STYLES
// ========================================
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingHorizontal: SPACING.lg,
  },

  // Background
  bgDecoration: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: height * 0.5,
  },
  bgCircle: {
    position: 'absolute',
    borderRadius: 999,
  },
  bgCircle1: {
    width: 350,
    height: 350,
    backgroundColor: COLORS.primaryGlow,
    opacity: 0.15,
    top: -150,
    right: -100,
  },
  bgCircle2: {
    width: 250,
    height: 250,
    backgroundColor: COLORS.accentGlow,
    opacity: 0.1,
    top: 100,
    left: -80,
  },
  bgCircle3: {
    width: 150,
    height: 150,
    backgroundColor: COLORS.primaryGlow,
    opacity: 0.08,
    top: 250,
    right: 50,
  },

  // Logo Section
  logoSection: {
    alignItems: 'center',
    marginTop: 50,
    marginBottom: 36,
  },
  logoTextContainer: {
    flexDirection: 'row',
    marginTop: 20,
  },
  logoText: {
    fontSize: 42,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -1,
  },
  logoAccent: {
    fontSize: 42,
    fontWeight: '800',
    color: COLORS.primary,
    letterSpacing: -1,
  },
  tagline: {
    fontSize: 14,
    color: COLORS.textMuted,
    marginTop: 10,
    letterSpacing: 0.5,
  },

  // Features Section
  featuresSection: {
    marginBottom: 32,
  },

  // Auth Section
  authSection: {
    marginTop: 'auto',
    marginBottom: 16,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: RADIUS.lg,
    marginBottom: 12,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
  },
  primaryButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  appleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: '#000',
    paddingVertical: 16,
    borderRadius: RADIUS.lg,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  appleButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 16,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },
  dividerText: {
    color: COLORS.textMuted,
    paddingHorizontal: 16,
    fontSize: 13,
  },
  outlineButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: 'transparent',
    paddingVertical: 16,
    borderRadius: RADIUS.lg,
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  outlineButtonText: {
    color: COLORS.primary,
    fontSize: 16,
    fontWeight: '600',
  },
  demoNote: {
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 12,
  },

  // Footer
  footer: {
    paddingVertical: 16,
  },
  footerText: {
    fontSize: 11,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 16,
  },
});
