import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
  Platform,
  TextInput,
  KeyboardAvoidingView,
  ScrollView,
  Alert,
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
const LogoRing = ({ size = 80 }: { size?: number }) => {
  const rotation = useSharedValue(0);
  const glowOpacity = useSharedValue(0.3);
  
  useEffect(() => {
    rotation.value = withRepeat(
      withTiming(360, { duration: 8000, easing: Easing.linear }), -1, false
    );
    glowOpacity.value = withRepeat(
      withSequence(
        withTiming(0.6, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.3, { duration: 2000, easing: Easing.inOut(Easing.ease) })
      ), -1, false
    );
  }, []);
  
  const rotationStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: glowOpacity.value }));

  const strokeWidth = 3;
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;

  return (
    <View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }]}>
      <Animated.View style={[{ position: 'absolute', width: size + 20, height: size + 20, borderRadius: 999, backgroundColor: COLORS.primary }, glowStyle]} />
      <Animated.View style={rotationStyle}>
        <Svg width={size} height={size}>
          <Defs>
            <LinearGradient id="logoGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor={COLORS.primary} />
              <Stop offset="50%" stopColor={COLORS.accent} />
              <Stop offset="100%" stopColor={COLORS.primary} />
            </LinearGradient>
          </Defs>
          <Circle stroke="url(#logoGradient)" fill="none" cx={size / 2} cy={size / 2} r={radius}
            strokeWidth={strokeWidth} strokeDasharray={`${circumference * 0.25} ${circumference * 0.05}`} strokeLinecap="round" />
        </Svg>
      </Animated.View>
      <View style={{ position: 'absolute', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="camera" size={32} color={COLORS.primary} />
      </View>
    </View>
  );
};

