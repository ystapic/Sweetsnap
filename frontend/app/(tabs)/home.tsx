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
  last_insulin_suggestion: { min: number; max: number; timestamp: string } | null;
  cgm_trend: { value: number; trend: string; timestamp: string } | null;
  progress: { carbs_logged: number; meals_logged: number; stability_score: number };
  encouraging_message: string;
  cgm_connected: boolean;
}

export default function HomeTab() {
  const router = useRouter();
  const { profile } = useUser();
  const [homeData, setHomeData] = useState<HomeData | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadHomeData = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/home/overview`);
      setHomeData(response.data);
    } catch (error) {
      console.log('Error loading home data:', error);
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

  const renderProgressRing = (percent: number, label: string, color: string) => (
    <View style={styles.progressRing}>
      <View style={[styles.ringOuter, { borderColor: `${color}30` }]}>
        <View style={[styles.ringInner, { borderColor: color, borderTopColor: 'transparent', transform: [{ rotate: `${percent * 3.6}deg` }] }]} />
        <Text style={[styles.ringPercent, { color }]}>{percent}%</Text>
      </View>
      <Text style={styles.ringLabel}>{label}</Text>
    </View>
  );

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
            <Text style={styles.greeting}>Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}</Text>
            <Text style={styles.title}>Your Day</Text>
          </View>
          <TouchableOpacity style={styles.settingsButton} onPress={() => router.push('/settings')}>
            <Ionicons name="settings-outline" size={24} color="#FFF" />
          </TouchableOpacity>
        </Animated.View>

        {/* Encouraging Message */}
        {homeData?.encouraging_message && (
          <Animated.View entering={FadeInDown.delay(100)} style={styles.messageCard}>
            <Text style={styles.messageText}>{homeData.encouraging_message}</Text>
          </Animated.View>
        )}

        {/* CGM Trend (if connected) */}
        {homeData?.cgm_trend && (
          <Animated.View entering={FadeInDown.delay(150)} style={styles.cgmCard}>
            <View style={styles.cgmHeader}>
              <Ionicons name="pulse" size={20} color="#4CAF50" />
              <Text style={styles.cgmTitle}>Current Glucose</Text>
            </View>
            <View style={styles.cgmValueRow}>
              <Text style={styles.cgmValue}>{homeData.cgm_trend.value}</Text>
              <Text style={styles.cgmUnit}>mg/dL</Text>
              <Ionicons
                name={homeData.cgm_trend.trend === 'rising' ? 'arrow-up' : homeData.cgm_trend.trend === 'falling' ? 'arrow-down' : 'remove'}
                size={24}
                color={homeData.cgm_trend.trend === 'rising' ? '#FF9800' : homeData.cgm_trend.trend === 'falling' ? '#2196F3' : '#4CAF50'}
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

        {/* Progress Rings */}
        <Animated.View entering={FadeInDown.delay(300)} style={styles.progressCard}>
          <Text style={styles.progressTitle}>Daily Progress</Text>
          <View style={styles.progressRow}>
            {renderProgressRing(homeData?.progress?.carbs_logged || 0, 'Carbs', '#FF9800')}
            {renderProgressRing(homeData?.progress?.meals_logged || 0, 'Meals', '#4CAF50')}
            {renderProgressRing(homeData?.progress?.stability_score || 0, 'Stability', '#6C63FF')}
          </View>
        </Animated.View>

        {/* Last Insulin Suggestion */}
        {homeData?.last_insulin_suggestion && (
          <Animated.View entering={FadeInDown.delay(400)} style={styles.lastInsulinCard}>
            <View style={styles.lastInsulinHeader}>
              <Ionicons name="medical" size={20} color="#6C63FF" />
              <Text style={styles.lastInsulinTitle}>Last Suggestion</Text>
            </View>
            <Text style={styles.lastInsulinValue}>
              {homeData.last_insulin_suggestion.min} – {homeData.last_insulin_suggestion.max} units
            </Text>
          </Animated.View>
        )}

        {/* Quick Actions */}
        <Animated.View entering={FadeInDown.delay(500)} style={styles.quickActions}>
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

        {/* CGM Setup Prompt */}
        {!homeData?.cgm_connected && (
          <Animated.View entering={FadeInDown.delay(600)} style={styles.cgmSetupCard}>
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
  messageCard: { backgroundColor: '#1A1A2E', borderRadius: 16, padding: 16, marginBottom: 16, borderLeftWidth: 3, borderLeftColor: '#6C63FF' },
  messageText: { color: '#FFF', fontSize: 16, fontWeight: '500' },
  cgmCard: { backgroundColor: '#1A1A1A', borderRadius: 16, padding: 16, marginBottom: 16 },
  cgmHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  cgmTitle: { color: '#888', fontSize: 14 },
  cgmValueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  cgmValue: { fontSize: 48, fontWeight: '700', color: '#FFF' },
  cgmUnit: { fontSize: 16, color: '#888' },
  statsCard: { backgroundColor: '#1A1A1A', borderRadius: 16, padding: 20, marginBottom: 16 },
  statsTitle: { fontSize: 16, fontWeight: '600', color: '#FFF', marginBottom: 16 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around' },
  statItem: { alignItems: 'center' },
  statValue: { fontSize: 28, fontWeight: '700', color: '#FFF' },
  statLabel: { fontSize: 12, color: '#888', marginTop: 4 },
  statDivider: { width: 1, backgroundColor: '#333' },
  progressCard: { backgroundColor: '#1A1A1A', borderRadius: 16, padding: 20, marginBottom: 16 },
  progressTitle: { fontSize: 16, fontWeight: '600', color: '#FFF', marginBottom: 16 },
  progressRow: { flexDirection: 'row', justifyContent: 'space-around' },
  progressRing: { alignItems: 'center' },
  ringOuter: { width: 70, height: 70, borderRadius: 35, borderWidth: 6, justifyContent: 'center', alignItems: 'center' },
  ringInner: { position: 'absolute', width: 70, height: 70, borderRadius: 35, borderWidth: 6 },
  ringPercent: { fontSize: 16, fontWeight: '700' },
  ringLabel: { fontSize: 12, color: '#888', marginTop: 8 },
  lastInsulinCard: { backgroundColor: '#1A1A1A', borderRadius: 16, padding: 16, marginBottom: 16 },
  lastInsulinHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  lastInsulinTitle: { color: '#888', fontSize: 14 },
  lastInsulinValue: { fontSize: 24, fontWeight: '700', color: '#6C63FF' },
  quickActions: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  quickAction: { flex: 1, backgroundColor: '#1A1A1A', borderRadius: 16, padding: 20, alignItems: 'center', gap: 12 },
  quickActionIcon: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center' },
  quickActionText: { fontSize: 14, color: '#FFF', fontWeight: '500' },
  cgmSetupCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1A1A1A', borderRadius: 16, padding: 16, gap: 12 },
  cgmSetupText: { flex: 1 },
  cgmSetupTitle: { color: '#FFF', fontSize: 16, fontWeight: '600' },
  cgmSetupSubtitle: { color: '#888', fontSize: 13, marginTop: 2 },
});
