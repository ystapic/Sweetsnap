import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useUser, UserProfile } from '../src/context/UserContext';
import { useAuth } from '../src/context/AuthContext';
import axios from 'axios';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

const INSULIN_TYPES = [
  { id: 'humalog', name: 'Humalog' },
  { id: 'novolog', name: 'NovoLog' },
  { id: 'apidra', name: 'Apidra' },
  { id: 'rapid-acting', name: 'Other Rapid' },
];

export default function SettingsScreen() {
  const router = useRouter();
  const { profile, saveProfile, setOnboarded } = useUser();
  const { user, isDemoMode, setDemoMode, logout } = useAuth();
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
  const [cgmConnected, setCgmConnected] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    if (profile) {
      setEditedProfile(profile);
      setCgmConnected(profile.cgm_connected || false);
    }
  }, [profile]);

  const handleChange = (field: keyof UserProfile, value: string | number) => {
    setEditedProfile({ ...editedProfile, [field]: value });
    setHasChanges(true);
  };

  const handleSave = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await saveProfile({ ...editedProfile, cgm_connected: cgmConnected });
    setHasChanges(false);
    Alert.alert('Saved', 'Your settings have been updated.');
  };

  const handleGenerateMockCGM = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      await axios.post(`${API_URL}/api/cgm/generate-mock?hours=24`);
      Alert.alert('Success', 'Mock CGM data generated for the last 24 hours.');
    } catch (error) {
      Alert.alert('Error', 'Failed to generate mock data.');
    }
  };

  const handleReset = () => {
    Alert.alert('Reset Onboarding?', 'This will take you back to the setup process.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: async () => { await setOnboarded(false); router.replace('/onboarding'); } },
    ]);
  };

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: async () => { 
        await logout(); 
        router.replace('/login'); 
      }},
    ]);
  };

  const toggleDemoMode = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await setDemoMode(!isDemoMode);
    Alert.alert(
      isDemoMode ? 'Live Mode' : 'Demo Mode',
      isDemoMode 
        ? 'Switched to live mode with your real data.' 
        : 'Switched to demo mode with sample data.'
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.keyboardView}>
        {/* Header */}
        <Animated.View entering={FadeIn} style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => { Haptics.selectionAsync(); if (hasChanges) { Alert.alert('Unsaved Changes', 'Do you want to save your changes?', [{ text: 'Discard', style: 'destructive', onPress: () => router.back() }, { text: 'Save', onPress: () => handleSave().then(() => router.back()) }]); } else { router.back(); } }}>
            <Ionicons name="arrow-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Settings</Text>
          <TouchableOpacity style={[styles.saveButton, !hasChanges && styles.saveButtonDisabled]} onPress={handleSave} disabled={!hasChanges}>
            <Text style={[styles.saveButtonText, !hasChanges && styles.saveButtonTextDisabled]}>Save</Text>
          </TouchableOpacity>
        </Animated.View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Insulin Type */}
          <Animated.View entering={FadeInDown.delay(100)} style={styles.section}>
            <Text style={styles.sectionTitle}>Insulin Type</Text>
            <View style={styles.optionsGrid}>
              {INSULIN_TYPES.map((type) => (
                <TouchableOpacity key={type.id} style={[styles.optionChip, editedProfile.insulin_type === type.id && styles.optionChipSelected]} onPress={() => { Haptics.selectionAsync(); handleChange('insulin_type', type.id); }}>
                  <Text style={[styles.optionChipText, editedProfile.insulin_type === type.id && styles.optionChipTextSelected]}>{type.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </Animated.View>

          {/* Insulin Settings */}
          <Animated.View entering={FadeInDown.delay(200)} style={styles.section}>
            <Text style={styles.sectionTitle}>Insulin Settings</Text>
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}><Text style={styles.settingLabel}>ICR (I:C Ratio)</Text><Text style={styles.settingHint}>Grams per unit</Text></View>
              <View style={styles.settingInputContainer}>
                <TextInput style={styles.settingInput} value={editedProfile.insulin_to_carb_ratio.toString()} onChangeText={(text) => handleChange('insulin_to_carb_ratio', parseFloat(text) || 0)} keyboardType="numeric" />
                <Text style={styles.settingUnit}>g</Text>
              </View>
            </View>
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}><Text style={styles.settingLabel}>ISF (Correction)</Text><Text style={styles.settingHint}>mg/dL per unit</Text></View>
              <View style={styles.settingInputContainer}>
                <TextInput style={styles.settingInput} value={editedProfile.correction_factor.toString()} onChangeText={(text) => handleChange('correction_factor', parseFloat(text) || 0)} keyboardType="numeric" />
                <Text style={styles.settingUnit}>mg/dL</Text>
              </View>
            </View>
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}><Text style={styles.settingLabel}>Target BG</Text><Text style={styles.settingHint}>Your target glucose</Text></View>
              <View style={styles.settingInputContainer}>
                <TextInput style={styles.settingInput} value={editedProfile.target_glucose.toString()} onChangeText={(text) => handleChange('target_glucose', parseFloat(text) || 0)} keyboardType="numeric" />
                <Text style={styles.settingUnit}>mg/dL</Text>
              </View>
            </View>
          </Animated.View>

          {/* Safety Settings */}
          <Animated.View entering={FadeInDown.delay(300)} style={styles.section}>
            <Text style={styles.sectionTitle}>Safety Settings</Text>
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}><Text style={styles.settingLabel}>Max Bolus</Text><Text style={styles.settingHint}>Safety limit</Text></View>
              <View style={styles.settingInputContainer}>
                <TextInput style={styles.settingInput} value={editedProfile.max_bolus.toString()} onChangeText={(text) => handleChange('max_bolus', parseFloat(text) || 0)} keyboardType="numeric" />
                <Text style={styles.settingUnit}>units</Text>
              </View>
            </View>
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}><Text style={styles.settingLabel}>Active Insulin</Text><Text style={styles.settingHint}>Duration (hrs)</Text></View>
              <View style={styles.settingInputContainer}>
                <TextInput style={styles.settingInput} value={editedProfile.active_insulin_duration.toString()} onChangeText={(text) => handleChange('active_insulin_duration', parseFloat(text) || 0)} keyboardType="numeric" />
                <Text style={styles.settingUnit}>hours</Text>
              </View>
            </View>
          </Animated.View>

          {/* CGM / Apple Health */}
          <Animated.View entering={FadeInDown.delay(400)} style={styles.section}>
            <Text style={styles.sectionTitle}>Integrations Hub</Text>
            
            {/* Apple Health / CGM */}
            <TouchableOpacity style={[styles.integrationRow, cgmConnected && styles.integrationRowActive]} onPress={() => { Haptics.selectionAsync(); setCgmConnected(!cgmConnected); setHasChanges(true); }}>
              <View style={[styles.integrationIcon, { backgroundColor: cgmConnected ? 'rgba(76, 175, 80, 0.15)' : '#2A2A2A' }]}>
                <Ionicons name="fitness" size={22} color={cgmConnected ? '#4CAF50' : '#666'} />
              </View>
              <View style={styles.integrationInfo}>
                <Text style={styles.integrationLabel}>Apple Health</Text>
                <Text style={styles.integrationHint}>{cgmConnected ? 'Connected • Syncing glucose data' : 'Tap to connect CGM data'}</Text>
              </View>
              <Ionicons name={cgmConnected ? 'checkmark-circle' : 'chevron-forward'} size={22} color={cgmConnected ? '#4CAF50' : '#444'} />
            </TouchableOpacity>
            
            {/* Dexcom */}
            <TouchableOpacity style={styles.integrationRow} onPress={() => Alert.alert('Coming Soon', 'Dexcom integration will be available in a future update.')}>
              <View style={[styles.integrationIcon, { backgroundColor: '#2A2A2A' }]}>
                <Ionicons name="pulse" size={22} color="#00A0D6" />
              </View>
              <View style={styles.integrationInfo}>
                <Text style={styles.integrationLabel}>Dexcom</Text>
                <Text style={styles.integrationHint}>Connect your Dexcom CGM</Text>
              </View>
              <View style={styles.comingSoonBadge}><Text style={styles.comingSoonText}>SOON</Text></View>
            </TouchableOpacity>
            
            {/* Libre */}
            <TouchableOpacity style={styles.integrationRow} onPress={() => Alert.alert('Coming Soon', 'Libre integration will be available in a future update.')}>
              <View style={[styles.integrationIcon, { backgroundColor: '#2A2A2A' }]}>
                <Ionicons name="speedometer" size={22} color="#00AAE7" />
              </View>
              <View style={styles.integrationInfo}>
                <Text style={styles.integrationLabel}>FreeStyle Libre</Text>
                <Text style={styles.integrationHint}>Connect your Libre CGM</Text>
              </View>
              <View style={styles.comingSoonBadge}><Text style={styles.comingSoonText}>SOON</Text></View>
            </TouchableOpacity>
            
            {/* Nightscout */}
            <TouchableOpacity style={styles.integrationRow} onPress={() => Alert.alert('Coming Soon', 'Nightscout integration will be available in a future update.')}>
              <View style={[styles.integrationIcon, { backgroundColor: '#2A2A2A' }]}>
                <Ionicons name="cloud" size={22} color="#9C88FF" />
              </View>
              <View style={styles.integrationInfo}>
                <Text style={styles.integrationLabel}>Nightscout</Text>
                <Text style={styles.integrationHint}>Connect your Nightscout server</Text>
              </View>
              <View style={styles.comingSoonBadge}><Text style={styles.comingSoonText}>SOON</Text></View>
            </TouchableOpacity>
            
            {/* Demo Data */}
            <TouchableOpacity style={styles.demoDataButton} onPress={handleGenerateMockCGM}>
              <Ionicons name="flask" size={18} color="#6C63FF" />
              <Text style={styles.demoDataText}>Generate Demo CGM Data</Text>
            </TouchableOpacity>
          </Animated.View>
          
          {/* Notifications */}
          <Animated.View entering={FadeInDown.delay(450)} style={styles.section}>
            <Text style={styles.sectionTitle}>Notifications</Text>
            <View style={styles.notificationRow}>
              <View style={styles.notificationInfo}>
                <Text style={styles.settingLabel}>Evening Reminder</Text>
                <Text style={styles.settingHint}>Remind to log dinner</Text>
              </View>
              <View style={styles.notificationTime}>
                <Text style={styles.notificationTimeText}>7:00 PM</Text>
              </View>
            </View>
            <Text style={styles.notificationNote}>Push notifications require native build. Coming soon.</Text>
          </Animated.View>

          {/* Demo Mode Toggle */}
          <Animated.View entering={FadeInDown.delay(480)} style={styles.section}>
            <Text style={styles.sectionTitle}>Data Mode</Text>
            <TouchableOpacity style={[styles.integrationRow, isDemoMode && styles.integrationRowActive]} onPress={toggleDemoMode}>
              <View style={[styles.integrationIcon, { backgroundColor: isDemoMode ? 'rgba(255, 152, 0, 0.15)' : '#2A2A2A' }]}>
                <Ionicons name="flask" size={22} color={isDemoMode ? '#FF9800' : '#666'} />
              </View>
              <View style={styles.integrationInfo}>
                <Text style={styles.integrationLabel}>Demo Mode</Text>
                <Text style={styles.integrationHint}>{isDemoMode ? 'Using sample data • Tap to switch to live' : 'Tap to explore with sample data'}</Text>
              </View>
              <View style={[styles.toggleSwitch, isDemoMode && styles.toggleSwitchActive]}>
                <View style={[styles.toggleKnob, isDemoMode && styles.toggleKnobActive]} />
              </View>
            </TouchableOpacity>
            {isDemoMode && (
              <Text style={styles.demoModeNote}>Demo mode shows simulated data. Switch off to use your real data.</Text>
            )}
          </Animated.View>

          {/* Account Actions */}
          <Animated.View entering={FadeInDown.delay(500)} style={styles.section}>
            <Text style={styles.sectionTitle}>Account</Text>
            {user && (
              <View style={styles.accountInfo}>
                <Ionicons name="person-circle" size={40} color="#6C63FF" />
                <View style={styles.accountDetails}>
                  <Text style={styles.accountName}>{user.name || user.email}</Text>
                  <Text style={styles.accountEmail}>{user.email}</Text>
                </View>
              </View>
            )}
            <TouchableOpacity style={styles.resetButton} onPress={handleReset}>
              <Ionicons name="refresh" size={20} color="#FF9800" />
              <Text style={[styles.resetButtonText, { color: '#FF9800' }]}>Reset Onboarding</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.resetButton, styles.logoutButton]} onPress={handleLogout}>
              <Ionicons name="log-out-outline" size={20} color="#F44336" />
              <Text style={styles.resetButtonText}>Sign Out</Text>
            </TouchableOpacity>
          </Animated.View>

          {/* App Info */}
          <Animated.View entering={FadeInDown.delay(600)} style={styles.appInfo}>
            <Text style={styles.appInfoTitle}>Sweet Snap</Text>
            <Text style={styles.appInfoVersion}>Version 2.0.0</Text>
            <Text style={styles.appInfoDisclaimer}>This app provides decision support only. Always confirm with your healthcare provider before dosing.</Text>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0A' },
  keyboardView: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16 },
  backButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#1A1A1A', justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 20, fontWeight: '600', color: '#FFF' },
  saveButton: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 16, backgroundColor: '#6C63FF' },
  saveButtonDisabled: { backgroundColor: '#333' },
  saveButtonText: { color: '#FFF', fontWeight: '600' },
  saveButtonTextDisabled: { color: '#666' },
  scrollContent: { padding: 20, paddingBottom: 40 },
  section: { marginBottom: 32 },
  sectionTitle: { fontSize: 18, fontWeight: '600', color: '#FFF', marginBottom: 16 },
  optionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  optionChip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, backgroundColor: '#1A1A1A', borderWidth: 1, borderColor: 'transparent' },
  optionChipSelected: { borderColor: '#6C63FF', backgroundColor: 'rgba(108, 99, 255, 0.15)' },
  optionChipText: { color: '#888', fontWeight: '500' },
  optionChipTextSelected: { color: '#6C63FF' },
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#1A1A1A', borderRadius: 12, padding: 16, marginBottom: 10 },
  settingInfo: { flex: 1, marginRight: 16, minWidth: 80, maxWidth: 140 },
  settingLabel: { color: '#FFF', fontSize: 13, fontWeight: '600' },
  settingHint: { color: '#666', fontSize: 10, marginTop: 2 },
  settingInputContainer: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  settingInput: { backgroundColor: '#2A2A2A', borderRadius: 8, paddingHorizontal: 16, paddingVertical: 10, minWidth: 80, textAlign: 'center', color: '#FFF', fontSize: 18, fontWeight: '600' },
  settingUnit: { color: '#888', fontSize: 13, minWidth: 50 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1A1A1A', borderRadius: 12, padding: 16, gap: 12, marginBottom: 10, borderWidth: 2, borderColor: 'transparent' },
  toggleRowActive: { borderColor: '#4CAF50', backgroundColor: 'rgba(76, 175, 80, 0.1)' },
  toggleIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#2A2A2A', justifyContent: 'center', alignItems: 'center' },
  toggleInfo: { flex: 1 },
  toggleLabel: { color: '#FFF', fontSize: 15, fontWeight: '500' },
  toggleHint: { color: '#666', fontSize: 12, marginTop: 2 },
  mockButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#1A1A1A', borderRadius: 12, padding: 14 },
  mockButtonText: { color: '#6C63FF', fontSize: 14, fontWeight: '500' },
  
  // Integrations Hub
  integrationRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1A1A1A', borderRadius: 12, padding: 14, gap: 12, marginBottom: 8, borderWidth: 2, borderColor: 'transparent' },
  integrationRowActive: { borderColor: '#4CAF50', backgroundColor: 'rgba(76, 175, 80, 0.08)' },
  integrationIcon: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  integrationInfo: { flex: 1 },
  integrationLabel: { color: '#FFF', fontSize: 15, fontWeight: '500' },
  integrationHint: { color: '#666', fontSize: 12, marginTop: 2 },
  comingSoonBadge: { backgroundColor: 'rgba(156, 136, 255, 0.2)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  comingSoonText: { color: '#9C88FF', fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  demoDataButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: 'rgba(108, 99, 255, 0.1)', borderRadius: 12, padding: 12, marginTop: 8 },
  demoDataText: { color: '#6C63FF', fontSize: 13, fontWeight: '600' },
  
  // Notifications
  notificationRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#1A1A1A', borderRadius: 12, padding: 16, marginBottom: 8 },
  notificationInfo: { flex: 1 },
  notificationTime: { backgroundColor: '#2A2A2A', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  notificationTimeText: { color: '#FFF', fontSize: 14, fontWeight: '600' },
  notificationNote: { fontSize: 12, color: '#666', marginTop: 8, fontStyle: 'italic' },
  
  // Demo Mode Toggle
  toggleSwitch: { width: 50, height: 28, borderRadius: 14, backgroundColor: '#333', padding: 2 },
  toggleSwitchActive: { backgroundColor: '#FF9800' },
  toggleKnob: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#666' },
  toggleKnobActive: { backgroundColor: '#FFF', marginLeft: 'auto' },
  demoModeNote: { fontSize: 12, color: '#FF9800', marginTop: 8, fontStyle: 'italic' },
  
  // Account section
  accountInfo: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#1A1A1A', borderRadius: 12, padding: 16, marginBottom: 12 },
  accountDetails: { flex: 1 },
  accountName: { fontSize: 16, fontWeight: '600', color: '#FFF' },
  accountEmail: { fontSize: 13, color: '#888', marginTop: 2 },
  logoutButton: { marginTop: 8, backgroundColor: 'rgba(244, 67, 54, 0.1)' },
  
  resetButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: 'rgba(255, 152, 0, 0.1)', padding: 16, borderRadius: 12 },
  resetButtonText: { color: '#F44336', fontWeight: '600' },
  appInfo: { alignItems: 'center', marginTop: 20 },
  appInfoTitle: { fontSize: 20, fontWeight: '700', color: '#6C63FF' },
  appInfoVersion: { fontSize: 14, color: '#666', marginTop: 4 },
  appInfoDisclaimer: { fontSize: 12, color: '#444', textAlign: 'center', marginTop: 16, lineHeight: 18, paddingHorizontal: 20 },
});
