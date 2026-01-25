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
import Animated, { FadeInRight, FadeOutLeft, FadeIn } from 'react-native-reanimated';
import { COLORS, RADIUS, SPACING } from '../src/components/ui';

const { width } = Dimensions.get('window');

// ========================================
// CONSTANTS
// ========================================
const DIABETES_TYPES = [
  { id: 'type1', name: 'Type 1', description: 'Insulin-dependent', icon: 'medical' },
  { id: 'type2', name: 'Type 2', description: 'May use insulin or oral meds', icon: 'fitness' },
  { id: 'gestational', name: 'Gestational', description: 'During pregnancy', icon: 'heart' },
  { id: 'other', name: 'Other / Unsure', description: 'LADA, MODY, etc.', icon: 'help-circle' },
];

const INSULIN_TYPES = [
  { id: 'humalog', name: 'Humalog', description: 'Insulin lispro' },
  { id: 'novolog', name: 'NovoLog', description: 'Insulin aspart' },
  { id: 'apidra', name: 'Apidra', description: 'Insulin glulisine' },
  { id: 'fiasp', name: 'Fiasp', description: 'Faster aspart' },
  { id: 'other', name: 'Other / None', description: 'Different insulin or none' },
];

const ACTIVITY_LEVELS = [
  { id: 'sedentary', name: 'Sedentary', description: 'Little or no exercise', icon: 'bed' },
  { id: 'light', name: 'Lightly Active', description: '1-3 days/week', icon: 'walk' },
  { id: 'moderate', name: 'Moderately Active', description: '3-5 days/week', icon: 'bicycle' },
  { id: 'active', name: 'Very Active', description: '6-7 days/week', icon: 'fitness' },
];

