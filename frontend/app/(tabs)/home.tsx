import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import axios from 'axios';
import { useUser } from '../../src/context/UserContext';

const { width } = Dimensions.get('window');
const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface HomeData {
  total_carbs_today: number;
  total_insulin_today: number;
  meals_logged_today: number;
  last_meal: { foods: any[]; carbs: number; time: string } | null;
  last_insulin_suggestion: { min: number; max: number; timestamp: string } | null;
  cgm_trend: { value: number; trend: string; timestamp: string } | null;
  progress: { carbs_logged: number; meals_logged: number; stability_score: number };
  status: { status: string; message: string; tone: string };
  encouraging_message: string;
  evening_tip: string | null;
  is_evening: boolean;
  cgm_connected: boolean;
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
        last_meal: null,
        last_insulin_suggestion: null,
        cgm_trend: null,
        progress: { carbs_logged: 0, meals_logged: 0, stability_score: 0 },
        status: { status: 'ready', message: 'Ready when you are — snap your first meal', tone: 'neutral' },
        encouraging_message: "Let's get started! 🌟",
        evening_tip: null,
        is_evening: new Date().getHours() >= 18,
        cgm_connected: false,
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
      default: return '#888';
    }
  };

  const getTrendIcon = (trend: string) => {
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

        {/* Status Card - Always shows something useful */}
        <Animated.View entering={FadeInDown.delay(100)} style={[
          styles.statusCard,
          homeData?.is_evening && styles.statusCardEvening
        ]}>
          <View style={styles.statusHeader}>
            <View style={[styles.statusDot, { backgroundColor: getStatusColor(homeData?.status?.status || 'ready') }]} />
            <Text style={styles.statusLabel}>
              {homeData?.status?.status === 'stable' ? 'Stable' : 
               homeData?.status?.status === 'on_track' ? 'On Track' : 'Ready'}
            </Text>
          </View>
          <Text style={styles.statusMessage}>{homeData?.status?.message || 'Ready when you are'}</Text>
          {homeData?.is_evening && (
            <View style={styles.eveningBadge}>
              <Ionicons name="moon" size={14} color="#9C88FF" />
              <Text style={styles.eveningBadgeText}>Evening mode</Text>
            </View>
          )}
        </Animated.View>

        {/* Evening Tip (only in evening) */}
        {homeData?.evening_tip && (
          <Animated.View entering={FadeInDown.delay(150)} style={styles.eveningTipCard}>
            <Ionicons name="bulb" size={18} color="#FFC107" />
            <Text style={styles.eveningTipText}>{homeData.evening_tip}</Text>
          </Animated.View>
        )}

        {/* CGM Trend (if connected) */}
        {homeData?.cgm_trend && (
          <Animated.View entering={FadeInDown.delay(175)} style={styles.cgmCard}>
            <View style={styles.cgmHeader}>
              <Ionicons name="pulse" size={20} color="#4CAF50" />
              <Text style={styles.cgmTitle}>Current Glucose</Text>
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

        {/* Today's Stats */}
        <Animated.View entering={FadeInDown.delay(200)} style={styles.statsCard}>
          <Text style={styles.statsTitle}>Today's Summary</Text>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{homeData?.total_carbs_today?.toFixed(0) || 0}g</Text>
              <Text style={styles.statLabel}>Carbs</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: '#6C63FF' }]}>{homeData?.total_insulin_today?.toFixed(1) || 0}u</Text>
              <Text style={styles.statLabel}>Insulin</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{homeData?.meals_logged_today || 0}</Text>
              <Text style={styles.statLabel}>Meals</Text>
            </View>
          </View>
        </Animated.View>

        {/* Last Meal (if exists) */}
        {homeData?.last_meal && (
          <Animated.View entering={FadeInDown.delay(250)} style={styles.lastMealCard}>
            <View style={styles.lastMealHeader}>
              <Ionicons name="restaurant" size={18} color="#888" />
              <Text style={styles.lastMealTitle}>Last Meal</Text>
              <Text style={styles.lastMealTime}>{homeData.last_meal.time}</Text>
            </View>
            <Text style={styles.lastMealFoods}>
              {homeData.last_meal.foods.map(f => f.name).join(', ')}
            </Text>
            <Text style={styles.lastMealCarbs}>{homeData.last_meal.carbs?.toFixed(0)}g carbs</Text>
          </Animated.View>
        )}

        {/* Last Insulin Suggestion */}
        {homeData?.last_insulin_suggestion && (
          <Animated.View entering={FadeInDown.delay(300)} style={styles.lastInsulinCard}>
            <View style={styles.lastInsulinHeader}>
              <Ionicons name="medical" size={20} color="#6C63FF" />
              <Text style={styles.lastInsulinTitle}>Last Suggestion</Text>
            </View>
            <Text style={styles.lastInsulinValue}>
              {homeData.last_insulin_suggestion.min} – {homeData.last_insulin_suggestion.max} units
            </Text>
          </Animated.View>
        )}

        {/* Encouraging Message */}
        {homeData?.encouraging_message && (
          <Animated.View entering={FadeInDown.delay(350)} style={[
            styles.messageCard,
            homeData?.is_evening && styles.messageCardEvening
          ]}>
            <Text style={styles.messageText}>{homeData.encouraging_message}</Text>
          </Animated.View>
        )}

        {/* Quick Actions */}
        <Animated.View entering={FadeInDown.delay(400)} style={styles.quickActions}>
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
              <Ionicons name="restaurant" size={24} color="#4CAF50" />
            </View>
            <Text style={styles.quickActionText}>Try Demo</Text>
          </TouchableOpacity>
        </Animated.View>

        {/* CGM Setup Prompt (only when not connected and not in evening) */}
        {!homeData?.cgm_connected && !homeData?.is_evening && (
          <Animated.View entering={FadeInDown.delay(450)} style={styles.cgmSetupCard}>
            <Ionicons name="fitness" size={24} color="#FF9800" />
            <View style={styles.cgmSetupText}>
              <Text style={styles.cgmSetupTitle}>Connect Your CGM</Text>
              <Text style={styles.cgmSetupSubtitle}>Link Apple Health for glucose insights</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#666" />
          </Animated.View>
        )}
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
  
  // Status Card
  statusCard: { backgroundColor: '#1A1A1A', borderRadius: 20, padding: 20, marginBottom: 16 },
  statusCardEvening: { backgroundColor: '#1A1A2E', borderWidth: 1, borderColor: '#2A2A4E' },
  statusHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
  statusLabel: { fontSize: 14, color: '#888', fontWeight: '500' },
  statusMessage: { fontSize: 18, color: '#FFF', fontWeight: '600', lineHeight: 24 },
  eveningBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12, backgroundColor: 'rgba(156, 136, 255, 0.1)', alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  eveningBadgeText: { fontSize: 12, color: '#9C88FF' },
  
  // Evening Tip
  eveningTipCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: 'rgba(255, 193, 7, 0.1)', borderRadius: 12, padding: 14, marginBottom: 16 },
  eveningTipText: { flex: 1, color: '#FFC107', fontSize: 13, lineHeight: 18 },
  
  // Message Card
  messageCard: { backgroundColor: '#1A1A2E', borderRadius: 16, padding: 16, marginBottom: 16, borderLeftWidth: 3, borderLeftColor: '#6C63FF' },
  messageCardEvening: { borderLeftColor: '#9C88FF' },
  messageText: { color: '#FFF', fontSize: 16, fontWeight: '500' },
  
  // CGM Card
  cgmCard: { backgroundColor: '#1A1A1A', borderRadius: 16, padding: 16, marginBottom: 16 },
  cgmHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  cgmTitle: { color: '#888', fontSize: 14 },
  cgmValueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  cgmValue: { fontSize: 48, fontWeight: '700', color: '#FFF' },
  cgmUnit: { fontSize: 16, color: '#888' },
  
  // Stats Card
  statsCard: { backgroundColor: '#1A1A1A', borderRadius: 16, padding: 20, marginBottom: 16 },
  statsTitle: { fontSize: 16, fontWeight: '600', color: '#FFF', marginBottom: 16 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around' },
  statItem: { alignItems: 'center' },
  statValue: { fontSize: 28, fontWeight: '700', color: '#FFF' },
  statLabel: { fontSize: 12, color: '#888', marginTop: 4 },
  statDivider: { width: 1, backgroundColor: '#333' },
  
  // Last Meal Card
  lastMealCard: { backgroundColor: '#1A1A1A', borderRadius: 16, padding: 16, marginBottom: 16 },
  lastMealHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  lastMealTitle: { color: '#888', fontSize: 14, flex: 1 },
  lastMealTime: { color: '#666', fontSize: 12 },
  lastMealFoods: { color: '#FFF', fontSize: 16, fontWeight: '500', marginBottom: 4 },
  lastMealCarbs: { color: '#6C63FF', fontSize: 14 },
  
  // Last Insulin Card
  lastInsulinCard: { backgroundColor: '#1A1A1A', borderRadius: 16, padding: 16, marginBottom: 16 },
  lastInsulinHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  lastInsulinTitle: { color: '#888', fontSize: 14 },
  lastInsulinValue: { fontSize: 24, fontWeight: '700', color: '#6C63FF' },
  
  // Quick Actions
  quickActions: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  quickAction: { flex: 1, backgroundColor: '#1A1A1A', borderRadius: 16, padding: 20, alignItems: 'center', gap: 12 },
  quickActionIcon: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center' },
  quickActionText: { fontSize: 14, color: '#FFF', fontWeight: '500' },
  
  // CGM Setup
  cgmSetupCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1A1A1A', borderRadius: 16, padding: 16, gap: 12 },
  cgmSetupText: { flex: 1 },
  cgmSetupTitle: { color: '#FFF', fontSize: 16, fontWeight: '600' },
  cgmSetupSubtitle: { color: '#888', fontSize: 13, marginTop: 2 },
});
