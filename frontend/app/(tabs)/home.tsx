import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import axios from 'axios';
import { useUser } from '../../src/context/UserContext';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface HomeData {
  total_carbs_today: number;
  total_insulin_today: number;
  meals_logged_today: number;
  streak_days: number;
  last_meal: { foods: any[]; carbs: number; time: string } | null;
  last_insulin_suggestion: { min: number; max: number; explanation?: string } | null;
  cgm_trend: { value: number; trend: string; source: string } | null;
  progress: { carbs_logged: number; meals_logged: number; stability_score: number };
  status: { status: string; message: string; tone: string };
  encouraging_message: string;
  evening_tip: string | null;
  is_evening: boolean;
  evening_mode_active: boolean;
  cgm_connected: boolean;
  glp1_enabled: boolean;
  quick_actions: { id: string; title: string; icon: string; route: string }[];
}

export default function HomeTab() {
  const router = useRouter();
  const { profile } = useUser();
  const [homeData, setHomeData] = useState<HomeData | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const getTimeGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  const loadHomeData = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/home/overview`);
      setHomeData(response.data);
    } catch (error) {
      console.log('Error loading home data:', error);
      // Provide fallback data so the screen never shows empty
      setHomeData({
        total_carbs_today: 0,
        total_insulin_today: 0,
        meals_logged_today: 0,
        streak_days: 0,
        last_meal: null,
        last_insulin_suggestion: null,
        cgm_trend: null,
        progress: { carbs_logged: 0, meals_logged: 0, stability_score: 0 },
        status: { status: 'ready', message: 'Ready when you are — snap your first meal', tone: 'neutral' },
        encouraging_message: "Let's get started! 🌟",
        evening_tip: null,
        is_evening: new Date().getHours() >= 18,
        evening_mode_active: new Date().getHours() >= 18,
        cgm_connected: false,
        glp1_enabled: false,
        quick_actions: [],
      });
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadHomeData();
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadHomeData();
    setRefreshing(false);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'stable': return '#4CAF50';
      case 'on_track': return '#6C63FF';
      case 'watch': return '#FF9800';
      case 'needs_attention': return '#F44336';
      default: return '#888';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'stable': return 'Stable';
      case 'on_track': return 'On Track';
      case 'watch': return 'Watch';
      case 'needs_attention': return 'Attention';
      default: return 'Ready';
    }
  };

  const getTrendIcon = (trend: string): keyof typeof Ionicons.glyphMap => {
    switch (trend) {
      case 'rising': return 'arrow-up';
      case 'falling': return 'arrow-down';
      default: return 'remove';
    }
  };

  const getTrendColor = (trend: string) => {
    switch (trend) {
      case 'rising': return '#FF9800';
      case 'falling': return '#2196F3';
      default: return '#4CAF50';
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6C63FF" />}
      >
        {/* Header */}
        <Animated.View entering={FadeIn} style={styles.header}>
          <View>
            <Text style={styles.greeting}>{getTimeGreeting()}</Text>
            <Text style={styles.title}>Your Day</Text>
          </View>
          <TouchableOpacity style={styles.settingsButton} onPress={() => router.push('/settings')}>
            <Ionicons name="settings-outline" size={24} color="#FFF" />
          </TouchableOpacity>
        </Animated.View>

        {/* Evening Mode Banner (if active) */}
        {homeData?.evening_mode_active && (
          <Animated.View entering={FadeInDown.delay(50)} style={styles.eveningBanner}>
            <View style={styles.eveningBannerLeft}>
              <Ionicons name="moon" size={20} color="#9C88FF" />
              <View>
                <Text style={styles.eveningBannerTitle}>Evening Mode Active</Text>
                <Text style={styles.eveningBannerSubtitle}>Extra care for evening meals</Text>
              </View>
            </View>
            <TouchableOpacity style={styles.eveningBannerCta}>
              <Text style={styles.eveningBannerCtaText}>Learn More</Text>
            </TouchableOpacity>
          </Animated.View>
        )}

        {/* Status Card */}
        <Animated.View entering={FadeInDown.delay(100)} style={styles.statusCard}>
          <View style={styles.statusHeader}>
            <View style={[styles.statusChip, { backgroundColor: getStatusColor(homeData?.status?.status || 'ready') + '20' }]}>
              <View style={[styles.statusDot, { backgroundColor: getStatusColor(homeData?.status?.status || 'ready') }]} />
              <Text style={[styles.statusLabel, { color: getStatusColor(homeData?.status?.status || 'ready') }]}>
                {getStatusLabel(homeData?.status?.status || 'ready')}
              </Text>
            </View>
            {homeData?.streak_days > 0 && (
              <View style={styles.streakBadge}>
                <Ionicons name="flame" size={16} color="#FF9800" />
                <Text style={styles.streakText}>{homeData.streak_days} day streak</Text>
              </View>
            )}
          </View>
          <Text style={styles.statusMessage}>{homeData?.status?.message || 'Ready when you are'}</Text>
        </Animated.View>

        {/* Evening Tip */}
        {homeData?.evening_tip && (
          <Animated.View entering={FadeInDown.delay(125)} style={styles.eveningTipCard}>
            <Ionicons name="bulb" size={18} color="#FFC107" />
            <Text style={styles.eveningTipText}>{homeData.evening_tip}</Text>
          </Animated.View>
        )}

        {/* CGM Trend (if available) */}
        {homeData?.cgm_trend && (
          <Animated.View entering={FadeInDown.delay(150)} style={styles.cgmCard}>
            <View style={styles.cgmHeader}>
              <Ionicons name="pulse" size={20} color="#4CAF50" />
              <Text style={styles.cgmTitle}>Current Glucose</Text>
              {homeData.cgm_trend.source === 'mock' && (
                <View style={styles.mockBadge}>
                  <Text style={styles.mockBadgeText}>Simulated</Text>
                </View>
              )}
            </View>
            <View style={styles.cgmValueRow}>
              <Text style={styles.cgmValue}>{homeData.cgm_trend.value}</Text>
              <Text style={styles.cgmUnit}>mg/dL</Text>
              <Ionicons
                name={getTrendIcon(homeData.cgm_trend.trend)}
                size={24}
                color={getTrendColor(homeData.cgm_trend.trend)}
              />
            </View>
          </Animated.View>
        )}

        {/* Today's Summary */}
        <Animated.View entering={FadeInDown.delay(175)} style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Today's Summary</Text>
          <View style={styles.summaryGrid}>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryValue}>{homeData?.total_carbs_today?.toFixed(0) || 0}g</Text>
              <Text style={styles.summaryLabel}>Carbs</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={[styles.summaryValue, { color: '#6C63FF' }]}>{homeData?.total_insulin_today?.toFixed(1) || 0}u</Text>
              <Text style={styles.summaryLabel}>Insulin</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={styles.summaryValue}>{homeData?.meals_logged_today || 0}</Text>
              <Text style={styles.summaryLabel}>Meals</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={[styles.summaryValue, { color: '#FF9800' }]}>{homeData?.streak_days || 0}</Text>
              <Text style={styles.summaryLabel}>Streak</Text>
            </View>
          </View>
        </Animated.View>

        {/* Last Meal Card */}
        {homeData?.last_meal && (
          <Animated.View entering={FadeInDown.delay(200)} style={styles.lastMealCard}>
            <View style={styles.lastMealHeader}>
              <Ionicons name="restaurant" size={18} color="#888" />
              <Text style={styles.lastMealTitle}>Last Meal</Text>
              <Text style={styles.lastMealTime}>{homeData.last_meal.time}</Text>
            </View>
            <Text style={styles.lastMealFoods}>
              {homeData.last_meal.foods.map((f: any) => f.name || f).join(', ') || 'Meal logged'}
            </Text>
            <Text style={styles.lastMealCarbs}>{homeData.last_meal.carbs?.toFixed(0)}g carbs</Text>
          </Animated.View>
        )}

        {/* Last Insulin Suggestion */}
        {homeData?.last_insulin_suggestion && (
          <Animated.View entering={FadeInDown.delay(225)} style={styles.lastInsulinCard}>
            <View style={styles.lastInsulinHeader}>
              <Ionicons name="medical" size={20} color="#6C63FF" />
              <Text style={styles.lastInsulinTitle}>Last Suggestion</Text>
            </View>
            <Text style={styles.lastInsulinValue}>
              {homeData.last_insulin_suggestion.min} – {homeData.last_insulin_suggestion.max} units
            </Text>
            {homeData.last_insulin_suggestion.explanation && (
              <Text style={styles.lastInsulinExplanation}>{homeData.last_insulin_suggestion.explanation}</Text>
            )}
            <TouchableOpacity style={styles.askCoachLink} onPress={() => router.push('/(tabs)/chat')}>
              <Ionicons name="chatbubbles-outline" size={14} color="#6C63FF" />
              <Text style={styles.askCoachText}>Ask Coach about this</Text>
            </TouchableOpacity>
          </Animated.View>
        )}

        {/* Encouraging Message */}
        {homeData?.encouraging_message && (
          <Animated.View entering={FadeInDown.delay(250)} style={[styles.messageCard, homeData?.is_evening && styles.messageCardEvening]}>
            <Text style={styles.messageText}>{homeData.encouraging_message}</Text>
          </Animated.View>
        )}

        {/* Quick Actions */}
        <Animated.View entering={FadeInDown.delay(275)} style={styles.quickActionsSection}>
          <Text style={styles.quickActionsTitle}>Quick Actions</Text>
          <View style={styles.quickActions}>
            <TouchableOpacity
              style={styles.quickAction}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                router.push('/camera');
              }}
            >
              <View style={[styles.quickActionIcon, { backgroundColor: 'rgba(108, 99, 255, 0.15)' }]}>
                <Ionicons name="camera" size={24} color="#6C63FF" />
              </View>
              <Text style={styles.quickActionText}>Snap Meal</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={styles.quickAction}
              onPress={() => {
                Haptics.selectionAsync();
                router.push('/analysis?isExample=true');
              }}
            >
              <View style={[styles.quickActionIcon, { backgroundColor: 'rgba(76, 175, 80, 0.15)' }]}>
                <Ionicons name="flask" size={24} color="#4CAF50" />
              </View>
              <Text style={styles.quickActionText}>Try Demo</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={styles.quickAction}
              onPress={() => {
                Haptics.selectionAsync();
                router.push('/(tabs)/chat');
              }}
            >
              <View style={[styles.quickActionIcon, { backgroundColor: 'rgba(255, 152, 0, 0.15)' }]}>
                <Ionicons name="chatbubbles" size={24} color="#FF9800" />
              </View>
              <Text style={styles.quickActionText}>Ask Coach</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>

        {/* GLP-1 Notice */}
        {homeData?.glp1_enabled && (
          <Animated.View entering={FadeInDown.delay(300)} style={styles.glp1Notice}>
            <Ionicons name="information-circle" size={18} color="#9C88FF" />
            <Text style={styles.glp1Text}>GLP-1 medication mode active. Appetite & digestion notes enabled.</Text>
          </Animated.View>
        )}

        {/* CGM Setup Prompt (if not connected) */}
        {!homeData?.cgm_connected && !homeData?.cgm_trend && (
          <Animated.View entering={FadeInDown.delay(325)}>
            <TouchableOpacity style={styles.cgmSetupCard} onPress={() => router.push('/settings')}>
              <Ionicons name="fitness" size={24} color="#FF9800" />
              <View style={styles.cgmSetupText}>
                <Text style={styles.cgmSetupTitle}>Connect CGM</Text>
                <Text style={styles.cgmSetupSubtitle}>Link Apple Health or use demo mode</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#666" />
            </TouchableOpacity>
          </Animated.View>
        )}

        {/* Safety Disclaimer */}
        <Animated.View entering={FadeInDown.delay(350)} style={styles.disclaimer}>
          <Ionicons name="shield-checkmark" size={14} color="#666" />
          <Text style={styles.disclaimerText}>
            Educational support only. Always consult your healthcare provider before dosing.
          </Text>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0A' },
  scrollContent: { padding: 20, paddingBottom: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  greeting: { fontSize: 14, color: '#888' },
  title: { fontSize: 28, fontWeight: '700', color: '#FFF' },
  settingsButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#1A1A1A', justifyContent: 'center', alignItems: 'center' },

  // Evening Banner
  eveningBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#1A1A2E', borderRadius: 16, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: '#2A2A4E' },
  eveningBannerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  eveningBannerTitle: { color: '#FFF', fontSize: 14, fontWeight: '600' },
  eveningBannerSubtitle: { color: '#888', fontSize: 12 },
  eveningBannerCta: { paddingHorizontal: 12, paddingVertical: 6, backgroundColor: 'rgba(156, 136, 255, 0.2)', borderRadius: 12 },
  eveningBannerCtaText: { color: '#9C88FF', fontSize: 12, fontWeight: '500' },

  // Status Card
  statusCard: { backgroundColor: '#1A1A1A', borderRadius: 20, padding: 20, marginBottom: 16 },
  statusHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  statusChip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, gap: 6 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusLabel: { fontSize: 13, fontWeight: '600' },
  statusMessage: { fontSize: 18, color: '#FFF', fontWeight: '600', lineHeight: 24 },
  streakBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255, 152, 0, 0.15)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  streakText: { color: '#FF9800', fontSize: 12, fontWeight: '600' },

  // Evening Tip
  eveningTipCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: 'rgba(255, 193, 7, 0.1)', borderRadius: 12, padding: 14, marginBottom: 16 },
  eveningTipText: { flex: 1, color: '#FFC107', fontSize: 13, lineHeight: 18 },

  // CGM Card
  cgmCard: { backgroundColor: '#1A1A1A', borderRadius: 16, padding: 16, marginBottom: 16 },
  cgmHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  cgmTitle: { color: '#888', fontSize: 14, flex: 1 },
  cgmValueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  cgmValue: { fontSize: 48, fontWeight: '700', color: '#FFF' },
  cgmUnit: { fontSize: 16, color: '#888' },
  mockBadge: { backgroundColor: 'rgba(255, 152, 0, 0.2)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  mockBadgeText: { color: '#FF9800', fontSize: 10, fontWeight: '600' },

  // Summary Card
  summaryCard: { backgroundColor: '#1A1A1A', borderRadius: 16, padding: 20, marginBottom: 16 },
  summaryTitle: { fontSize: 14, fontWeight: '600', color: '#888', marginBottom: 16 },
  summaryGrid: { flexDirection: 'row', justifyContent: 'space-around' },
  summaryItem: { alignItems: 'center', flex: 1 },
  summaryValue: { fontSize: 24, fontWeight: '700', color: '#FFF' },
  summaryLabel: { fontSize: 11, color: '#888', marginTop: 4 },
  summaryDivider: { width: 1, backgroundColor: '#333' },

  // Last Meal
  lastMealCard: { backgroundColor: '#1A1A1A', borderRadius: 16, padding: 16, marginBottom: 16 },
  lastMealHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  lastMealTitle: { color: '#888', fontSize: 14, flex: 1 },
  lastMealTime: { color: '#666', fontSize: 12 },
  lastMealFoods: { color: '#FFF', fontSize: 16, fontWeight: '500', marginBottom: 4 },
  lastMealCarbs: { color: '#6C63FF', fontSize: 14 },

  // Last Insulin
  lastInsulinCard: { backgroundColor: '#1A1A1A', borderRadius: 16, padding: 16, marginBottom: 16 },
  lastInsulinHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  lastInsulinTitle: { color: '#888', fontSize: 14 },
  lastInsulinValue: { fontSize: 24, fontWeight: '700', color: '#6C63FF', marginBottom: 8 },
  lastInsulinExplanation: { color: '#888', fontSize: 13, lineHeight: 18, marginBottom: 12 },
  askCoachLink: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  askCoachText: { color: '#6C63FF', fontSize: 13, fontWeight: '500' },

  // Message Card
  messageCard: { backgroundColor: '#1A1A2E', borderRadius: 16, padding: 16, marginBottom: 16, borderLeftWidth: 3, borderLeftColor: '#6C63FF' },
  messageCardEvening: { borderLeftColor: '#9C88FF' },
  messageText: { color: '#FFF', fontSize: 16, fontWeight: '500' },

  // Quick Actions
  quickActionsSection: { marginBottom: 16 },
  quickActionsTitle: { fontSize: 14, fontWeight: '600', color: '#888', marginBottom: 12 },
  quickActions: { flexDirection: 'row', gap: 12 },
  quickAction: { flex: 1, backgroundColor: '#1A1A1A', borderRadius: 16, padding: 16, alignItems: 'center', gap: 10 },
  quickActionIcon: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center' },
  quickActionText: { fontSize: 12, color: '#FFF', fontWeight: '500', textAlign: 'center' },

  // GLP-1 Notice
  glp1Notice: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(156, 136, 255, 0.1)', borderRadius: 12, padding: 12, marginBottom: 16 },
  glp1Text: { flex: 1, color: '#9C88FF', fontSize: 12 },

  // CGM Setup
  cgmSetupCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1A1A1A', borderRadius: 16, padding: 16, gap: 12, marginBottom: 16 },
  cgmSetupText: { flex: 1 },
  cgmSetupTitle: { color: '#FFF', fontSize: 16, fontWeight: '600' },
  cgmSetupSubtitle: { color: '#888', fontSize: 13, marginTop: 2 },

  // Disclaimer
  disclaimer: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 8 },
  disclaimerText: { flex: 1, color: '#666', fontSize: 11, lineHeight: 16 },
});
