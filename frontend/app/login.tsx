import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useAuth } from '../src/context/AuthContext';

const { width } = Dimensions.get('window');

export default function LoginScreen() {
  const router = useRouter();
  const { login, continueAsGuest } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [loadingType, setLoadingType] = useState<'google' | 'guest' | null>(null);

  const handleGoogleLogin = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setIsLoading(true);
      setLoadingType('google');
      await login();
      router.replace('/onboarding');
    } catch (error) {
      console.error('Login failed:', error);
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
      router.replace('/onboarding');
    } catch (error) {
      console.error('Guest mode failed:', error);
    } finally {
      setIsLoading(false);
      setLoadingType(null);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Background decoration */}
      <View style={styles.bgDecoration}>
        <View style={[styles.bgCircle, styles.bgCircle1]} />
        <View style={[styles.bgCircle, styles.bgCircle2]} />
      </View>

      {/* Logo and branding */}
      <Animated.View entering={FadeIn.delay(200)} style={styles.logoSection}>
        <View style={styles.logoContainer}>
          <Ionicons name="camera" size={48} color="#6C63FF" />
        </View>
        <Text style={styles.logoText}>Sweet<Text style={styles.logoAccent}>Snap</Text></Text>
        <Text style={styles.tagline}>Your Intelligent Diabetes Companion</Text>
      </Animated.View>

      {/* Features preview */}
      <Animated.View entering={FadeInDown.delay(400)} style={styles.featuresSection}>
        <FeatureItem icon="camera" text="Snap meals for instant carb estimates" delay={500} />
        <FeatureItem icon="analytics" text="Track your metabolic health trends" delay={600} />
        <FeatureItem icon="chatbubbles" text="AI coach for personalized guidance" delay={700} />
        <FeatureItem icon="trophy" text="Earn rewards with SnapScore™" delay={800} />
      </Animated.View>

      {/* Auth buttons */}
      <Animated.View entering={FadeInUp.delay(600)} style={styles.authSection}>
        <TouchableOpacity
          style={styles.googleButton}
          onPress={handleGoogleLogin}
          disabled={isLoading}
          activeOpacity={0.85}
        >
          {loadingType === 'google' ? (
            <ActivityIndicator color="#FFF" size="small" />
          ) : (
            <>
              <Ionicons name="logo-google" size={20} color="#FFF" />
              <Text style={styles.googleButtonText}>Continue with Google</Text>
            </>
          )}
        </TouchableOpacity>

        <View style={styles.divider}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>or</Text>
          <View style={styles.dividerLine} />
        </View>

        <TouchableOpacity
          style={styles.guestButton}
          onPress={handleGuestMode}
          disabled={isLoading}
          activeOpacity={0.85}
        >
          {loadingType === 'guest' ? (
            <ActivityIndicator color="#6C63FF" size="small" />
          ) : (
            <>
              <Ionicons name="flask" size={20} color="#6C63FF" />
              <Text style={styles.guestButtonText}>Try Demo Mode</Text>
            </>
          )}
        </TouchableOpacity>

        <Text style={styles.demoNote}>
          Explore all features with sample data. No account needed.
        </Text>
      </Animated.View>

      {/* Footer */}
      <Animated.View entering={FadeIn.delay(1000)} style={styles.footer}>
        <Text style={styles.footerText}>
          By continuing, you agree to our Terms of Service and Privacy Policy
        </Text>
      </Animated.View>
    </SafeAreaView>
  );
}

function FeatureItem({ icon, text, delay }: { icon: string; text: string; delay: number }) {
  return (
    <Animated.View entering={FadeInDown.delay(delay)} style={styles.featureItem}>
      <View style={styles.featureIcon}>
        <Ionicons name={icon as any} size={18} color="#6C63FF" />
      </View>
      <Text style={styles.featureText}>{text}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A0F',
    paddingHorizontal: 24,
  },
  bgDecoration: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 400,
  },
  bgCircle: {
    position: 'absolute',
    borderRadius: 999,
  },
  bgCircle1: {
    width: 300,
    height: 300,
    backgroundColor: 'rgba(108, 99, 255, 0.08)',
    top: -100,
    right: -100,
  },
  bgCircle2: {
    width: 200,
    height: 200,
    backgroundColor: 'rgba(156, 136, 255, 0.05)',
    top: 100,
    left: -50,
  },
  logoSection: {
    alignItems: 'center',
    marginTop: 60,
    marginBottom: 40,
  },
  logoContainer: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(108, 99, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    borderWidth: 2,
    borderColor: 'rgba(108, 99, 255, 0.3)',
  },
  logoText: {
    fontSize: 42,
    fontWeight: '800',
    color: '#FFF',
    letterSpacing: -1,
  },
  logoAccent: {
    color: '#6C63FF',
  },
  tagline: {
    fontSize: 14,
    color: '#888',
    marginTop: 8,
    letterSpacing: 1,
  },
  featuresSection: {
    marginBottom: 40,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 12,
  },
  featureIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(108, 99, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureText: {
    fontSize: 14,
    color: '#CCC',
    flex: 1,
  },
  authSection: {
    marginTop: 'auto',
    marginBottom: 20,
  },
  googleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#6C63FF',
    paddingVertical: 16,
    borderRadius: 16,
    marginBottom: 16,
  },
  googleButtonText: {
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
    backgroundColor: '#2A2A2A',
  },
  dividerText: {
    color: '#666',
    paddingHorizontal: 16,
    fontSize: 13,
  },
  guestButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: 'transparent',
    paddingVertical: 16,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#6C63FF',
  },
  guestButtonText: {
    color: '#6C63FF',
    fontSize: 16,
    fontWeight: '600',
  },
  demoNote: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    marginTop: 12,
  },
  footer: {
    paddingVertical: 16,
  },
  footerText: {
    fontSize: 11,
    color: '#555',
    textAlign: 'center',
    lineHeight: 16,
  },
});
