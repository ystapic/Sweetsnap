import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Switch,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useUser, UserProfile } from '../src/context/UserContext';
import { COLORS, RADIUS, SPACING } from '../src/components/ui';

// ========================================
// SETTING ROW COMPONENT
// ========================================
const SettingRow = ({ 
  icon, 
  iconColor, 
  label, 
  hint, 
  value, 
  unit, 
  onChangeText 
}: {
  icon: string;
  iconColor: string;
  label: string;
  hint: string;
  value: string;
  unit: string;
  onChangeText: (text: string) => void;
}) => (
  <View style={styles.settingRow}>
    <View style={[styles.settingIcon, { backgroundColor: `${iconColor}15` }]}>
      <Ionicons name={icon as any} size={20} color={iconColor} />
    </View>
    <View style={styles.settingInfo}>
      <Text style={styles.settingLabel}>{label}</Text>
      <Text style={styles.settingHint}>{hint}</Text>
    </View>
    <View style={styles.settingInputGroup}>
      <TextInput
        style={styles.settingInput}
        value={value}
        onChangeText={onChangeText}
        keyboardType="numeric"
      />
      <Text style={styles.settingUnit}>{unit}</Text>
    </View>
  </View>
);

// ========================================
// INSULIN TYPE OPTION
// ========================================
const InsulinOption = ({ 
  name, 
  selected, 
  onPress 
}: { 
  name: string; 
  selected: boolean; 
  onPress: () => void;
}) => (
  <TouchableOpacity 
    style={[styles.insulinOption, selected && styles.insulinOptionSelected]}
    onPress={onPress}
    activeOpacity={0.7}
  >
    <Text style={[styles.insulinOptionText, selected && styles.insulinOptionTextSelected]}>
      {name}
    </Text>
    {selected && <Ionicons name="checkmark" size={16} color={COLORS.primary} />}
  </TouchableOpacity>
);

