import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useCaptureStore } from '../../src/store/captureStore';

export default function CaptureTab() {
  const router = useRouter();
  const [showDescriptionInput, setShowDescriptionInput] = useState(false);
  const [description, setDescription] = useState('');
  const [emptyStomach, setEmptyStomach] = useState(false);
  const { setTextDescription, setEmptyStomach: setStoreEmptyStomach, setIsExample, reset } = useCaptureStore();

  const handleCapture = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    // Store description and empty stomach in Zustand
    reset();
    setTextDescription(description || '');
    setStoreEmptyStomach(emptyStomach);
    setIsExample(false);
    router.push('/camera');
  };

  const handleExample = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    reset();
    setStoreEmptyStomach(emptyStomach);
    setIsExample(true);
    router.push('/analysis');
  };

  const toggleDescription = () => {
    Haptics.selectionAsync();
    setShowDescriptionInput(!showDescriptionInput);
    if (showDescriptionInput) {
      setDescription('');
    }
  };

  // Get time-aware messaging
  const hour = new Date().getHours();
  const isEvening = hour >= 18;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'} 
        style={styles.keyboardView}
      >
        <Animated.View entering={FadeIn} style={styles.content}>
          <Text style={styles.title}>Capture Your Meal</Text>
          <Text style={styles.subtitle}>
            {isEvening 
              ? 'Evening meal? Take your time — we\'ll help you figure it out.'
              : 'Take a photo to estimate carbs & insulin'}
          </Text>

          {/* Main Camera Button */}
          <Animated.View entering={FadeInDown.delay(100)}>
            <TouchableOpacity style={styles.cameraButton} onPress={handleCapture} activeOpacity={0.9}>
              <View style={styles.cameraButtonInner}>
                <Ionicons name="camera" size={64} color="#FFF" />
                <Text style={styles.cameraButtonText}>Snap Photo</Text>
              </View>
            </TouchableOpacity>
          </Animated.View>

          {/* Empty Stomach Toggle */}
          <Animated.View entering={FadeInDown.delay(150)}>
            <TouchableOpacity 
              style={[styles.toggleCard, emptyStomach && styles.toggleCardActive]} 
              onPress={() => { Haptics.selectionAsync(); setEmptyStomach(!emptyStomach); }}
            >
              <Ionicons 
                name={emptyStomach ? 'checkmark-circle' : 'ellipse-outline'} 
                size={24} 
                color={emptyStomach ? '#FF9800' : '#666'} 
              />
              <View style={styles.toggleText}>
                <Text style={styles.toggleTitle}>Empty stomach</Text>
                <Text style={styles.toggleSubtitle}>Faster absorption — may affect timing</Text>
              </View>
            </TouchableOpacity>
          </Animated.View>

          {/* Description Toggle */}
          <Animated.View entering={FadeInDown.delay(175)}>
            <TouchableOpacity 
              style={[styles.descriptionToggle, showDescriptionInput && styles.descriptionToggleActive]} 
              onPress={toggleDescription}
            >
              <Ionicons 
                name={showDescriptionInput ? 'close-circle' : 'text'} 
                size={20} 
                color={showDescriptionInput ? '#6C63FF' : '#888'} 
              />
              <Text style={[styles.descriptionToggleText, showDescriptionInput && styles.descriptionToggleTextActive]}>
                {showDescriptionInput ? 'Remove description' : 'Add description for better accuracy'}
              </Text>
            </TouchableOpacity>
          </Animated.View>

          {/* Description Input */}
          {showDescriptionInput && (
            <Animated.View entering={FadeInDown} style={styles.descriptionContainer}>
              <TextInput
                style={styles.descriptionInput}
                value={description}
                onChangeText={setDescription}
                placeholder="e.g., Pasta with chicken and vegetables, medium portion"
                placeholderTextColor="#666"
                multiline
                maxLength={200}
              />
              <Text style={styles.charCount}>{description.length}/200</Text>
            </Animated.View>
          )}

          {/* Example Meal */}
          <Animated.View entering={FadeInDown.delay(200)}>
            <TouchableOpacity style={styles.exampleButton} onPress={handleExample}>
              <Ionicons name="restaurant" size={24} color="#6C63FF" />
              <View style={styles.exampleTextContainer}>
                <Text style={styles.exampleTitle}>Try Example Meal</Text>
                <Text style={styles.exampleSubtitle}>See how it works</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#666" />
            </TouchableOpacity>
          </Animated.View>

          {/* Tips */}
          <Animated.View entering={FadeInDown.delay(300)} style={styles.tipsContainer}>
            <Text style={styles.tipsTitle}>Tips for best results</Text>
            <View style={styles.tipRow}>
              <Ionicons name="sunny" size={16} color="#888" />
              <Text style={styles.tipText}>Good lighting helps accuracy</Text>
            </View>
            <View style={styles.tipRow}>
              <Ionicons name="expand" size={16} color="#888" />
              <Text style={styles.tipText}>Include all food items in frame</Text>
            </View>
            <View style={styles.tipRow}>
              <Ionicons name="text" size={16} color="#888" />
              <Text style={styles.tipText}>Add a description for better results</Text>
            </View>
            {isEvening && (
              <View style={[styles.tipRow, styles.eveningTip]}>
                <Ionicons name="moon" size={16} color="#9C88FF" />
                <Text style={[styles.tipText, { color: '#9C88FF' }]}>Evening meals hit differently — we account for that</Text>
              </View>
            )}
          </Animated.View>
        </Animated.View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0A' },
  keyboardView: { flex: 1 },
  content: { flex: 1, padding: 24, justifyContent: 'center' },
  title: { fontSize: 32, fontWeight: '700', color: '#FFF', textAlign: 'center' },
  subtitle: { fontSize: 16, color: '#888', textAlign: 'center', marginTop: 8, marginBottom: 32, lineHeight: 22 },
  
  // Camera Button
  cameraButton: { backgroundColor: '#6C63FF', borderRadius: 32, marginBottom: 16 },
  cameraButtonInner: { padding: 40, alignItems: 'center' },
  cameraButtonText: { fontSize: 20, fontWeight: '600', color: '#FFF', marginTop: 12 },
  
  // Toggle Card
  toggleCard: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#1A1A1A', 
    borderRadius: 16, 
    padding: 16, 
    marginBottom: 12,
    gap: 12,
    borderWidth: 2,
    borderColor: 'transparent'
  },
  toggleCardActive: { 
    borderColor: '#FF9800', 
    backgroundColor: 'rgba(255, 152, 0, 0.1)' 
  },
  toggleText: { flex: 1 },
  toggleTitle: { color: '#FFF', fontSize: 16, fontWeight: '600' },
  toggleSubtitle: { color: '#888', fontSize: 13, marginTop: 2 },
  
  // Description Toggle
  descriptionToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 4,
    marginBottom: 8,
  },
  descriptionToggleActive: {},
  descriptionToggleText: { color: '#888', fontSize: 14 },
  descriptionToggleTextActive: { color: '#6C63FF' },
  
  // Description Input
  descriptionContainer: { marginBottom: 16 },
  descriptionInput: {
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 16,
    color: '#FFF',
    fontSize: 15,
    minHeight: 80,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: '#6C63FF',
  },
  charCount: { color: '#666', fontSize: 12, textAlign: 'right', marginTop: 4 },
  
  // Example Button
  exampleButton: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1A1A1A', borderRadius: 16, padding: 16, gap: 12, marginBottom: 24 },
  exampleTextContainer: { flex: 1 },
  exampleTitle: { fontSize: 16, fontWeight: '600', color: '#FFF' },
  exampleSubtitle: { fontSize: 13, color: '#888', marginTop: 2 },
  
  // Tips
  tipsContainer: { backgroundColor: '#1A1A1A', borderRadius: 16, padding: 16 },
  tipsTitle: { fontSize: 14, fontWeight: '600', color: '#888', marginBottom: 12 },
  tipRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  tipText: { color: '#666', fontSize: 13 },
  eveningTip: { marginTop: 4, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#2A2A2A' },
});
