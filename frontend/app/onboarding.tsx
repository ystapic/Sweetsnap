import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Dimensions,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useUser, UserProfile } from '../src/context/UserContext';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInRight, FadeOutLeft, SlideInRight } from 'react-native-reanimated';

const { width } = Dimensions.get('window');

const INSULIN_TYPES = [
  { id: 'humalog', name: 'Humalog', description: 'Insulin lispro' },
  { id: 'novolog', name: 'NovoLog', description: 'Insulin aspart' },
  { id: 'apidra', name: 'Apidra', description: 'Insulin glulisine' },
  { id: 'rapid-acting', name: 'Other Rapid', description: 'Other rapid-acting' },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const { saveProfile, setOnboarded } = useUser();
  const [step, setStep] = useState(0);
  const scrollRef = useRef<ScrollView>(null);

  const [profile, setProfile] = useState<UserProfile>({
    insulin_to_carb_ratio: 10,
    correction_factor: 50,
    target_glucose: 100,
    max_bolus: 15,
    active_insulin_duration: 4,
    insulin_type: 'humalog',
  });

  const steps = [
    { title: 'Welcome', type: 'welcome' },
    { title: 'Disclaimer', type: 'disclaimer' },
    { title: 'Insulin Type', type: 'insulin_type' },
    { title: 'Insulin-to-Carb Ratio', type: 'icr' },
    { title: 'Correction Factor', type: 'isf' },
    { title: 'Target Glucose', type: 'target' },
    { title: 'Safety Settings', type: 'safety' },
  ];

  const handleNext = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (step < steps.length - 1) {
      setStep(step + 1);
    } else {
      // Save profile and complete onboarding
      await saveProfile(profile);
      await setOnboarded(true);
      router.replace('/(tabs)/home');
    }
  };

  const handleBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (step > 0) {
      setStep(step - 1);
    }
  };

  const renderStep = () => {
    const currentStep = steps[step];

    switch (currentStep.type) {
      case 'welcome':
        return (
          <Animated.View entering={FadeInRight} exiting={FadeOutLeft} style={styles.stepContent}>
            <View style={styles.iconContainer}>
              <Ionicons name="nutrition" size={80} color="#6C63FF" />
            </View>
            <Text style={styles.stepTitle}>Welcome to Sweet Snap</Text>
            <Text style={styles.stepDescription}>
              Your smart companion for estimating carbs and insulin doses from meal photos.
            </Text>
            <View style={styles.featureList}>
              <View style={styles.featureItem}>
                <Ionicons name="camera" size={24} color="#6C63FF" />
                <Text style={styles.featureText}>Snap a photo of your meal</Text>
              </View>
              <View style={styles.featureItem}>
                <Ionicons name="calculator" size={24} color="#6C63FF" />
                <Text style={styles.featureText}>Get instant carb estimates</Text>
              </View>
              <View style={styles.featureItem}>
                <Ionicons name="medical" size={24} color="#6C63FF" />
                <Text style={styles.featureText}>Receive insulin dose suggestions</Text>
              </View>
            </View>
          </Animated.View>
        );

      case 'disclaimer':
        return (
          <Animated.View entering={FadeInRight} exiting={FadeOutLeft} style={styles.stepContent}>
            <View style={[styles.iconContainer, { backgroundColor: 'rgba(255, 193, 7, 0.15)' }]}>
              <Ionicons name="alert-circle" size={80} color="#FFC107" />
            </View>
            <Text style={styles.stepTitle}>Important Notice</Text>
            <View style={styles.disclaimerBox}>
              <Text style={styles.disclaimerText}>
                Sweet Snap provides decision support only.{"\n\n"}
                <Text style={styles.disclaimerBold}>Always confirm with your healthcare provider before dosing.</Text>
                {"\n\n"}
                This app estimates carbohydrates and suggests insulin ranges based on your personal settings. 
                It is not a substitute for medical advice.
              </Text>
            </View>
          </Animated.View>
        );

      case 'insulin_type':
        return (
          <Animated.View entering={FadeInRight} exiting={FadeOutLeft} style={styles.stepContent}>
            <Text style={styles.stepTitle}>Select Your Insulin</Text>
            <Text style={styles.stepDescription}>Choose your rapid-acting insulin type</Text>
            <View style={styles.optionsContainer}>
              {INSULIN_TYPES.map((type) => (
                <TouchableOpacity
                  key={type.id}
                  style={[
                    styles.optionCard,
                    profile.insulin_type === type.id && styles.optionCardSelected,
                  ]}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setProfile({ ...profile, insulin_type: type.id });
                  }}
                >
                  <Text style={styles.optionTitle}>{type.name}</Text>
                  <Text style={styles.optionSubtitle}>{type.description}</Text>
                  {profile.insulin_type === type.id && (
                    <Ionicons name="checkmark-circle" size={24} color="#6C63FF" style={styles.checkIcon} />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </Animated.View>
        );

      case 'icr':
        return (
          <Animated.View entering={FadeInRight} exiting={FadeOutLeft} style={styles.stepContent}>
            <Text style={styles.stepTitle}>Insulin-to-Carb Ratio</Text>
            <Text style={styles.stepDescription}>
              How many grams of carbs does 1 unit of insulin cover?
            </Text>
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>1 unit covers</Text>
              <View style={styles.inputRow}>
                <TextInput
                  style={styles.numberInput}
                  keyboardType="numeric"
                  value={profile.insulin_to_carb_ratio.toString()}
                  onChangeText={(text) => {
                    const value = parseFloat(text) || 0;
                    setProfile({ ...profile, insulin_to_carb_ratio: value });
                  }}
                />
                <Text style={styles.inputUnit}>grams</Text>
              </View>
              <Text style={styles.inputHint}>Common range: 5-20 grams per unit</Text>
            </View>
          </Animated.View>
        );

      case 'isf':
        return (
          <Animated.View entering={FadeInRight} exiting={FadeOutLeft} style={styles.stepContent}>
            <Text style={styles.stepTitle}>Correction Factor</Text>
            <Text style={styles.stepDescription}>
              How much does 1 unit of insulin lower your blood sugar?
            </Text>
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>1 unit lowers by</Text>
              <View style={styles.inputRow}>
                <TextInput
                  style={styles.numberInput}
                  keyboardType="numeric"
                  value={profile.correction_factor.toString()}
                  onChangeText={(text) => {
                    const value = parseFloat(text) || 0;
                    setProfile({ ...profile, correction_factor: value });
                  }}
                />
                <Text style={styles.inputUnit}>mg/dL</Text>
              </View>
              <Text style={styles.inputHint}>Common range: 25-100 mg/dL per unit</Text>
            </View>
          </Animated.View>
        );

      case 'target':
        return (
          <Animated.View entering={FadeInRight} exiting={FadeOutLeft} style={styles.stepContent}>
            <Text style={styles.stepTitle}>Target Glucose</Text>
            <Text style={styles.stepDescription}>
              What is your target blood glucose level?
            </Text>
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Target BG</Text>
              <View style={styles.inputRow}>
                <TextInput
                  style={styles.numberInput}
                  keyboardType="numeric"
                  value={profile.target_glucose.toString()}
                  onChangeText={(text) => {
                    const value = parseFloat(text) || 0;
                    setProfile({ ...profile, target_glucose: value });
                  }}
                />
                <Text style={styles.inputUnit}>mg/dL</Text>
              </View>
              <Text style={styles.inputHint}>Common range: 80-120 mg/dL</Text>
            </View>
          </Animated.View>
        );

      case 'safety':
        return (
          <Animated.View entering={FadeInRight} exiting={FadeOutLeft} style={styles.stepContent}>
            <Text style={styles.stepTitle}>Safety Settings</Text>
            <Text style={styles.stepDescription}>Set your safety limits</Text>
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Maximum Bolus</Text>
              <View style={styles.inputRow}>
                <TextInput
                  style={styles.numberInput}
                  keyboardType="numeric"
                  value={profile.max_bolus.toString()}
                  onChangeText={(text) => {
                    const value = parseFloat(text) || 0;
                    setProfile({ ...profile, max_bolus: value });
                  }}
                />
                <Text style={styles.inputUnit}>units</Text>
              </View>
              <Text style={styles.inputHint}>Never exceed this dose</Text>
            </View>
            <View style={[styles.inputContainer, { marginTop: 24 }]}>
              <Text style={styles.inputLabel}>Active Insulin Duration</Text>
              <View style={styles.inputRow}>
                <TextInput
                  style={styles.numberInput}
                  keyboardType="numeric"
                  value={profile.active_insulin_duration.toString()}
                  onChangeText={(text) => {
                    const value = parseFloat(text) || 0;
                    setProfile({ ...profile, active_insulin_duration: value });
                  }}
                />
                <Text style={styles.inputUnit}>hours</Text>
              </View>
              <Text style={styles.inputHint}>Typical: 3-5 hours</Text>
            </View>
          </Animated.View>
        );

      default:
        return null;
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        {/* Progress indicator */}
        <View style={styles.progressContainer}>
          {steps.map((_, index) => (
            <View
              key={index}
              style={[
                styles.progressDot,
                index <= step && styles.progressDotActive,
              ]}
            />
          ))}
        </View>

        {/* Step content */}
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {renderStep()}
        </ScrollView>

        {/* Navigation buttons */}
        <View style={styles.buttonContainer}>
          {step > 0 && (
            <TouchableOpacity style={styles.backButton} onPress={handleBack}>
              <Ionicons name="arrow-back" size={24} color="#FFF" />
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.nextButton} onPress={handleNext}>
            <Text style={styles.nextButtonText}>
              {step === steps.length - 1 ? 'Get Started' : 'Continue'}
            </Text>
            <Ionicons name="arrow-forward" size={20} color="#FFF" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
  keyboardView: {
    flex: 1,
  },
  progressContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingVertical: 20,
    gap: 8,
  },
  progressDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#333',
  },
  progressDotActive: {
    backgroundColor: '#6C63FF',
    width: 24,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
  },
  stepContent: {
    flex: 1,
    paddingTop: 20,
  },
  iconContainer: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(108, 99, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: 32,
  },
  stepTitle: {
    fontSize: 32,
    fontWeight: '700',
    color: '#FFF',
    textAlign: 'center',
    marginBottom: 12,
  },
  stepDescription: {
    fontSize: 16,
    color: '#888',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
  },
  featureList: {
    gap: 16,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    padding: 16,
    borderRadius: 12,
    gap: 16,
  },
  featureText: {
    color: '#FFF',
    fontSize: 16,
    flex: 1,
  },
  disclaimerBox: {
    backgroundColor: 'rgba(255, 193, 7, 0.1)',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 193, 7, 0.3)',
  },
  disclaimerText: {
    color: '#CCC',
    fontSize: 15,
    lineHeight: 24,
  },
  disclaimerBold: {
    color: '#FFC107',
    fontWeight: '700',
  },
  optionsContainer: {
    gap: 12,
  },
  optionCard: {
    backgroundColor: '#1A1A1A',
    padding: 20,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  optionCardSelected: {
    borderColor: '#6C63FF',
    backgroundColor: 'rgba(108, 99, 255, 0.1)',
  },
  optionTitle: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '600',
  },
  optionSubtitle: {
    color: '#888',
    fontSize: 14,
    marginTop: 4,
  },
  checkIcon: {
    position: 'absolute',
    right: 16,
    top: 20,
  },
  inputContainer: {
    backgroundColor: '#1A1A1A',
    padding: 20,
    borderRadius: 16,
  },
  inputLabel: {
    color: '#888',
    fontSize: 14,
    marginBottom: 12,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  numberInput: {
    backgroundColor: '#2A2A2A',
    color: '#FFF',
    fontSize: 32,
    fontWeight: '700',
    padding: 16,
    borderRadius: 12,
    minWidth: 120,
    textAlign: 'center',
  },
  inputUnit: {
    color: '#888',
    fontSize: 18,
  },
  inputHint: {
    color: '#666',
    fontSize: 13,
    marginTop: 12,
  },
  buttonContainer: {
    flexDirection: 'row',
    padding: 24,
    gap: 12,
  },
  backButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#2A2A2A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  nextButton: {
    flex: 1,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#6C63FF',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  nextButtonText: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '600',
  },
});
