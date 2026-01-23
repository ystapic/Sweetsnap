import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useUser, UserProfile } from '../src/context/UserContext';

const INSULIN_TYPES = [
  { id: 'humalog', name: 'Humalog' },
  { id: 'novolog', name: 'NovoLog' },
  { id: 'apidra', name: 'Apidra' },
  { id: 'rapid-acting', name: 'Other Rapid' },
];

export default function SettingsScreen() {
  const router = useRouter();
  const { profile, saveProfile, setOnboarded } = useUser();
  const [editedProfile, setEditedProfile] = useState<UserProfile>(
    profile || {
      insulin_to_carb_ratio: 10,
      correction_factor: 50,
      target_glucose: 100,
      max_bolus: 15,
      active_insulin_duration: 4,
      insulin_type: 'humalog',
    }
  );
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    if (profile) {
      setEditedProfile(profile);
    }
  }, [profile]);

  const handleChange = (field: keyof UserProfile, value: string | number) => {
    setEditedProfile({ ...editedProfile, [field]: value });
    setHasChanges(true);
  };

  const handleSave = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await saveProfile(editedProfile);
    setHasChanges(false);
    Alert.alert('Saved', 'Your settings have been updated.');
  };

  const handleReset = () => {
    Alert.alert(
      'Reset Onboarding?',
      'This will take you back to the setup process.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            await setOnboarded(false);
            router.replace('/onboarding');
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        {/* Header */}
        <Animated.View entering={FadeIn} style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => {
              Haptics.selectionAsync();
              if (hasChanges) {
                Alert.alert(
                  'Unsaved Changes',
                  'Do you want to save your changes?',
                  [
                    { text: 'Discard', style: 'destructive', onPress: () => router.back() },
                    { text: 'Save', onPress: () => handleSave().then(() => router.back()) },
                  ]
                );
              } else {
                router.back();
              }
            }}
          >
            <Ionicons name="arrow-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Settings</Text>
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
          {/* Insulin Type */}
          <Animated.View entering={FadeInDown.delay(100)} style={styles.section}>
            <Text style={styles.sectionTitle}>Insulin Type</Text>
            <View style={styles.optionsGrid}>
              {INSULIN_TYPES.map((type) => (
                <TouchableOpacity
                  key={type.id}
                  style={[
                    styles.optionChip,
                    editedProfile.insulin_type === type.id && styles.optionChipSelected,
                  ]}
                  onPress={() => {
                    Haptics.selectionAsync();
                    handleChange('insulin_type', type.id);
                  }}
                >
                  <Text
                    style={[
                      styles.optionChipText,
                      editedProfile.insulin_type === type.id && styles.optionChipTextSelected,
                    ]}
                  >
                    {type.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </Animated.View>

          {/* Insulin Settings */}
          <Animated.View entering={FadeInDown.delay(200)} style={styles.section}>
            <Text style={styles.sectionTitle}>Insulin Settings</Text>

            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <Text style={styles.settingLabel}>Insulin-to-Carb Ratio (ICR)</Text>
                <Text style={styles.settingHint}>Grams per unit</Text>
              </View>
              <View style={styles.settingInputContainer}>
                <TextInput
                  style={styles.settingInput}
                  value={editedProfile.insulin_to_carb_ratio.toString()}
                  onChangeText={(text) => handleChange('insulin_to_carb_ratio', parseFloat(text) || 0)}
                  keyboardType="numeric"
                />
                <Text style={styles.settingUnit}>g</Text>
              </View>
            </View>

            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <Text style={styles.settingLabel}>Correction Factor (ISF)</Text>
                <Text style={styles.settingHint}>mg/dL per unit</Text>
              </View>
              <View style={styles.settingInputContainer}>
                <TextInput
                  style={styles.settingInput}
                  value={editedProfile.correction_factor.toString()}
                  onChangeText={(text) => handleChange('correction_factor', parseFloat(text) || 0)}
                  keyboardType="numeric"
                />
                <Text style={styles.settingUnit}>mg/dL</Text>
              </View>
            </View>

            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <Text style={styles.settingLabel}>Target Glucose</Text>
                <Text style={styles.settingHint}>Your target BG</Text>
              </View>
              <View style={styles.settingInputContainer}>
                <TextInput
                  style={styles.settingInput}
                  value={editedProfile.target_glucose.toString()}
                  onChangeText={(text) => handleChange('target_glucose', parseFloat(text) || 0)}
                  keyboardType="numeric"
                />
                <Text style={styles.settingUnit}>mg/dL</Text>
              </View>
            </View>
          </Animated.View>

          {/* Safety Settings */}
          <Animated.View entering={FadeInDown.delay(300)} style={styles.section}>
            <Text style={styles.sectionTitle}>Safety Settings</Text>

            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <Text style={styles.settingLabel}>Maximum Bolus</Text>
                <Text style={styles.settingHint}>Safety limit</Text>
              </View>
              <View style={styles.settingInputContainer}>
                <TextInput
                  style={styles.settingInput}
                  value={editedProfile.max_bolus.toString()}
                  onChangeText={(text) => handleChange('max_bolus', parseFloat(text) || 0)}
                  keyboardType="numeric"
                />
                <Text style={styles.settingUnit}>units</Text>
              </View>
            </View>

            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <Text style={styles.settingLabel}>Active Insulin Duration</Text>
                <Text style={styles.settingHint}>How long insulin is active</Text>
              </View>
              <View style={styles.settingInputContainer}>
                <TextInput
                  style={styles.settingInput}
                  value={editedProfile.active_insulin_duration.toString()}
                  onChangeText={(text) => handleChange('active_insulin_duration', parseFloat(text) || 0)}
                  keyboardType="numeric"
                />
                <Text style={styles.settingUnit}>hours</Text>
              </View>
            </View>
          </Animated.View>

          {/* Other Actions */}
          <Animated.View entering={FadeInDown.delay(400)} style={styles.section}>
            <TouchableOpacity style={styles.resetButton} onPress={handleReset}>
              <Ionicons name="refresh" size={20} color="#F44336" />
              <Text style={styles.resetButtonText}>Reset Onboarding</Text>
            </TouchableOpacity>
          </Animated.View>

          {/* App Info */}
          <Animated.View entering={FadeInDown.delay(500)} style={styles.appInfo}>
            <Text style={styles.appInfoTitle}>Sweet Snap</Text>
            <Text style={styles.appInfoVersion}>Version 1.0.0</Text>
            <Text style={styles.appInfoDisclaimer}>
              This app provides decision support only. Always confirm with your healthcare provider before dosing.
            </Text>
          </Animated.View>
        </ScrollView>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1A1A1A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#FFF',
  },
  saveButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: '#6C63FF',
  },
  saveButtonDisabled: {
    backgroundColor: '#333',
  },
  saveButtonText: {
    color: '#FFF',
    fontWeight: '600',
  },
  saveButtonTextDisabled: {
    color: '#666',
  },
  scrollContent: {
    padding: 24,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFF',
    marginBottom: 16,
  },
  optionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  optionChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#1A1A1A',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  optionChipSelected: {
    borderColor: '#6C63FF',
    backgroundColor: 'rgba(108, 99, 255, 0.15)',
  },
  optionChipText: {
    color: '#888',
    fontWeight: '500',
  },
  optionChipTextSelected: {
    color: '#6C63FF',
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 16,
    marginBottom: 10,
  },
  settingInfo: {
    flex: 1,
  },
  settingLabel: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '500',
  },
  settingHint: {
    color: '#666',
    fontSize: 12,
    marginTop: 2,
  },
  settingInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  settingInput: {
    backgroundColor: '#2A2A2A',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minWidth: 60,
    textAlign: 'center',
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  settingUnit: {
    color: '#888',
    fontSize: 14,
    minWidth: 45,
  },
  resetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(244, 67, 54, 0.1)',
    padding: 16,
    borderRadius: 12,
  },
  resetButtonText: {
    color: '#F44336',
    fontWeight: '600',
  },
  appInfo: {
    alignItems: 'center',
    marginTop: 20,
  },
  appInfoTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#6C63FF',
  },
  appInfoVersion: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  appInfoDisclaimer: {
    fontSize: 12,
    color: '#444',
    textAlign: 'center',
    marginTop: 16,
    lineHeight: 18,
    paddingHorizontal: 20,
  },
});
