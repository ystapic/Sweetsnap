import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

export default function CaptureTab() {
  const router = useRouter();

  const handleCapture = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    router.push('/camera');
  };

  const handleExample = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push('/analysis?isExample=true');
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Animated.View entering={FadeIn} style={styles.content}>
        <Text style={styles.title}>Capture Your Meal</Text>
        <Text style={styles.subtitle}>Take a photo to estimate carbs & insulin</Text>

        {/* Main Camera Button */}
        <Animated.View entering={FadeInDown.delay(100)}>
          <TouchableOpacity style={styles.cameraButton} onPress={handleCapture} activeOpacity={0.9}>
            <View style={styles.cameraButtonInner}>
              <Ionicons name="camera" size={64} color="#FFF" />
              <Text style={styles.cameraButtonText}>Snap Photo</Text>
            </View>
          </TouchableOpacity>
        </Animated.View>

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
        </Animated.View>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0A' },
  content: { flex: 1, padding: 24, justifyContent: 'center' },
  title: { fontSize: 32, fontWeight: '700', color: '#FFF', textAlign: 'center' },
  subtitle: { fontSize: 16, color: '#888', textAlign: 'center', marginTop: 8, marginBottom: 40 },
  cameraButton: { backgroundColor: '#6C63FF', borderRadius: 32, marginBottom: 24 },
  cameraButtonInner: { padding: 40, alignItems: 'center' },
  cameraButtonText: { fontSize: 20, fontWeight: '600', color: '#FFF', marginTop: 12 },
  exampleButton: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1A1A1A', borderRadius: 16, padding: 16, gap: 12, marginBottom: 32 },
  exampleTextContainer: { flex: 1 },
  exampleTitle: { fontSize: 16, fontWeight: '600', color: '#FFF' },
  exampleSubtitle: { fontSize: 13, color: '#888', marginTop: 2 },
  tipsContainer: { backgroundColor: '#1A1A1A', borderRadius: 16, padding: 16 },
  tipsTitle: { fontSize: 14, fontWeight: '600', color: '#888', marginBottom: 12 },
  tipRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  tipText: { color: '#666', fontSize: 13 },
});