// ========================================
// MAIN COMPONENT
// ========================================
export default function OnboardingScreen() {
  const router = useRouter();
  const { saveProfile, setOnboarded } = useUser();
  const [step, setStep] = useState(0);

  // Extended profile with personalization
  const [profile, setProfile] = useState<UserProfile & {
    name?: string;
    diabetes_type?: string;
    age?: number;
    height_cm?: number;
    weight_kg?: number;
    activity_level?: string;
    uses_cgm?: boolean;
    uses_pump?: boolean;
    evening_mode_time?: string;
  }>({
    insulin_to_carb_ratio: 10,
    correction_factor: 50,
    target_glucose: 100,
    max_bolus: 15,
    active_insulin_duration: 4,
    insulin_type: 'humalog',
    name: '',
    diabetes_type: 'type1',
    age: undefined,
    height_cm: undefined,
    weight_kg: undefined,
    activity_level: 'moderate',
    uses_cgm: false,
    uses_pump: false,
    evening_mode_time: '18:00',
  });

  const steps = [
    { title: 'Welcome', type: 'welcome' },
    { title: 'Your Name', type: 'name' },
    { title: 'Diabetes Type', type: 'diabetes_type' },
    { title: 'About You', type: 'personal_info' },
    { title: 'Activity Level', type: 'activity' },
    { title: 'Devices', type: 'devices' },
    { title: 'Disclaimer', type: 'disclaimer' },
    { title: 'Insulin Type', type: 'insulin_type' },
    { title: 'Insulin-to-Carb Ratio', type: 'icr' },
    { title: 'Correction Factor', type: 'isf' },
    { title: 'Safety Settings', type: 'safety' },
    { title: 'All Set!', type: 'complete' },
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

  const canProceed = () => {
    const currentStep = steps[step];
    switch (currentStep.type) {
      case 'name':
        return (profile.name?.length || 0) >= 2;
      case 'personal_info':
        return true; // Optional
      default:
        return true;
    }
  };

  const renderStep = () => {
    const currentStep = steps[step];

    switch (currentStep.type) {
      case 'welcome':
        return (
          <Animated.View entering={FadeInRight} exiting={FadeOutLeft} style={styles.stepContent}>
            <View style={styles.iconContainer}>
              <Ionicons name="body" size={64} color={COLORS.primary} />
            </View>
            <Text style={styles.stepTitle}>Welcome to SweetSnap</Text>
            <Text style={styles.stepSubtitle}>Your Personal Metabolism Companion</Text>
            <Text style={styles.stepDescription}>
              We'll help you understand how YOUR body responds to food, not just track numbers.
            </Text>
            <View style={styles.featureList}>
              <FeatureItem icon="camera" text="Snap meals, get instant carb estimates" />
              <FeatureItem icon="body" text="Learn how your body works" />
              <FeatureItem icon="chatbubbles" text="AI coach explains the 'why'" />
              <FeatureItem icon="trophy" text="Build healthy habits with SnapScore™" />
            </View>
          </Animated.View>
        );

      case 'name':
        return (
          <Animated.View entering={FadeInRight} exiting={FadeOutLeft} style={styles.stepContent}>
            <View style={[styles.iconContainer, { backgroundColor: COLORS.primarySoft }]}>
              <Ionicons name="person" size={48} color={COLORS.primary} />
            </View>
            <Text style={styles.stepTitle}>What's your name?</Text>
            <Text style={styles.stepDescription}>
              We'll use this to personalize your experience
            </Text>
            <TextInput
              style={styles.textInput}
              placeholder="Enter your first name"
              placeholderTextColor={COLORS.textMuted}
              value={profile.name}
              onChangeText={(text) => setProfile({ ...profile, name: text })}
              autoFocus
              autoCapitalize="words"
            />
          </Animated.View>
        );

      case 'diabetes_type':
        return (
          <Animated.View entering={FadeInRight} exiting={FadeOutLeft} style={styles.stepContent}>
            <Text style={styles.stepTitle}>What type of diabetes?</Text>
            <Text style={styles.stepDescription}>
              This helps us tailor guidance to your needs
            </Text>
            <View style={styles.optionsGrid}>
              {DIABETES_TYPES.map((type) => (
                <TouchableOpacity
                  key={type.id}
                  style={[
                    styles.optionCard,
                    profile.diabetes_type === type.id && styles.optionCardSelected,
                  ]}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setProfile({ ...profile, diabetes_type: type.id });
                  }}
                >
                  <View style={[
                    styles.optionIcon,
                    profile.diabetes_type === type.id && styles.optionIconSelected
                  ]}>
                    <Ionicons 
                      name={type.icon as any} 
                      size={24} 
                      color={profile.diabetes_type === type.id ? COLORS.primary : COLORS.textMuted} 
                    />
                  </View>
                  <Text style={[
                    styles.optionTitle,
                    profile.diabetes_type === type.id && styles.optionTitleSelected
                  ]}>{type.name}</Text>
                  <Text style={styles.optionSubtitle}>{type.description}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </Animated.View>
        );

      case 'personal_info':
        return (
          <Animated.View entering={FadeInRight} exiting={FadeOutLeft} style={styles.stepContent}>
            <Text style={styles.stepTitle}>About You</Text>
            <Text style={styles.stepDescription}>
              Optional — helps calculate more accurate insights
            </Text>
            <View style={styles.inputGroup}>
              <View style={styles.inputRow}>
                <Text style={styles.inputLabel}>Age</Text>
                <TextInput
                  style={styles.smallInput}
                  keyboardType="numeric"
                  placeholder="Years"
                  placeholderTextColor={COLORS.textMuted}
                  value={profile.age?.toString() || ''}
                  onChangeText={(text) => setProfile({ ...profile, age: parseInt(text) || undefined })}
                />
              </View>
              <View style={styles.inputRow}>
                <Text style={styles.inputLabel}>Height</Text>
                <TextInput
                  style={styles.smallInput}
                  keyboardType="numeric"
                  placeholder="cm"
                  placeholderTextColor={COLORS.textMuted}
                  value={profile.height_cm?.toString() || ''}
                  onChangeText={(text) => setProfile({ ...profile, height_cm: parseInt(text) || undefined })}
                />
              </View>
              <View style={styles.inputRow}>
                <Text style={styles.inputLabel}>Weight</Text>
                <TextInput
                  style={styles.smallInput}
                  keyboardType="numeric"
                  placeholder="kg"
                  placeholderTextColor={COLORS.textMuted}
                  value={profile.weight_kg?.toString() || ''}
                  onChangeText={(text) => setProfile({ ...profile, weight_kg: parseInt(text) || undefined })}
                />
              </View>
            </View>
            <TouchableOpacity style={styles.skipButton} onPress={handleNext}>
              <Text style={styles.skipText}>Skip for now</Text>
            </TouchableOpacity>
          </Animated.View>
        );

      case 'activity':
        return (
          <Animated.View entering={FadeInRight} exiting={FadeOutLeft} style={styles.stepContent}>
            <Text style={styles.stepTitle}>Activity Level</Text>
            <Text style={styles.stepDescription}>
              Activity affects how your body uses insulin
            </Text>
            <View style={styles.verticalOptions}>
              {ACTIVITY_LEVELS.map((level) => (
                <TouchableOpacity
                  key={level.id}
                  style={[
                    styles.horizontalOption,
                    profile.activity_level === level.id && styles.horizontalOptionSelected,
                  ]}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setProfile({ ...profile, activity_level: level.id });
                  }}
                >
                  <View style={[
                    styles.horizontalOptionIcon,
                    profile.activity_level === level.id && styles.horizontalOptionIconSelected
                  ]}>
                    <Ionicons 
                      name={level.icon as any} 
                      size={24} 
                      color={profile.activity_level === level.id ? COLORS.primary : COLORS.textMuted} 
                    />
                  </View>
                  <View style={styles.horizontalOptionText}>
                    <Text style={[
                      styles.horizontalOptionTitle,
                      profile.activity_level === level.id && styles.optionTitleSelected
                    ]}>{level.name}</Text>
                    <Text style={styles.horizontalOptionSubtitle}>{level.description}</Text>
                  </View>
                  {profile.activity_level === level.id && (
                    <Ionicons name="checkmark-circle" size={24} color={COLORS.primary} />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </Animated.View>
        );

      case 'devices':
        return (
          <Animated.View entering={FadeInRight} exiting={FadeOutLeft} style={styles.stepContent}>
            <Text style={styles.stepTitle}>Your Devices</Text>
            <Text style={styles.stepDescription}>
              We can integrate with your diabetes tech
            </Text>
            <View style={styles.deviceOptions}>
              <TouchableOpacity
                style={[styles.deviceCard, profile.uses_cgm && styles.deviceCardSelected]}
                onPress={() => {
                  Haptics.selectionAsync();
                  setProfile({ ...profile, uses_cgm: !profile.uses_cgm });
                }}
              >
                <Ionicons 
                  name="pulse" 
                  size={32} 
                  color={profile.uses_cgm ? COLORS.primary : COLORS.textMuted} 
                />
                <Text style={[styles.deviceTitle, profile.uses_cgm && styles.deviceTitleSelected]}>
                  CGM
                </Text>
                <Text style={styles.deviceSubtitle}>Libre, Dexcom, etc.</Text>
                <View style={[styles.checkbox, profile.uses_cgm && styles.checkboxSelected]}>
                  {profile.uses_cgm && <Ionicons name="checkmark" size={16} color="#FFF" />}
                </View>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.deviceCard, profile.uses_pump && styles.deviceCardSelected]}
                onPress={() => {
                  Haptics.selectionAsync();
                  setProfile({ ...profile, uses_pump: !profile.uses_pump });
                }}
              >
                <Ionicons 
                  name="water" 
                  size={32} 
                  color={profile.uses_pump ? COLORS.primary : COLORS.textMuted} 
                />
                <Text style={[styles.deviceTitle, profile.uses_pump && styles.deviceTitleSelected]}>
                  Insulin Pump
                </Text>
                <Text style={styles.deviceSubtitle}>Any brand</Text>
                <View style={[styles.checkbox, profile.uses_pump && styles.checkboxSelected]}>
                  {profile.uses_pump && <Ionicons name="checkmark" size={16} color="#FFF" />}
                </View>
              </TouchableOpacity>
            </View>
            <Text style={styles.deviceNote}>
              You can connect devices later in Settings
            </Text>
          </Animated.View>
        );

      case 'disclaimer':
        return (
          <Animated.View entering={FadeInRight} exiting={FadeOutLeft} style={styles.stepContent}>
            <View style={[styles.iconContainer, { backgroundColor: 'rgba(245, 158, 11, 0.15)' }]}>
              <Ionicons name="shield-checkmark" size={48} color={COLORS.warning} />
            </View>
            <Text style={styles.stepTitle}>Important</Text>
            <View style={styles.disclaimerBox}>
              <Text style={styles.disclaimerText}>
                SweetSnap is an <Text style={styles.disclaimerBold}>educational tool</Text>, not medical advice.
                {"\n\n"}
                • Always confirm doses with your healthcare provider
                {"\n"}
                • We show <Text style={styles.disclaimerBold}>ranges</Text>, never single numbers
                {"\n"}
                • You make the final decision
                {"\n\n"}
                Our goal is to help you <Text style={styles.disclaimerBold}>understand your body better</Text>, not replace your doctor.
              </Text>
            </View>
          </Animated.View>
        );

      case 'insulin_type':
        return (
          <Animated.View entering={FadeInRight} exiting={FadeOutLeft} style={styles.stepContent}>
            <Text style={styles.stepTitle}>Your Insulin</Text>
            <Text style={styles.stepDescription}>Select your rapid-acting insulin</Text>
            <View style={styles.verticalOptions}>
              {INSULIN_TYPES.map((type) => (
                <TouchableOpacity
                  key={type.id}
                  style={[
                    styles.horizontalOption,
                    profile.insulin_type === type.id && styles.horizontalOptionSelected,
                  ]}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setProfile({ ...profile, insulin_type: type.id });
                  }}
                >
                  <View style={[
                    styles.horizontalOptionIcon,
                    profile.insulin_type === type.id && styles.horizontalOptionIconSelected
                  ]}>
                    <Ionicons 
                      name="water" 
                      size={24} 
                      color={profile.insulin_type === type.id ? COLORS.primary : COLORS.textMuted} 
                    />
                  </View>
                  <View style={styles.horizontalOptionText}>
                    <Text style={[
                      styles.horizontalOptionTitle,
                      profile.insulin_type === type.id && styles.optionTitleSelected
                    ]}>{type.name}</Text>
                    <Text style={styles.horizontalOptionSubtitle}>{type.description}</Text>
                  </View>
                  {profile.insulin_type === type.id && (
                    <Ionicons name="checkmark-circle" size={24} color={COLORS.primary} />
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
              How many grams of carbs does 1 unit cover?
            </Text>
            <View style={styles.bigInputContainer}>
              <Text style={styles.bigInputPrefix}>1 unit per</Text>
              <TextInput
                style={styles.bigInput}
                keyboardType="numeric"
                value={profile.insulin_to_carb_ratio.toString()}
                onChangeText={(text) => {
                  const value = parseFloat(text) || 0;
                  setProfile({ ...profile, insulin_to_carb_ratio: value });
                }}
              />
              <Text style={styles.bigInputSuffix}>grams</Text>
            </View>
            <Text style={styles.inputHint}>Common range: 5-20g per unit. Check with your doctor.</Text>
          </Animated.View>
        );

      case 'isf':
        return (
          <Animated.View entering={FadeInRight} exiting={FadeOutLeft} style={styles.stepContent}>
            <Text style={styles.stepTitle}>Correction Factor</Text>
            <Text style={styles.stepDescription}>
              How much does 1 unit lower your glucose?
            </Text>
            <View style={styles.bigInputContainer}>
              <Text style={styles.bigInputPrefix}>1 unit lowers</Text>
              <TextInput
                style={styles.bigInput}
                keyboardType="numeric"
                value={profile.correction_factor.toString()}
                onChangeText={(text) => {
                  const value = parseFloat(text) || 0;
                  setProfile({ ...profile, correction_factor: value });
                }}
              />
              <Text style={styles.bigInputSuffix}>mg/dL</Text>
            </View>
            <Text style={styles.inputHint}>Common range: 25-100 mg/dL per unit</Text>
          </Animated.View>
        );

      case 'safety':
        return (
          <Animated.View entering={FadeInRight} exiting={FadeOutLeft} style={styles.stepContent}>
            <Text style={styles.stepTitle}>Safety Limits</Text>
            <Text style={styles.stepDescription}>
              We'll warn you if suggestions exceed these
            </Text>
            <View style={styles.safetyInputs}>
              <View style={styles.safetyRow}>
                <View style={styles.safetyLabel}>
                  <Ionicons name="shield" size={20} color={COLORS.success} />
                  <Text style={styles.safetyLabelText}>Max single dose</Text>
                </View>
                <View style={styles.safetyInputWrapper}>
                  <TextInput
                    style={styles.safetyInput}
                    keyboardType="numeric"
                    value={profile.max_bolus.toString()}
                    onChangeText={(text) => {
                      const value = parseFloat(text) || 0;
                      setProfile({ ...profile, max_bolus: value });
                    }}
                  />
                  <Text style={styles.safetyUnit}>units</Text>
                </View>
              </View>
              <View style={styles.safetyRow}>
                <View style={styles.safetyLabel}>
                  <Ionicons name="navigate" size={20} color={COLORS.primary} />
                  <Text style={styles.safetyLabelText}>Target glucose</Text>
                </View>
                <View style={styles.safetyInputWrapper}>
                  <TextInput
                    style={styles.safetyInput}
                    keyboardType="numeric"
                    value={profile.target_glucose.toString()}
                    onChangeText={(text) => {
                      const value = parseFloat(text) || 0;
                      setProfile({ ...profile, target_glucose: value });
                    }}
                  />
                  <Text style={styles.safetyUnit}>mg/dL</Text>
                </View>
              </View>
            </View>
          </Animated.View>
        );

      case 'complete':
        return (
          <Animated.View entering={FadeIn} style={styles.stepContent}>
            <View style={[styles.iconContainer, { backgroundColor: COLORS.successGlow }]}>
              <Ionicons name="checkmark-circle" size={64} color={COLORS.success} />
            </View>
            <Text style={styles.stepTitle}>You're All Set{profile.name ? `, ${profile.name}` : ''}!</Text>
            <Text style={styles.stepDescription}>
              Your personal metabolism companion is ready.
            </Text>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryTitle}>Your Profile</Text>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Diabetes Type</Text>
                <Text style={styles.summaryValue}>
                  {DIABETES_TYPES.find(t => t.id === profile.diabetes_type)?.name || 'Type 1'}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>ICR</Text>
                <Text style={styles.summaryValue}>1:{profile.insulin_to_carb_ratio}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>ISF</Text>
                <Text style={styles.summaryValue}>{profile.correction_factor} mg/dL</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Max Dose</Text>
                <Text style={styles.summaryValue}>{profile.max_bolus}u</Text>
              </View>
            </View>
            <Text style={styles.readyText}>
              Start by snapping your first meal! 📸
            </Text>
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
        {/* Progress Bar */}
        <View style={styles.progressContainer}>
          <View style={styles.progressBar}>
            <Animated.View 
              style={[
                styles.progressFill, 
                { width: `${((step + 1) / steps.length) * 100}%` }
              ]} 
            />
          </View>
          <Text style={styles.progressText}>{step + 1} of {steps.length}</Text>
        </View>

        {/* Content */}
        <ScrollView 
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {renderStep()}
        </ScrollView>

        {/* Navigation */}
        <View style={styles.navigation}>
          {step > 0 && (
            <TouchableOpacity style={styles.backButton} onPress={handleBack}>
              <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
            </TouchableOpacity>
          )}
          <TouchableOpacity 
            style={[
              styles.nextButton,
              !canProceed() && styles.nextButtonDisabled
            ]} 
            onPress={handleNext}
            disabled={!canProceed()}
          >
            <Text style={styles.nextButtonText}>
              {step === steps.length - 1 ? "Let's Go!" : 'Continue'}
            </Text>
            <Ionicons name="arrow-forward" size={20} color="#FFF" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ========================================
// FEATURE ITEM COMPONENT
// ========================================
function FeatureItem({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={styles.featureItem}>
      <View style={styles.featureIcon}>
        <Ionicons name={icon as any} size={20} color={COLORS.primary} />
      </View>
      <Text style={styles.featureText}>{text}</Text>
    </View>
  );
}

// ========================================
// STYLES
// ========================================
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  keyboardView: {
    flex: 1,
  },

  // Progress
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 12,
  },
  progressBar: {
    flex: 1,
    height: 6,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 3,
  },
  progressText: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: '600',
  },

  scrollContent: {
    flexGrow: 1,
    padding: 20,
  },

  // Step Content
  stepContent: {
    flex: 1,
    alignItems: 'center',
  },
  iconContainer: {
    width: 100,
    height: 100,
    borderRadius: 30,
    backgroundColor: COLORS.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  stepTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: 8,
  },
  stepSubtitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.primary,
    marginBottom: 8,
  },
  stepDescription: {
    fontSize: 15,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
    paddingHorizontal: 20,
  },

  // Features
  featureList: {
    width: '100%',
    gap: 12,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: COLORS.cardBg,
    padding: 16,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  featureIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  featureText: {
    flex: 1,
    fontSize: 15,
    color: COLORS.textPrimary,
  },

  // Text Input
  textInput: {
    width: '100%',
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.lg,
    padding: 18,
    fontSize: 18,
    color: COLORS.textPrimary,
    textAlign: 'center',
    borderWidth: 2,
    borderColor: COLORS.border,
  },

  // Options Grid
  optionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'center',
  },
  optionCard: {
    width: (width - 52) / 2,
    backgroundColor: COLORS.cardBg,
    borderRadius: RADIUS.lg,
    padding: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.border,
  },
  optionCardSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  optionIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceElevated,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  optionIconSelected: {
    backgroundColor: COLORS.primary,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  optionTitleSelected: {
    color: COLORS.primary,
  },
  optionSubtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: 'center',
  },

  // Vertical Options
  verticalOptions: {
    width: '100%',
    gap: 10,
  },
  horizontalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBg,
    borderRadius: RADIUS.lg,
    padding: 14,
    borderWidth: 2,
    borderColor: COLORS.border,
    gap: 14,
  },
  horizontalOptionSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  horizontalOptionIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceElevated,
    justifyContent: 'center',
    alignItems: 'center',
  },
  horizontalOptionIconSelected: {
    backgroundColor: `${COLORS.primary}30`,
  },
  horizontalOptionText: {
    flex: 1,
  },
  horizontalOptionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  horizontalOptionSubtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },

  // Input Group
  inputGroup: {
    width: '100%',
    gap: 16,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.cardBg,
    borderRadius: RADIUS.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  inputLabel: {
    fontSize: 16,
    color: COLORS.textPrimary,
    fontWeight: '500',
  },
  smallInput: {
    width: 80,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
    color: COLORS.textPrimary,
    textAlign: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  // Skip Button
  skipButton: {
    marginTop: 16,
    padding: 12,
  },
  skipText: {
    fontSize: 14,
    color: COLORS.textMuted,
  },

  // Device Options
  deviceOptions: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  deviceCard: {
    flex: 1,
    backgroundColor: COLORS.cardBg,
    borderRadius: RADIUS.lg,
    padding: 20,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.border,
  },
  deviceCardSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  deviceTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginTop: 12,
  },
  deviceTitleSelected: {
    color: COLORS.primary,
  },
  deviceSubtitle: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 4,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.border,
    marginTop: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  deviceNote: {
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: 'center',
  },

  // Disclaimer
  disclaimerBox: {
    backgroundColor: COLORS.cardBg,
    borderRadius: RADIUS.lg,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.warningGlow,
    width: '100%',
  },
  disclaimerText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 22,
  },
  disclaimerBold: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },

  // Big Input
  bigInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginBottom: 16,
  },
  bigInputPrefix: {
    fontSize: 16,
    color: COLORS.textSecondary,
  },
  bigInput: {
    width: 80,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.lg,
    padding: 16,
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.primary,
    textAlign: 'center',
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  bigInputSuffix: {
    fontSize: 16,
    color: COLORS.textSecondary,
  },
  inputHint: {
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: 'center',
  },

  // Safety Inputs
  safetyInputs: {
    width: '100%',
    gap: 16,
  },
  safetyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.cardBg,
    borderRadius: RADIUS.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  safetyLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  safetyLabelText: {
    fontSize: 15,
    color: COLORS.textPrimary,
    fontWeight: '500',
  },
  safetyInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  safetyInput: {
    width: 70,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 12,
    padding: 12,
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.textPrimary,
    textAlign: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  safetyUnit: {
    fontSize: 14,
    color: COLORS.textMuted,
  },

  // Summary
  summaryCard: {
    width: '100%',
    backgroundColor: COLORS.cardBg,
    borderRadius: RADIUS.lg,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    marginBottom: 20,
  },
  summaryTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textMuted,
    marginBottom: 16,
    letterSpacing: 1,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  summaryLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  readyText: {
    fontSize: 16,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },

  // Navigation
  navigation: {
    flexDirection: 'row',
    padding: 20,
    gap: 12,
  },
  backButton: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceElevated,
    justifyContent: 'center',
    alignItems: 'center',
  },
  nextButton: {
    flex: 1,
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 16,
  },
  nextButtonDisabled: {
    backgroundColor: COLORS.surfaceHighlight,
  },
  nextButtonText: {
    fontSize: 17,
    fontWeight: '600',
    color: '#FFF',
  },
});