// ========================================
// MAIN LOGIN SCREEN
// ========================================
export default function LoginScreen() {
  const router = useRouter();
  const { login, loginWithEmail, signupWithEmail, continueAsGuest, checkProfile } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [loadingType, setLoadingType] = useState<string | null>(null);
  const [mode, setMode] = useState<'main' | 'login' | 'signup'>('main');
  
  // Form fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const navigateAfterLogin = async () => {
    try {
      const hasExistingProfile = await checkProfile();
      if (hasExistingProfile) {
        router.replace('/(tabs)/home');
      } else {
        router.replace('/onboarding');
      }
    } catch {
      router.replace('/onboarding');
    }
  };

  const handleEmailLogin = async () => {
    if (!email || !password) { setError('Please fill in all fields'); return; }
    setError('');
    setIsLoading(true);
    setLoadingType('email');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    const result = await loginWithEmail(email, password);
    if (result.success) {
      await navigateAfterLogin();
    } else {
      setError(result.error || 'Login failed');
    }
    setIsLoading(false);
    setLoadingType(null);
  };

  const handleEmailSignup = async () => {
    if (!email || !password || !name) { setError('Please fill in all fields'); return; }
    if (password.length < 6) { setError('Password must be at least 6 characters'); return; }
    setError('');
    setIsLoading(true);
    setLoadingType('signup');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    const result = await signupWithEmail(email, password, name);
    if (result.success) {
      await navigateAfterLogin();
    } else {
      setError(result.error || 'Signup failed');
    }
    setIsLoading(false);
    setLoadingType(null);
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
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
      console.log('Apple Sign-In successful:', credential.user);
      await navigateAfterLogin();
    } catch (error: any) {
      if (error.code !== 'ERR_REQUEST_CANCELED') {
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

  // ========================================
  // EMAIL LOGIN / SIGNUP FORM
  // ========================================
  if (mode === 'login' || mode === 'signup') {
    const isSignup = mode === 'signup';
    return (
      <SafeAreaView style={styles.container}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.formContainer} keyboardShouldPersistTaps="handled">
            {/* Back button */}
            <TouchableOpacity style={styles.backBtn} onPress={() => { setMode('main'); setError(''); }}>
              <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
            </TouchableOpacity>

            <Animated.View entering={FadeIn} style={styles.formHeader}>
              <LogoRing size={60} />
              <Text style={styles.formTitle}>{isSignup ? 'Create Account' : 'Welcome Back'}</Text>
              <Text style={styles.formSubtitle}>
                {isSignup ? 'Start tracking your meals' : 'Sign in to your account'}
              </Text>
            </Animated.View>

            {/* Error */}
            {error ? (
              <Animated.View entering={FadeInDown} style={styles.errorBox}>
                <Ionicons name="alert-circle" size={18} color={COLORS.error} />
                <Text style={styles.errorText}>{error}</Text>
              </Animated.View>
            ) : null}

            {/* Name (signup only) */}
            {isSignup && (
              <Animated.View entering={FadeInDown.delay(100)} style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Full Name</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons name="person-outline" size={20} color={COLORS.textMuted} />
                  <TextInput
                    style={styles.input}
                    placeholder="Your name"
                    placeholderTextColor={COLORS.textMuted}
                    value={name}
                    onChangeText={setName}
                    autoCapitalize="words"
                  />
                </View>
              </Animated.View>
            )}

            {/* Email */}
            <Animated.View entering={FadeInDown.delay(isSignup ? 200 : 100)} style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Email</Text>
              <View style={styles.inputWrapper}>
                <Ionicons name="mail-outline" size={20} color={COLORS.textMuted} />
                <TextInput
                  style={styles.input}
                  placeholder="your@email.com"
                  placeholderTextColor={COLORS.textMuted}
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                />
              </View>
            </Animated.View>

            {/* Password */}
            <Animated.View entering={FadeInDown.delay(isSignup ? 300 : 200)} style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Password</Text>
              <View style={styles.inputWrapper}>
                <Ionicons name="lock-closed-outline" size={20} color={COLORS.textMuted} />
                <TextInput
                  style={styles.input}
                  placeholder={isSignup ? 'Min 6 characters' : 'Your password'}
                  placeholderTextColor={COLORS.textMuted}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                  <Ionicons name={showPassword ? 'eye-off' : 'eye'} size={20} color={COLORS.textMuted} />
                </TouchableOpacity>
              </View>
            </Animated.View>

            {/* Submit Button */}
            <Animated.View entering={FadeInDown.delay(isSignup ? 400 : 300)}>
              <TouchableOpacity
                style={styles.submitBtn}
                onPress={isSignup ? handleEmailSignup : handleEmailLogin}
                disabled={isLoading}
              >
                {isLoading ? (
                  <ActivityIndicator color="#FFF" size="small" />
                ) : (
                  <Text style={styles.submitBtnText}>{isSignup ? 'Create Account' : 'Sign In'}</Text>
                )}
              </TouchableOpacity>
            </Animated.View>

            {/* Toggle */}
            <TouchableOpacity style={styles.toggleMode} onPress={() => { setMode(isSignup ? 'login' : 'signup'); setError(''); }}>
              <Text style={styles.toggleText}>
                {isSignup ? 'Already have an account? ' : "Don't have an account? "}
                <Text style={styles.toggleLink}>{isSignup ? 'Sign In' : 'Sign Up'}</Text>
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // ========================================
  // MAIN LOGIN SCREEN
  // ========================================
  return (
    <SafeAreaView style={styles.container}>
      {/* Logo */}
      <Animated.View entering={FadeIn.delay(100).duration(800)} style={styles.logoSection}>
        <LogoRing size={90} />
        <View style={styles.logoTextContainer}>
          <Text style={styles.logoText}>Sweet</Text>
          <Text style={styles.logoAccent}>Snap</Text>
        </View>
        <Text style={styles.tagline}>Your Personal Metabolism Companion</Text>
      </Animated.View>

      {/* Features */}
      <Animated.View entering={FadeInDown.delay(300)} style={styles.featuresSection}>
        {[
          { icon: 'camera', text: 'Snap meals for USDA-backed carb estimates' },
          { icon: 'analytics', text: 'AI-powered food detection' },
          { icon: 'medical', text: 'Personalized insulin ranges' },
          { icon: 'shield-checkmark', text: 'Your data, your control' },
        ].map((f, i) => (
          <Animated.View key={i} entering={FadeInDown.delay(400 + i * 80)} style={styles.featureRow}>
            <View style={styles.featureIcon}>
              <Ionicons name={f.icon as any} size={18} color={COLORS.primary} />
            </View>
            <Text style={styles.featureText}>{f.text}</Text>
          </Animated.View>
        ))}
      </Animated.View>

      {/* Auth Buttons */}
      <Animated.View entering={FadeInUp.delay(600)} style={styles.authSection}>
        {/* Email Sign Up */}
        <TouchableOpacity style={styles.primaryButton} onPress={() => setMode('signup')} disabled={isLoading}>
          <Ionicons name="mail" size={20} color="#FFF" />
          <Text style={styles.primaryButtonText}>Create Account</Text>
        </TouchableOpacity>

        {/* Email Sign In */}
        <TouchableOpacity style={styles.secondaryButton} onPress={() => setMode('login')} disabled={isLoading}>
          <Text style={styles.secondaryButtonText}>I already have an account</Text>
        </TouchableOpacity>

        {/* Divider */}
        <View style={styles.divider}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>or continue with</Text>
          <View style={styles.dividerLine} />
        </View>

        {/* Social Buttons Row */}
        <View style={styles.socialRow}>
          {/* Google */}
          <TouchableOpacity style={styles.socialButton} onPress={handleGoogleLogin} disabled={isLoading}>
            {loadingType === 'google' ? (
              <ActivityIndicator color={COLORS.primary} size="small" />
            ) : (
              <Ionicons name="logo-google" size={22} color="#FFF" />
            )}
          </TouchableOpacity>

          {/* Apple (iOS only) */}
          {Platform.OS === 'ios' && (
            <TouchableOpacity style={styles.socialButton} onPress={handleAppleLogin} disabled={isLoading}>
              {loadingType === 'apple' ? (
                <ActivityIndicator color={COLORS.primary} size="small" />
              ) : (
                <Ionicons name="logo-apple" size={22} color="#FFF" />
              )}
            </TouchableOpacity>
          )}
        </View>

        {/* Demo Mode */}
        <TouchableOpacity style={styles.demoButton} onPress={handleGuestMode} disabled={isLoading}>
          {loadingType === 'guest' ? (
            <ActivityIndicator color={COLORS.primary} size="small" />
          ) : (
            <>
              <Ionicons name="flask" size={18} color={COLORS.primary} />
              <Text style={styles.demoButtonText}>Try Demo Mode</Text>
            </>
          )}
        </TouchableOpacity>
      </Animated.View>

      {/* Footer */}
      <Animated.View entering={FadeIn.delay(900)} style={styles.footer}>
        <Text style={styles.footerText}>By continuing, you agree to our Terms of Service and Privacy Policy</Text>
      </Animated.View>
    </SafeAreaView>
  );
}

// ========================================
// STYLES
// ========================================
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background, paddingHorizontal: SPACING.lg },

  // Logo
  logoSection: { alignItems: 'center', marginTop: 40, marginBottom: 24 },
  logoTextContainer: { flexDirection: 'row', marginTop: 16 },
  logoText: { fontSize: 36, fontWeight: '800', color: COLORS.textPrimary, letterSpacing: -1 },
  logoAccent: { fontSize: 36, fontWeight: '800', color: COLORS.primary, letterSpacing: -1 },
  tagline: { fontSize: 13, color: COLORS.textMuted, marginTop: 8 },

  // Features
  featuresSection: { marginBottom: 20 },
  featureRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 12 },
  featureIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: COLORS.primarySoft, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COLORS.cardBorder },
  featureText: { fontSize: 13, color: COLORS.textSecondary, flex: 1 },

  // Auth Section
  authSection: { marginTop: 'auto', marginBottom: 8 },
  primaryButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: COLORS.primary, paddingVertical: 15, borderRadius: RADIUS.lg, marginBottom: 10 },
  primaryButtonText: { color: '#FFF', fontSize: 16, fontWeight: '600' },
  secondaryButton: { alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: RADIUS.lg, marginBottom: 12, borderWidth: 1.5, borderColor: COLORS.borderLight },
  secondaryButtonText: { color: COLORS.textSecondary, fontSize: 15, fontWeight: '500' },

  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: 12 },
  dividerLine: { flex: 1, height: 1, backgroundColor: COLORS.border },
  dividerText: { color: COLORS.textMuted, paddingHorizontal: 12, fontSize: 12 },

  socialRow: { flexDirection: 'row', justifyContent: 'center', gap: 16, marginBottom: 12 },
  socialButton: { width: 56, height: 56, borderRadius: 16, backgroundColor: COLORS.surfaceElevated, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COLORS.borderLight },

  demoButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12 },
  demoButtonText: { color: COLORS.primary, fontSize: 14, fontWeight: '500' },

  // Footer
  footer: { paddingVertical: 12 },
  footerText: { fontSize: 11, color: COLORS.textMuted, textAlign: 'center', lineHeight: 16 },

  // Form Styles
  formContainer: { flexGrow: 1, padding: 4, justifyContent: 'center' },
  backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.surfaceElevated, justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  formHeader: { alignItems: 'center', marginBottom: 28 },
  formTitle: { fontSize: 28, fontWeight: '700', color: COLORS.textPrimary, marginTop: 16 },
  formSubtitle: { fontSize: 14, color: COLORS.textMuted, marginTop: 6 },

  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COLORS.errorGlow, borderRadius: 12, padding: 12, marginBottom: 16 },
  errorText: { color: COLORS.error, fontSize: 13, flex: 1 },

  inputGroup: { marginBottom: 16 },
  inputLabel: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 6 },
  inputWrapper: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: COLORS.surfaceElevated, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 14, borderWidth: 1, borderColor: COLORS.borderLight },
  input: { flex: 1, fontSize: 16, color: COLORS.textPrimary },

  submitBtn: { backgroundColor: COLORS.primary, paddingVertical: 16, borderRadius: RADIUS.lg, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  submitBtnText: { color: '#FFF', fontSize: 17, fontWeight: '600' },

  toggleMode: { alignItems: 'center', marginTop: 20 },
  toggleText: { fontSize: 14, color: COLORS.textMuted },
  toggleLink: { color: COLORS.primary, fontWeight: '600' },
});