// ========================================
// MAIN HEALTH PROFILE PAGE
// ========================================
export default function HealthProfileScreen() {
  const router = useRouter();
  const { profile, saveProfile } = useUser();
  
  const [editedProfile, setEditedProfile] = useState<UserProfile>({
    insulin_to_carb_ratio: 10,
    correction_factor: 50,
    target_glucose: 100,
    max_bolus: 15,
    active_insulin_duration: 4,
    insulin_type: 'humalog',
    diabetes_type: 'type1',
    glp1_enabled: false,
  });
  
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    if (profile) {
      setEditedProfile(profile);
    }
  }, [profile]);

  const handleChange = (field: keyof UserProfile, value: any) => {
    setEditedProfile(prev => ({ ...prev, [field]: value }));
    setHasChanges(true);
  };

  const handleSave = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await saveProfile(editedProfile);
    setHasChanges(false);
    Alert.alert('Saved', 'Your health profile has been updated.');
  };

  const handleBack = () => {
    Haptics.selectionAsync();
    if (hasChanges) {
      Alert.alert('Unsaved Changes', 'Do you want to save your changes?', [
        { text: 'Discard', style: 'destructive', onPress: () => router.back() },
        { text: 'Save', onPress: () => handleSave().then(() => router.back()) },
      ]);
    } else {
      router.back();
    }
  };

  const insulinTypes = ['Humalog', 'NovoLog', 'Apidra', 'Fiasp', 'Other'];
  const diabetesTypes = [
    { id: 'type1', name: 'Type 1' },
    { id: 'type2', name: 'Type 2' },
    { id: 'gestational', name: 'Gestational' },
    { id: 'other', name: 'Other' },
  ];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView 
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Header */}
        <Animated.View entering={FadeIn} style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={handleBack}>
            <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Health Profile</Text>
          <TouchableOpacity 
            style={[styles.saveButton, !hasChanges && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={!hasChanges}
          >
            <Text style={[styles.saveButtonText, !hasChanges && styles.saveButtonTextDisabled]}>
              Save
            </Text>
          </TouchableOpacity>
        </Animated.View>

        <ScrollView 
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Diabetes Type */}
          <Animated.View entering={FadeInDown.delay(100)} style={styles.section}>
            <Text style={styles.sectionTitle}>DIABETES TYPE</Text>
            <View style={styles.diabetesGrid}>
              {diabetesTypes.map((type) => (
                <TouchableOpacity
                  key={type.id}
                  style={[
                    styles.diabetesOption,
                    editedProfile.diabetes_type === type.id && styles.diabetesOptionSelected
                  ]}
                  onPress={() => {
                    Haptics.selectionAsync();
                    handleChange('diabetes_type', type.id);
                  }}
                >
                  <Text style={[
                    styles.diabetesOptionText,
                    editedProfile.diabetes_type === type.id && styles.diabetesOptionTextSelected
                  ]}>{type.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </Animated.View>

          {/* Insulin Type */}
          <Animated.View entering={FadeInDown.delay(150)} style={styles.section}>
            <Text style={styles.sectionTitle}>RAPID-ACTING INSULIN</Text>
            <View style={styles.insulinGrid}>
              {insulinTypes.map((type) => (
                <InsulinOption
                  key={type}
                  name={type}
                  selected={editedProfile.insulin_type === type.toLowerCase()}
                  onPress={() => {
                    Haptics.selectionAsync();
                    handleChange('insulin_type', type.toLowerCase());
                  }}
                />
              ))}
            </View>
          </Animated.View>

          {/* Insulin Ratios */}
          <Animated.View entering={FadeInDown.delay(200)} style={styles.section}>
            <Text style={styles.sectionTitle}>INSULIN SETTINGS</Text>
            <View style={styles.settingsCard}>
              <SettingRow
                icon="calculator"
                iconColor={COLORS.primary}
                label="ICR (I:C Ratio)"
                hint="Grams of carbs per 1 unit"
                value={editedProfile.insulin_to_carb_ratio.toString()}
                unit="g"
                onChangeText={(text) => handleChange('insulin_to_carb_ratio', parseFloat(text) || 0)}
              />
              <View style={styles.divider} />
              <SettingRow
                icon="trending-down"
                iconColor={COLORS.accent}
                label="ISF (Correction)"
                hint="How much 1 unit lowers glucose"
                value={editedProfile.correction_factor.toString()}
                unit="mg/dL"
                onChangeText={(text) => handleChange('correction_factor', parseFloat(text) || 0)}
              />
              <View style={styles.divider} />
              <SettingRow
                icon="navigate"
                iconColor={COLORS.success}
                label="Target Glucose"
                hint="Your goal blood sugar"
                value={editedProfile.target_glucose.toString()}
                unit="mg/dL"
                onChangeText={(text) => handleChange('target_glucose', parseFloat(text) || 0)}
              />
            </View>
          </Animated.View>

          {/* Safety */}
          <Animated.View entering={FadeInDown.delay(250)} style={styles.section}>
            <Text style={styles.sectionTitle}>SAFETY LIMITS</Text>
            <View style={styles.settingsCard}>
              <SettingRow
                icon="shield-checkmark"
                iconColor={COLORS.warning}
                label="Max Bolus"
                hint="Maximum single dose"
                value={editedProfile.max_bolus.toString()}
                unit="units"
                onChangeText={(text) => handleChange('max_bolus', parseFloat(text) || 0)}
              />
              <View style={styles.divider} />
              <SettingRow
                icon="time"
                iconColor={COLORS.info}
                label="Active Insulin"
                hint="Duration of action"
                value={editedProfile.active_insulin_duration.toString()}
                unit="hours"
                onChangeText={(text) => handleChange('active_insulin_duration', parseFloat(text) || 0)}
              />
            </View>
          </Animated.View>

          {/* GLP-1 Toggle */}
          <Animated.View entering={FadeInDown.delay(300)} style={styles.section}>
            <Text style={styles.sectionTitle}>MEDICATIONS</Text>
            <View style={styles.toggleCard}>
              <View style={styles.toggleInfo}>
                <View style={[styles.toggleIcon, { backgroundColor: `${COLORS.evening}15` }]}>
                  <Ionicons name="medical" size={20} color={COLORS.evening} />
                </View>
                <View style={styles.toggleText}>
                  <Text style={styles.toggleLabel}>GLP-1 Medication</Text>
                  <Text style={styles.toggleHint}>Ozempic, Mounjaro, etc.</Text>
                </View>
              </View>
              <Switch
                value={editedProfile.glp1_enabled || false}
                onValueChange={(value) => {
                  Haptics.selectionAsync();
                  handleChange('glp1_enabled', value);
                }}
                trackColor={{ false: COLORS.surfaceHighlight, true: COLORS.primarySoft }}
                thumbColor={editedProfile.glp1_enabled ? COLORS.primary : COLORS.textMuted}
              />
            </View>
            <Text style={styles.glp1Note}>
              GLP-1 medications affect appetite and digestion. We'll adjust guidance accordingly.
            </Text>
          </Animated.View>

          {/* Info Card */}
          <Animated.View entering={FadeInDown.delay(350)} style={styles.infoCard}>
            <Ionicons name="information-circle" size={20} color={COLORS.primary} />
            <Text style={styles.infoText}>
              These settings should match your doctor's recommendations. 
              When in doubt, consult your healthcare provider.
            </Text>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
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
  },
  keyboardView: {
    flex: 1,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  saveButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
  },
  saveButtonDisabled: {
    backgroundColor: COLORS.surfaceElevated,
  },
  saveButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFF',
  },
  saveButtonTextDisabled: {
    color: COLORS.textMuted,
  },

  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },

  // Section
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
    letterSpacing: 1.5,
    marginBottom: 12,
  },

  // Diabetes Types
  diabetesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  diabetesOption: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.cardBg,
    borderWidth: 2,
    borderColor: COLORS.border,
  },
  diabetesOptionSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  diabetesOptionText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  diabetesOptionTextSelected: {
    color: COLORS.primary,
  },

  // Insulin Types
  insulinGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  insulinOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.cardBg,
    borderWidth: 2,
    borderColor: COLORS.border,
  },
  insulinOptionSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  insulinOptionText: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  insulinOptionTextSelected: {
    color: COLORS.primary,
  },

  // Settings Card
  settingsCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: RADIUS.xl,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
  },
  settingIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  settingInfo: {
    flex: 1,
  },
  settingLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  settingHint: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  settingInputGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  settingInput: {
    width: 64,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    textAlign: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  settingUnit: {
    fontSize: 13,
    color: COLORS.textMuted,
    width: 40,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginHorizontal: 14,
  },

  // Toggle Card
  toggleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.cardBg,
    borderRadius: RADIUS.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  toggleInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  toggleIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  toggleText: {
    flex: 1,
  },
  toggleLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  toggleHint: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  glp1Note: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 10,
    paddingHorizontal: 4,
    lineHeight: 18,
  },

  // Info Card
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: COLORS.primarySoft,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginTop: 8,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
});
