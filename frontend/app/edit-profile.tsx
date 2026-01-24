import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useAuth } from '../src/context/AuthContext';
import { useUser } from '../src/context/UserContext';
import axios from 'axios';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

const GENDER_OPTIONS = [
  { id: 'male', label: 'Male' },
  { id: 'female', label: 'Female' },
  { id: 'other', label: 'Other' },
  { id: 'prefer_not', label: 'Prefer not to say' },
];

const COUNTRY_OPTIONS = [
  'United States', 'United Kingdom', 'Canada', 'Australia', 
  'Germany', 'France', 'India', 'Brazil', 'Other'
];

export default function EditProfileScreen() {
  const router = useRouter();
  const { user, updateUser, isDemoMode } = useAuth();
  const { profile, saveProfile } = useUser();
  
  const [isLoading, setIsLoading] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  
  // Personal info
  const [fullName, setFullName] = useState(user?.full_name || user?.name || '');
  const [username, setUsername] = useState(user?.username || '');
  const [dateOfBirth, setDateOfBirth] = useState(user?.date_of_birth || '');
  const [gender, setGender] = useState(user?.gender || '');
  const [country, setCountry] = useState(user?.country || '');
  const [profilePicture, setProfilePicture] = useState(user?.picture || '');
  
  // Health settings
  const [icr, setIcr] = useState(profile?.insulin_to_carb_ratio?.toString() || '10');
  const [isf, setIsf] = useState(profile?.correction_factor?.toString() || '50');
  const [targetGlucose, setTargetGlucose] = useState(profile?.target_glucose?.toString() || '100');
  const [maxBolus, setMaxBolus] = useState(profile?.max_bolus?.toString() || '15');
  const [insulinType, setInsulinType] = useState(profile?.insulin_type || 'humalog');
  const [glp1Flag, setGlp1Flag] = useState(false);

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Please allow access to your photo library.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
        base64: true,
      });

      if (!result.canceled && result.assets[0]) {
        const base64Image = `data:image/jpeg;base64,${result.assets[0].base64}`;
        setProfilePicture(base64Image);
        setHasChanges(true);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (error) {
      console.error('Image picker error:', error);
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const handleSave = async () => {
    if (isDemoMode) {
      Alert.alert('Demo Mode', 'Profile changes are not saved in demo mode.');
      return;
    }

    setIsLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      // Update user personal info
      await updateUser({
        full_name: fullName,
        username,
        date_of_birth: dateOfBirth,
        gender,
        country,
        picture: profilePicture,
      });

      // Update health profile
      await saveProfile({
        ...profile,
        insulin_to_carb_ratio: parseFloat(icr) || 10,
        correction_factor: parseFloat(isf) || 50,
        target_glucose: parseFloat(targetGlucose) || 100,
        max_bolus: parseFloat(maxBolus) || 15,
        insulin_type: insulinType,
      });

      setHasChanges(false);
      Alert.alert('Saved!', 'Your profile has been updated.', [
        { text: 'OK', onPress: () => router.back() }
      ]);
    } catch (error) {
      console.error('Save error:', error);
      Alert.alert('Error', 'Failed to save profile. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleFieldChange = () => {
    setHasChanges(true);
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
              if (hasChanges) {
                Alert.alert('Unsaved Changes', 'Discard changes?', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Discard', style: 'destructive', onPress: () => router.back() }
                ]);
              } else {
                router.back();
              }
            }}
          >
            <Ionicons name="close" size={24} color="#FFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Edit Profile</Text>
          <TouchableOpacity 
            style={[styles.saveButton, !hasChanges && styles.saveButtonDisabled]} 
            onPress={handleSave}
            disabled={!hasChanges || isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="#FFF" size="small" />
            ) : (
              <Text style={[styles.saveButtonText, !hasChanges && styles.saveButtonTextDisabled]}>Save</Text>
            )}
          </TouchableOpacity>
        </Animated.View>

        <ScrollView 
          contentContainerStyle={styles.scrollContent} 
          showsVerticalScrollIndicator={false}
        >
          {/* Profile Picture */}
          <Animated.View entering={FadeInDown.delay(100)} style={styles.avatarSection}>
            <TouchableOpacity style={styles.avatarContainer} onPress={pickImage}>
              {profilePicture ? (
                <Image source={{ uri: profilePicture }} style={styles.avatarImage} />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Ionicons name="person" size={48} color="#6C63FF" />
                </View>
              )}
              <View style={styles.avatarEditBadge}>
                <Ionicons name="camera" size={16} color="#FFF" />
              </View>
            </TouchableOpacity>
            <Text style={styles.avatarHint}>Tap to change photo</Text>
          </Animated.View>

          {/* Personal Information */}
          <Animated.View entering={FadeInDown.delay(200)} style={styles.section}>
            <Text style={styles.sectionTitle}>Personal Information</Text>
            
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Full Name</Text>
              <TextInput
                style={styles.textInput}
                value={fullName}
                onChangeText={(text) => { setFullName(text); handleFieldChange(); }}
                placeholder="Enter your name"
                placeholderTextColor="#666"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Username</Text>
              <TextInput
                style={styles.textInput}
                value={username}
                onChangeText={(text) => { setUsername(text); handleFieldChange(); }}
                placeholder="Choose a username"
                placeholderTextColor="#666"
                autoCapitalize="none"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Date of Birth</Text>
              <TextInput
                style={styles.textInput}
                value={dateOfBirth}
                onChangeText={(text) => { setDateOfBirth(text); handleFieldChange(); }}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#666"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Gender</Text>
              <View style={styles.optionsRow}>
                {GENDER_OPTIONS.map((option) => (
                  <TouchableOpacity
                    key={option.id}
                    style={[styles.optionChip, gender === option.id && styles.optionChipSelected]}
                    onPress={() => { setGender(option.id); handleFieldChange(); Haptics.selectionAsync(); }}
                  >
                    <Text style={[styles.optionChipText, gender === option.id && styles.optionChipTextSelected]}>
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Country</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizontalScroll}>
                {COUNTRY_OPTIONS.map((c) => (
                  <TouchableOpacity
                    key={c}
                    style={[styles.optionChip, country === c && styles.optionChipSelected]}
                    onPress={() => { setCountry(c); handleFieldChange(); Haptics.selectionAsync(); }}
                  >
                    <Text style={[styles.optionChipText, country === c && styles.optionChipTextSelected]}>{c}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </Animated.View>

          {/* Health Settings */}
          <Animated.View entering={FadeInDown.delay(300)} style={styles.section}>
            <Text style={styles.sectionTitle}>Diabetes Settings</Text>
            
            <View style={styles.settingsGrid}>
              <View style={styles.settingCard}>
                <Text style={styles.settingLabel}>ICR</Text>
                <Text style={styles.settingHint}>Insulin:Carb Ratio</Text>
                <View style={styles.settingInputRow}>
                  <Text style={styles.settingPrefix}>1:</Text>
                  <TextInput
                    style={styles.settingInput}
                    value={icr}
                    onChangeText={(text) => { setIcr(text); handleFieldChange(); }}
                    keyboardType="numeric"
                    placeholderTextColor="#666"
                  />
                </View>
              </View>

              <View style={styles.settingCard}>
                <Text style={styles.settingLabel}>ISF</Text>
                <Text style={styles.settingHint}>Correction Factor</Text>
                <TextInput
                  style={styles.settingInput}
                  value={isf}
                  onChangeText={(text) => { setIsf(text); handleFieldChange(); }}
                  keyboardType="numeric"
                  placeholderTextColor="#666"
                />
              </View>

              <View style={styles.settingCard}>
                <Text style={styles.settingLabel}>Target</Text>
                <Text style={styles.settingHint}>Blood Glucose</Text>
                <TextInput
                  style={styles.settingInput}
                  value={targetGlucose}
                  onChangeText={(text) => { setTargetGlucose(text); handleFieldChange(); }}
                  keyboardType="numeric"
                  placeholderTextColor="#666"
                />
              </View>

              <View style={styles.settingCard}>
                <Text style={styles.settingLabel}>Max Bolus</Text>
                <Text style={styles.settingHint}>Safety Limit</Text>
                <TextInput
                  style={styles.settingInput}
                  value={maxBolus}
                  onChangeText={(text) => { setMaxBolus(text); handleFieldChange(); }}
                  keyboardType="numeric"
                  placeholderTextColor="#666"
                />
              </View>
            </View>

            {/* GLP-1 Toggle */}
            <TouchableOpacity 
              style={[styles.toggleRow, glp1Flag && styles.toggleRowActive]}
              onPress={() => { setGlp1Flag(!glp1Flag); handleFieldChange(); Haptics.selectionAsync(); }}
            >
              <View style={styles.toggleInfo}>
                <Text style={styles.toggleLabel}>GLP-1 Medication</Text>
                <Text style={styles.toggleHint}>Ozempic, Wegovy, Mounjaro, etc.</Text>
              </View>
              <View style={[styles.toggleSwitch, glp1Flag && styles.toggleSwitchActive]}>
                <View style={[styles.toggleKnob, glp1Flag && styles.toggleKnobActive]} />
              </View>
            </TouchableOpacity>
          </Animated.View>

          {/* Quick Links */}
          <Animated.View entering={FadeInDown.delay(400)} style={styles.section}>
            <Text style={styles.sectionTitle}>More Settings</Text>
            
            <TouchableOpacity style={styles.linkRow} onPress={() => router.push('/integrations')}>
              <View style={[styles.linkIcon, { backgroundColor: 'rgba(108, 99, 255, 0.15)' }]}>
                <Ionicons name="fitness" size={20} color="#6C63FF" />
              </View>
              <Text style={styles.linkText}>CGM & Integrations</Text>
              <Ionicons name="chevron-forward" size={20} color="#666" />
            </TouchableOpacity>

            <TouchableOpacity style={styles.linkRow} onPress={() => router.push('/settings')}>
              <View style={[styles.linkIcon, { backgroundColor: 'rgba(255, 152, 0, 0.15)' }]}>
                <Ionicons name="settings" size={20} color="#FF9800" />
              </View>
              <Text style={styles.linkText}>App Settings</Text>
              <Ionicons name="chevron-forward" size={20} color="#666" />
            </TouchableOpacity>
          </Animated.View>

          {isDemoMode && (
            <Animated.View entering={FadeInDown.delay(500)} style={styles.demoNotice}>
              <Ionicons name="information-circle" size={20} color="#FF9800" />
              <Text style={styles.demoNoticeText}>Demo Mode: Changes won't be saved</Text>
            </Animated.View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0F' },
  keyboardView: { flex: 1 },
  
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
    borderRadius: 22,
    backgroundColor: '#1A1A2E',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '600', color: '#FFF' },
  saveButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: '#6C63FF',
  },
  saveButtonDisabled: { backgroundColor: '#333' },
  saveButtonText: { color: '#FFF', fontWeight: '600', fontSize: 15 },
  saveButtonTextDisabled: { color: '#666' },

  scrollContent: { padding: 20, paddingBottom: 40 },

  // Avatar Section
  avatarSection: { alignItems: 'center', marginBottom: 32 },
  avatarContainer: { position: 'relative' },
  avatarImage: { width: 100, height: 100, borderRadius: 50, borderWidth: 3, borderColor: '#6C63FF' },
  avatarPlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(108, 99, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#6C63FF',
  },
  avatarEditBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#6C63FF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#0A0A0F',
  },
  avatarHint: { fontSize: 13, color: '#888', marginTop: 8 },

  // Sections
  section: { marginBottom: 32 },
  sectionTitle: { fontSize: 12, fontWeight: '700', color: '#888', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 16 },

  // Input Groups
  inputGroup: { marginBottom: 20 },
  inputLabel: { fontSize: 14, fontWeight: '500', color: '#CCC', marginBottom: 8 },
  textInput: {
    backgroundColor: '#1A1A2E',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#FFF',
    borderWidth: 1,
    borderColor: '#2A2A4E',
  },

  // Options
  optionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  horizontalScroll: { marginHorizontal: -4 },
  optionChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#1A1A2E',
    borderWidth: 1,
    borderColor: '#2A2A4E',
    marginHorizontal: 4,
  },
  optionChipSelected: { borderColor: '#6C63FF', backgroundColor: 'rgba(108, 99, 255, 0.15)' },
  optionChipText: { color: '#888', fontWeight: '500', fontSize: 14 },
  optionChipTextSelected: { color: '#6C63FF' },

  // Settings Grid
  settingsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  settingCard: {
    width: '47%',
    backgroundColor: '#1A1A2E',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#2A2A4E',
  },
  settingLabel: { fontSize: 16, fontWeight: '700', color: '#FFF' },
  settingHint: { fontSize: 11, color: '#888', marginTop: 2, marginBottom: 12 },
  settingInputRow: { flexDirection: 'row', alignItems: 'center' },
  settingPrefix: { fontSize: 20, fontWeight: '600', color: '#6C63FF', marginRight: 4 },
  settingInput: {
    flex: 1,
    backgroundColor: '#2A2A4E',
    borderRadius: 8,
    padding: 12,
    fontSize: 20,
    fontWeight: '600',
    color: '#FFF',
    textAlign: 'center',
  },

  // Toggle
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A2E',
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#2A2A4E',
  },
  toggleRowActive: { borderColor: '#4CAF50', backgroundColor: 'rgba(76, 175, 80, 0.08)' },
  toggleInfo: { flex: 1 },
  toggleLabel: { fontSize: 15, fontWeight: '500', color: '#FFF' },
  toggleHint: { fontSize: 12, color: '#888', marginTop: 2 },
  toggleSwitch: { width: 50, height: 28, borderRadius: 14, backgroundColor: '#333', padding: 2, justifyContent: 'center' },
  toggleSwitchActive: { backgroundColor: '#4CAF50' },
  toggleKnob: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#666' },
  toggleKnobActive: { backgroundColor: '#FFF', alignSelf: 'flex-end' },

  // Links
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A2E',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    gap: 12,
  },
  linkIcon: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  linkText: { flex: 1, fontSize: 15, fontWeight: '500', color: '#FFF' },

  // Demo Notice
  demoNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 152, 0, 0.1)',
    borderRadius: 12,
    padding: 16,
    gap: 10,
  },
  demoNoticeText: { fontSize: 14, color: '#FF9800' },
});
