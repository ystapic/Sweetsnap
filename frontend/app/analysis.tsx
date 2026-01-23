import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  Image,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  withDelay,
} from 'react-native-reanimated';
import axios from 'axios';

const { width } = Dimensions.get('window');
const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

const ANALYSIS_STEPS = [
  { icon: 'search', text: 'Identifying foods...', color: '#6C63FF' },
  { icon: 'resize', text: 'Estimating portions...', color: '#4CAF50' },
  { icon: 'calculator', text: 'Calculating carbs...', color: '#FF9800' },
  { icon: 'medical', text: 'Calculating insulin...', color: '#E91E63' },
];

export default function AnalysisScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ imageBase64?: string; isExample?: string }>();
  const [currentStep, setCurrentStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const pulseScale = useSharedValue(1);
  const hasStarted = useRef(false);

  useEffect(() => {
    // Start pulse animation
    pulseScale.value = withRepeat(
      withSequence(
        withTiming(1.1, { duration: 500 }),
        withTiming(1, { duration: 500 })
      ),
      -1,
      true
    );

    if (!hasStarted.current) {
      hasStarted.current = true;
      startAnalysis();
    }
  }, []);

  const startAnalysis = async () => {
    try {
      // Step through animation
      for (let i = 0; i < ANALYSIS_STEPS.length; i++) {
        setCurrentStep(i);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        await new Promise((resolve) => setTimeout(resolve, 500));
      }

      let result;

      if (params.isExample === 'true') {
        // Use example meal endpoint
        const response = await axios.get(`${API_URL}/api/example-meal`);
        result = response.data;
      } else if (params.imageBase64) {
        // Analyze the captured image
        const response = await axios.post(`${API_URL}/api/analyze-meal`, {
          image_base64: params.imageBase64,
          current_glucose: null,
        });
        result = response.data;
      } else {
        throw new Error('No image provided');
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      // Navigate to results
      router.replace({
        pathname: '/results',
        params: {
          analysisData: JSON.stringify(result),
          imageBase64: params.imageBase64 || '',
          isExample: params.isExample || 'false',
        },
      });
    } catch (err: any) {
      console.error('Analysis error:', err);
      setError(err.message || 'Failed to analyze meal');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  };

  const animatedPulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
  }));

  if (error) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={80} color="#F44336" />
          <Text style={styles.errorTitle}>Analysis Failed</Text>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        {/* Animated icon */}
        <Animated.View entering={FadeIn} style={[styles.iconContainer, animatedPulseStyle]}>
          <Ionicons
            name={ANALYSIS_STEPS[currentStep].icon as any}
            size={64}
            color={ANALYSIS_STEPS[currentStep].color}
          />
        </Animated.View>

        {/* Current step text */}
        <Animated.Text
          key={currentStep}
          entering={FadeInDown}
          style={styles.stepText}
        >
          {ANALYSIS_STEPS[currentStep].text}
        </Animated.Text>

        {/* Progress dots */}
        <View style={styles.progressContainer}>
          {ANALYSIS_STEPS.map((_, index) => (
            <View
              key={index}
              style={[
                styles.progressDot,
                index <= currentStep && styles.progressDotActive,
                index === currentStep && { backgroundColor: ANALYSIS_STEPS[currentStep].color },
              ]}
            />
          ))}
        </View>

        {/* Image preview (if not example) */}
        {params.imageBase64 && (
          <Animated.View entering={FadeIn.delay(200)} style={styles.imagePreview}>
            <Image
              source={{ uri: `data:image/jpeg;base64,${params.imageBase64}` }}
              style={styles.previewImage}
              resizeMode="cover"
            />
          </Animated.View>
        )}

        {params.isExample === 'true' && (
          <Animated.View entering={FadeIn.delay(200)} style={styles.exampleBadge}>
            <Ionicons name="restaurant" size={20} color="#6C63FF" />
            <Text style={styles.exampleText}>Example Meal</Text>
          </Animated.View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  iconContainer: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: '#1A1A1A',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 32,
  },
  stepText: {
    fontSize: 24,
    fontWeight: '600',
    color: '#FFF',
    textAlign: 'center',
    marginBottom: 24,
  },
  progressContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 40,
  },
  progressDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#333',
  },
  progressDotActive: {
    backgroundColor: '#6C63FF',
  },
  imagePreview: {
    width: width - 100,
    height: 200,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#333',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  exampleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
  },
  exampleText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '500',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFF',
    marginTop: 24,
    marginBottom: 12,
  },
  errorText: {
    fontSize: 16,
    color: '#888',
    textAlign: 'center',
  },
});
