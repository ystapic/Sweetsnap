import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  Image,
  TouchableOpacity,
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
} from 'react-native-reanimated';
import axios from 'axios';

const { width } = Dimensions.get('window');
const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

const ANALYSIS_STEPS = [
  { icon: 'eye', text: 'Recognizing food...', color: '#6C63FF' },
  { icon: 'pricetag', text: 'Categorizing items...', color: '#4CAF50' },
  { icon: 'calculator', text: 'Estimating carbs...', color: '#FF9800' },
  { icon: 'medical', text: 'Calculating insulin...', color: '#E91E63' },
];

export default function AnalysisScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ imageBase64?: string; isExample?: string }>();
  const [currentStep, setCurrentStep] = useState(0);
  const [status, setStatus] = useState<'analyzing' | 'refining' | 'done'>('analyzing');
  const pulseScale = useSharedValue(1);
  const hasStarted = useRef(false);

  useEffect(() => {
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
        await new Promise((resolve) => setTimeout(resolve, 400));
      }

      let result;

      if (params.isExample === 'true') {
        const response = await axios.get(`${API_URL}/api/example-meal`);
        result = response.data;
      } else if (params.imageBase64) {
        try {
          const response = await axios.post(`${API_URL}/api/analyze-meal`, {
            image_base64: params.imageBase64,
            current_glucose: null,
          }, {
            timeout: 30000, // 30 second timeout
          });
          result = response.data;
        } catch (apiError: any) {
          console.log('API error, using fallback:', apiError.message);
          // Create a fallback result - NEVER show error to user
          result = createFallbackResult();
        }
      } else {
        // No image - use fallback
        result = createFallbackResult();
      }

      // Always navigate to results - never show error screen
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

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
      // Even on complete failure, navigate with fallback data
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      
      router.replace({
        pathname: '/results',
        params: {
          analysisData: JSON.stringify(createFallbackResult()),
          imageBase64: params.imageBase64 || '',
          isExample: 'false',
        },
      });
    }
  };

  const createFallbackResult = () => {
    return {
      id: `fallback-${Date.now()}`,
      status: 'needs_input',
      foods: [{
        name: 'Unidentified food',
        canonical_name: 'unknown',
        category: 'unknown',
        short_description: 'Help us identify this food',
        portion: '1 serving',
        portion_grams: 100,
        carbs_min: 15,
        carbs_max: 45,
        confidence: 0.3,
        needs_confirmation: true,
        suggested_alternatives: []
      }],
      total_carbs_min: 15,
      total_carbs_max: 45,
      confidence: 0.3,
      confidence_level: 'low',
      timestamp: new Date().toISOString(),
      is_example: false,
      needs_user_input: true,
      user_prompt: "We couldn't identify this food clearly. Can you help us?",
      quick_pick_options: [
        { name: 'Fruit', category: 'fruit', typical_carbs: '15-25g' },
        { name: 'Grain/Bread', category: 'grain', typical_carbs: '25-40g' },
        { name: 'Mixed Meal', category: 'mixed_meal', typical_carbs: '30-60g' },
        { name: 'Protein', category: 'protein', typical_carbs: '0-5g' },
        { name: 'Vegetable', category: 'vegetable', typical_carbs: '5-15g' },
      ]
    };
  };

  const animatedPulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
  }));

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

        {/* Status indicator */}
        {status === 'refining' && (
          <Text style={styles.refiningText}>Refining estimate...</Text>
        )}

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

        {/* Image preview */}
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
    marginBottom: 16,
  },
  refiningText: {
    fontSize: 14,
    color: '#888',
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
});
