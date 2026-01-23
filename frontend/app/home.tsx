import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useUser } from '../src/context/UserContext';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeInDown, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import axios from 'axios';

const { width, height } = Dimensions.get('window');
const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

export default function HomeScreen() {
  const router = useRouter();
  const { profile } = useUser();
  const [recentMeals, setRecentMeals] = useState<any[]>([]);
  const scale = useSharedValue(1);

  useEffect(() => {
    loadRecentMeals();
  }, []);

  const loadRecentMeals = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/meals?limit=3`);
      setRecentMeals(response.data);
    } catch (error) {
      console.log('Error loading meals:', error);
    }
  };

  const handleCameraPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    scale.value = withSpring(0.95, {}, () => {
      scale.value = withSpring(1);
    });
    router.push('/camera');
  };

  const handleExampleMeal = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push('/analysis?isExample=true');
  };

  const animatedCameraStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <Animated.View entering={FadeIn.delay(100)} style={styles.header}>
          <View>
            <Text style={styles.greeting}>Hello</Text>
            <Text style={styles.title}>Ready to eat?</Text>
          </View>
          <TouchableOpacity
            style={styles.settingsButton}
            onPress={() => {
              Haptics.selectionAsync();
              router.push('/settings');
            }}
          >
            <Ionicons name="settings-outline" size={24} color="#FFF" />
          </TouchableOpacity>
        </Animated.View>

        {/* Main Camera Button */}
        <Animated.View entering={FadeInDown.delay(200)} style={styles.cameraSection}>
          <TouchableOpacity onPress={handleCameraPress} activeOpacity={0.9}>
            <Animated.View style={[styles.cameraButton, animatedCameraStyle]}>
              <View style={styles.cameraButtonInner}>
                <Ionicons name="camera" size={64} color="#FFF" />
                <Text style={styles.cameraButtonText}>Snap Your Meal</Text>
                <Text style={styles.cameraButtonSubtext}>Take a photo to estimate carbs & insulin</Text>
              </View>
            </Animated.View>
          </TouchableOpacity>
        </Animated.View>

        {/* Example Meal Button */}
        <Animated.View entering={FadeInDown.delay(300)}>
          <TouchableOpacity style={styles.exampleButton} onPress={handleExampleMeal}>
            <View style={styles.exampleContent}>
              <Ionicons name="restaurant" size={24} color="#6C63FF" />
              <View style={styles.exampleTextContainer}>
                <Text style={styles.exampleTitle}>Try Example Meal</Text>
                <Text style={styles.exampleSubtitle}>See how it works with a sample</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#666" />
          </TouchableOpacity>
        </Animated.View>

        {/* Profile Status */}
        {profile ? (
          <Animated.View entering={FadeInDown.delay(400)} style={styles.profileCard}>
            <View style={styles.profileHeader}>
              <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
              <Text style={styles.profileTitle}>Profile Ready</Text>
            </View>
            <View style={styles.profileStats}>
              <View style={styles.profileStat}>
                <Text style={styles.profileStatValue}>{profile.insulin_to_carb_ratio}g</Text>
                <Text style={styles.profileStatLabel}>ICR</Text>
              </View>
              <View style={styles.profileStatDivider} />
              <View style={styles.profileStat}>
                <Text style={styles.profileStatValue}>{profile.correction_factor}</Text>
                <Text style={styles.profileStatLabel}>ISF</Text>
              </View>
              <View style={styles.profileStatDivider} />
              <View style={styles.profileStat}>
                <Text style={styles.profileStatValue}>{profile.target_glucose}</Text>
                <Text style={styles.profileStatLabel}>Target</Text>
              </View>
            </View>
          </Animated.View>
        ) : (
          <Animated.View entering={FadeInDown.delay(400)} style={styles.warningCard}>
            <Ionicons name="warning" size={20} color="#FFC107" />
            <Text style={styles.warningText}>Complete your profile to get insulin recommendations</Text>
          </Animated.View>
        )}

        {/* Quick Actions */}
        <Animated.View entering={FadeInDown.delay(500)} style={styles.quickActions}>
          <TouchableOpacity
            style={styles.quickAction}
            onPress={() => {
              Haptics.selectionAsync();
              router.push('/history');
            }}
          >
            <View style={styles.quickActionIcon}>
              <Ionicons name="time" size={24} color="#6C63FF" />
            </View>
            <Text style={styles.quickActionText}>History</Text>
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
  scrollContent: {
    padding: 24,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 32,
  },
  greeting: {
    fontSize: 16,
    color: '#888',
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    color: '#FFF',
  },
  settingsButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#1A1A1A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cameraSection: {
    marginBottom: 20,
  },
  cameraButton: {
    backgroundColor: '#6C63FF',
    borderRadius: 32,
    overflow: 'hidden',
  },
  cameraButtonInner: {
    padding: 40,
    alignItems: 'center',
  },
  cameraButtonText: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFF',
    marginTop: 16,
  },
  cameraButtonSubtext: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.7)',
    marginTop: 8,
  },
  exampleButton: {
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  exampleContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  exampleTextContainer: {
    gap: 4,
  },
  exampleTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFF',
  },
  exampleSubtitle: {
    fontSize: 13,
    color: '#888',
  },
  profileCard: {
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  profileTitle: {
    fontSize: 14,
    color: '#4CAF50',
    fontWeight: '600',
  },
  profileStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  profileStat: {
    alignItems: 'center',
  },
  profileStatValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFF',
  },
  profileStatLabel: {
    fontSize: 12,
    color: '#888',
    marginTop: 4,
  },
  profileStatDivider: {
    width: 1,
    backgroundColor: '#333',
  },
  warningCard: {
    backgroundColor: 'rgba(255, 193, 7, 0.1)',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 20,
  },
  warningText: {
    flex: 1,
    color: '#FFC107',
    fontSize: 14,
  },
  quickActions: {
    flexDirection: 'row',
    gap: 12,
  },
  quickAction: {
    flex: 1,
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    gap: 12,
  },
  quickActionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(108, 99, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickActionText: {
    fontSize: 14,
    color: '#FFF',
    fontWeight: '500',
  },
});
