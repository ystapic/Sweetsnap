import React, { useState, useCallback } from 'react';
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
import Animated, { FadeIn, FadeInDown, FadeInRight } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import axios from 'axios';
import { useUser } from '../../src/context/UserContext';

const { width } = Dimensions.get('window');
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
}

// Progress Ring Component
const ProgressRing = ({ progress, size = 120, strokeWidth = 8, color = '#6C63FF' }: { progress: number; size?: number; strokeWidth?: number; color?: string }) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <Svg width={size} height={size}>
      <Defs>
        <LinearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor="#6C63FF" />
          <Stop offset="100%" stopColor="#9C88FF" />
        </LinearGradient>
      </Defs>
      <Circle
        stroke="#1A1A2E"
        fill="none"
        cx={size / 2}
        cy={size / 2}
        r={radius}
        strokeWidth={strokeWidth}
      />
      <Circle
        stroke="url(#gradient)"
        fill="none"
        cx={size / 2}
        cy={size / 2}
        r={radius}
        strokeWidth={strokeWidth}
        strokeDasharray={`${circumference} ${circumference}`}
        strokeDashoffset={strokeDashoffset}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </Svg>
  );
};

export default function HomeTab() {
  const router = useRouter();
  const { profile } = useUser();
  const [homeData, setHomeData] = useState<HomeData | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [badges, setBadges] = useState<any[]>([]);

  const getTimeGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return { greeting: 'Good morning', period: 'morning' };
    if (hour < 18) return { greeting: 'Good afternoon', period: 'afternoon' };
    return { greeting: 'Good evening', period: 'evening' };
  };

  const loadHomeData = async () => {
    try {
      const [homeRes, progressRes] = await Promise.all([
        axios.get(`${API_URL}/api/home/overview`),
        axios.get(`${API_URL}/api/progress`)
      ]);
      setHomeData(homeRes.data);
      setBadges(progressRes.data.badges || []);
    } catch (error) {
      console.log('Error loading home data:', error);
      setHomeData({
        total_carbs_today: 0,
        total_insulin_today: 0,
        meals_logged_today: 0,
        streak_days: 0,
        last_meal: null,
        last_insulin_suggestion: null,
        cgm_trend: null,
        progress: { carbs_logged: 0, meals_logged: 0, stability_score: 75 },
        status: { status: 'ready', message: 'Ready to start your day', tone: 'neutral' },
        encouraging_message: "Let's build your baseline 🌟",
        evening_tip: null,
        is_evening: new Date().getHours() >= 18,
        evening_mode_active: new Date().getHours() >= 18,
        cgm_connected: false,
        glp1_enabled: false,
      });
    }
  };

  useFocusEffect(useCallback(() => { loadHomeData(); }, []));

  const onRefresh = async () => {
    setRefreshing(true);
    await loadHomeData();
    setRefreshing(false);
  };

  const getStatusConfig = (status: string) => {
    switch (status) {
      case 'stable': return { label: 'ALL GOOD', color: '#4CAF50', bgColor: 'rgba(76, 175, 80, 0.15)' };
      case 'on_track': return { label: 'ON TRACK', color: '#6C63FF', bgColor: 'rgba(108, 99, 255, 0.15)' };
      case 'watch': return { label: 'WATCH', color: '#FF9800', bgColor: 'rgba(255, 152, 0, 0.15)' };
      default: return { label: 'READY', color: '#888', bgColor: 'rgba(136, 136, 136, 0.15)' };
    }
  };

  const { greeting, period } = getTimeGreeting();
  const statusConfig = getStatusConfig(homeData?.status?.status || 'ready');
  const stabilityScore = homeData?.progress?.stability_score || 75;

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
            <Text style={styles.greeting}>{greeting}</Text>
            <Text style={styles.heroTitle}>YOUR DAY</Text>
          </View>
          <TouchableOpacity style={styles.profileButton} onPress={() => router.push('/settings')}>
            <Ionicons name="person-circle" size={40} color="#6C63FF" />
          </TouchableOpacity>
        </Animated.View>

        {/* Hero Status Card */}
        <Animated.View entering={FadeInDown.delay(100)} style={styles.heroCard}>
          <View style={styles.heroCardGradient}>
            {/* Status Ring */}
            <View style={styles.statusRingContainer}>
              <ProgressRing progress={stabilityScore} size={140} strokeWidth={10} />
              <View style={styles.statusRingContent}>
                <Text style={[styles.statusLabel, { color: statusConfig.color }]}>{statusConfig.label}</Text>
                <Text style={styles.stabilityScore}>{stabilityScore}%</Text>
                <Text style={styles.stabilityLabel}>Stability</Text>
              </View>
            </View>
            
            {/* Status Message */}
            <Text style={styles.statusMessage}>{homeData?.status?.message || 'Ready when you are'}</Text>
            
            {/* Streak Badge */}
            {homeData?.streak_days > 0 && (
              <View style={styles.streakContainer}>
                <View style={styles.streakBadge}>
                  <Ionicons name="flame" size={20} color="#FF9800" />
                  <Text style={styles.streakNumber}>{homeData.streak_days}</Text>
                </View>
                <Text style={styles.streakLabel}>day streak</Text>
              </View>
            )}
          </View>
        </Animated.View>

        {/* Evening Mode Card */}
        {homeData?.evening_mode_active && (
          <Animated.View entering={FadeInDown.delay(150)} style={styles.eveningCard}>
            <View style={styles.eveningHeader}>
              <Ionicons name="moon" size={24} color="#9C88FF" />
              <Text style={styles.eveningTitle}>Evening Mode</Text>
            </View>
            <Text style={styles.eveningMessage}>
              {homeData.evening_tip || "Evening meals can hit differently. Take your time, and consider a gentle walk after dinner."}
            </Text>
          </Animated.View>
        )}

        {/* Today's Summary Grid */}
        <Animated.View entering={FadeInDown.delay(200)} style={styles.summarySection}>
          <Text style={styles.sectionTitle}>TODAY</Text>
          <View style={styles.summaryGrid}>
            <View style={styles.summaryTile}>
              <Text style={styles.summaryValue}>{homeData?.total_carbs_today?.toFixed(0) || 0}</Text>
              <Text style={styles.summaryUnit}>g carbs</Text>
            </View>
            <View style={styles.summaryTile}>
              <Text style={[styles.summaryValue, { color: '#6C63FF' }]}>{homeData?.total_insulin_today?.toFixed(1) || 0}</Text>
              <Text style={styles.summaryUnit}>units</Text>
            </View>
            <View style={styles.summaryTile}>
              <Text style={styles.summaryValue}>{homeData?.meals_logged_today || 0}</Text>
              <Text style={styles.summaryUnit}>meals</Text>
            </View>
          </View>
        </Animated.View>

        {/* CGM Card */}
        {homeData?.cgm_trend && (
          <Animated.View entering={FadeInDown.delay(225)} style={styles.cgmCard}>
            <View style={styles.cgmHeader}>
              <Ionicons name="pulse" size={20} color="#4CAF50" />
              <Text style={styles.cgmTitle}>Glucose</Text>
              {homeData.cgm_trend.source === 'mock' && (
                <View style={styles.mockBadge}><Text style={styles.mockText}>DEMO</Text></View>
              )}
            </View>
            <View style={styles.cgmContent}>
              <Text style={styles.cgmValue}>{homeData.cgm_trend.value}</Text>
              <Text style={styles.cgmUnit}>mg/dL</Text>
              <Ionicons
                name={homeData.cgm_trend.trend === 'rising' ? 'arrow-up' : homeData.cgm_trend.trend === 'falling' ? 'arrow-down' : 'remove'}
                size={28}
                color={homeData.cgm_trend.trend === 'rising' ? '#FF9800' : homeData.cgm_trend.trend === 'falling' ? '#2196F3' : '#4CAF50'}
              />
            </View>
          </Animated.View>
        )}

        {/* Last Meal Card */}
        {homeData?.last_meal && (
          <Animated.View entering={FadeInDown.delay(250)} style={styles.mealCard}>
            <View style={styles.mealHeader}>
              <Ionicons name="restaurant" size={20} color="#FF9800" />
              <Text style={styles.mealTitle}>Last Meal</Text>
              <Text style={styles.mealTime}>{homeData.last_meal.time}</Text>
            </View>
            <Text style={styles.mealFoods}>
              {homeData.last_meal.foods.map((f: any) => f.name || f).join(', ') || 'Meal logged'}
            </Text>
            <View style={styles.mealStats}>
              <Text style={styles.mealCarbs}>{homeData.last_meal.carbs?.toFixed(0)}g carbs</Text>
            </View>
          </Animated.View>
        )}

        {/* Last Suggestion Card */}
        {homeData?.last_insulin_suggestion && (
          <Animated.View entering={FadeInDown.delay(275)} style={styles.suggestionCard}>
            <View style={styles.suggestionHeader}>
              <Ionicons name="medical" size={20} color="#6C63FF" />
              <Text style={styles.suggestionTitle}>Last Suggestion</Text>
            </View>
            <Text style={styles.suggestionValue}>
              {homeData.last_insulin_suggestion.min} – {homeData.last_insulin_suggestion.max} units
            </Text>
            {homeData.last_insulin_suggestion.explanation && (
              <Text style={styles.suggestionExplanation}>{homeData.last_insulin_suggestion.explanation}</Text>
            )}
            <TouchableOpacity style={styles.coachLink} onPress={() => router.push('/(tabs)/chat')}>
              <Ionicons name="chatbubbles-outline" size={16} color="#6C63FF" />
              <Text style={styles.coachLinkText}>Ask Coach about this</Text>
            </TouchableOpacity>
          </Animated.View>
        )}

        {/* Badges Preview */}
        {badges.length > 0 && (
          <Animated.View entering={FadeInDown.delay(300)} style={styles.badgesSection}>
            <View style={styles.badgesHeader}>
              <Text style={styles.sectionTitle}>ACHIEVEMENTS</Text>
              <TouchableOpacity onPress={() => router.push('/settings')}>
                <Text style={styles.viewAllText}>View All</Text>
              </TouchableOpacity>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.badgesScroll}>
              {badges.filter(b => b.earned).slice(0, 4).map((badge, index) => (
                <Animated.View key={badge.id} entering={FadeInRight.delay(index * 100)} style={styles.badgeCard}>
                  <View style={[styles.badgeIcon, { backgroundColor: 'rgba(108, 99, 255, 0.15)' }]}>
                    <Ionicons name={badge.icon as any || 'trophy'} size={24} color="#6C63FF" />
                  </View>
                  <Text style={styles.badgeName}>{badge.name}</Text>
                </Animated.View>
              ))}
              {badges.filter(b => !b.earned).slice(0, 2).map((badge, index) => (
                <Animated.View key={badge.id} entering={FadeInRight.delay((index + 4) * 100)} style={[styles.badgeCard, styles.badgeCardLocked]}>
                  <View style={[styles.badgeIcon, { backgroundColor: 'rgba(136, 136, 136, 0.1)' }]}>
                    <Ionicons name={badge.icon as any || 'trophy'} size={24} color="#444" />
                  </View>
                  <Text style={styles.badgeNameLocked}>{badge.name}</Text>
                  {badge.progress && <Text style={styles.badgeProgress}>{badge.progress}</Text>}
                </Animated.View>
              ))}
            </ScrollView>
          </Animated.View>
        )}

        {/* Quick Actions */}
        <Animated.View entering={FadeInDown.delay(350)} style={styles.actionsSection}>
          <Text style={styles.sectionTitle}>QUICK ACTIONS</Text>
          <View style={styles.actionsGrid}>
            <TouchableOpacity style={styles.actionCard} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); router.push('/camera'); }}>
              <View style={[styles.actionIcon, { backgroundColor: 'rgba(108, 99, 255, 0.15)' }]}>
                <Ionicons name="camera" size={28} color="#6C63FF" />
              </View>
              <Text style={styles.actionLabel}>Snap Meal</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionCard} onPress={() => { Haptics.selectionAsync(); router.push('/analysis?isExample=true'); }}>
              <View style={[styles.actionIcon, { backgroundColor: 'rgba(76, 175, 80, 0.15)' }]}>
                <Ionicons name="flask" size={28} color="#4CAF50" />
              </View>
              <Text style={styles.actionLabel}>Try Demo</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionCard} onPress={() => { Haptics.selectionAsync(); router.push('/(tabs)/chat'); }}>
              <View style={[styles.actionIcon, { backgroundColor: 'rgba(255, 152, 0, 0.15)' }]}>
                <Ionicons name="chatbubbles" size={28} color="#FF9800" />
              </View>
              <Text style={styles.actionLabel}>Ask Coach</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>

        {/* Encouragement */}
        <Animated.View entering={FadeInDown.delay(400)} style={styles.encouragementCard}>
          <Text style={styles.encouragementText}>
            {homeData?.encouraging_message || "You're building a strong baseline. Keep going! 💪"}
          </Text>
        </Animated.View>

        {/* Safety Note */}
        <Animated.View entering={FadeInDown.delay(450)} style={styles.safetyNote}>
          <Ionicons name="shield-checkmark-outline" size={14} color="#666" />
          <Text style={styles.safetyText}>Educational support only. Always consult your healthcare provider.</Text>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0F' },
  scrollContent: { padding: 20, paddingBottom: 40 },
  
  // Header
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 },
  greeting: { fontSize: 14, color: '#888', letterSpacing: 1, textTransform: 'uppercase' },
  heroTitle: { fontSize: 36, fontWeight: '800', color: '#FFF', fontStyle: 'italic', letterSpacing: -1 },
  profileButton: { marginTop: 4 },

  // Hero Status Card
  heroCard: { marginBottom: 20, borderRadius: 28, overflow: 'hidden' },
  heroCardGradient: { backgroundColor: '#12121A', padding: 28, alignItems: 'center', borderWidth: 1, borderColor: '#1A1A2E', borderRadius: 28 },
  statusRingContainer: { position: 'relative', alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  statusRingContent: { position: 'absolute', alignItems: 'center' },
  statusLabel: { fontSize: 14, fontWeight: '700', letterSpacing: 2 },
  stabilityScore: { fontSize: 32, fontWeight: '800', color: '#FFF', marginTop: 4 },
  stabilityLabel: { fontSize: 12, color: '#888', marginTop: 2 },
  statusMessage: { fontSize: 16, color: '#CCC', textAlign: 'center', lineHeight: 22, marginBottom: 16 },
  streakContainer: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  streakBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255, 152, 0, 0.15)', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 },
  streakNumber: { fontSize: 20, fontWeight: '800', color: '#FF9800' },
  streakLabel: { fontSize: 14, color: '#888' },

  // Evening Card
  eveningCard: { backgroundColor: '#1A1A2E', borderRadius: 20, padding: 20, marginBottom: 20, borderWidth: 1, borderColor: '#2A2A4E' },
  eveningHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  eveningTitle: { fontSize: 16, fontWeight: '700', color: '#9C88FF' },
  eveningMessage: { fontSize: 14, color: '#AAA', lineHeight: 20 },

  // Summary Section
  summarySection: { marginBottom: 20 },
  sectionTitle: { fontSize: 12, fontWeight: '700', color: '#888', letterSpacing: 2, marginBottom: 12 },
  summaryGrid: { flexDirection: 'row', gap: 12 },
  summaryTile: { flex: 1, backgroundColor: '#12121A', borderRadius: 16, padding: 16, alignItems: 'center', borderWidth: 1, borderColor: '#1A1A2E' },
  summaryValue: { fontSize: 28, fontWeight: '800', color: '#FFF' },
  summaryUnit: { fontSize: 12, color: '#888', marginTop: 4 },

  // CGM Card
  cgmCard: { backgroundColor: '#12121A', borderRadius: 20, padding: 20, marginBottom: 16, borderWidth: 1, borderColor: '#1A1A2E' },
  cgmHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  cgmTitle: { fontSize: 14, color: '#888', flex: 1 },
  mockBadge: { backgroundColor: 'rgba(255, 152, 0, 0.2)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  mockText: { fontSize: 10, fontWeight: '700', color: '#FF9800' },
  cgmContent: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  cgmValue: { fontSize: 48, fontWeight: '800', color: '#FFF' },
  cgmUnit: { fontSize: 16, color: '#888' },

  // Meal Card
  mealCard: { backgroundColor: '#12121A', borderRadius: 20, padding: 20, marginBottom: 16, borderWidth: 1, borderColor: '#1A1A2E' },
  mealHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  mealTitle: { fontSize: 14, color: '#888', flex: 1 },
  mealTime: { fontSize: 12, color: '#666' },
  mealFoods: { fontSize: 18, fontWeight: '600', color: '#FFF', marginBottom: 8 },
  mealStats: { flexDirection: 'row', gap: 16 },
  mealCarbs: { fontSize: 14, color: '#6C63FF', fontWeight: '600' },

  // Suggestion Card
  suggestionCard: { backgroundColor: '#12121A', borderRadius: 20, padding: 20, marginBottom: 16, borderWidth: 1, borderColor: '#6C63FF33' },
  suggestionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  suggestionTitle: { fontSize: 14, color: '#888' },
  suggestionValue: { fontSize: 28, fontWeight: '800', color: '#6C63FF', marginBottom: 8 },
  suggestionExplanation: { fontSize: 13, color: '#888', lineHeight: 18, marginBottom: 12 },
  coachLink: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#1A1A2E' },
  coachLinkText: { fontSize: 14, color: '#6C63FF', fontWeight: '600' },

  // Badges Section
  badgesSection: { marginBottom: 20 },
  badgesHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  viewAllText: { fontSize: 12, color: '#6C63FF', fontWeight: '600' },
  badgesScroll: { marginHorizontal: -20, paddingHorizontal: 20 },
  badgeCard: { width: 90, alignItems: 'center', marginRight: 12 },
  badgeCardLocked: { opacity: 0.5 },
  badgeIcon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  badgeName: { fontSize: 11, color: '#FFF', textAlign: 'center', fontWeight: '500' },
  badgeNameLocked: { fontSize: 11, color: '#666', textAlign: 'center' },
  badgeProgress: { fontSize: 10, color: '#888', marginTop: 2 },

  // Actions Section
  actionsSection: { marginBottom: 20 },
  actionsGrid: { flexDirection: 'row', gap: 12 },
  actionCard: { flex: 1, backgroundColor: '#12121A', borderRadius: 16, padding: 16, alignItems: 'center', borderWidth: 1, borderColor: '#1A1A2E' },
  actionIcon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  actionLabel: { fontSize: 12, color: '#FFF', fontWeight: '600' },

  // Encouragement
  encouragementCard: { backgroundColor: '#1A1A2E', borderRadius: 16, padding: 16, marginBottom: 16, borderLeftWidth: 3, borderLeftColor: '#6C63FF' },
  encouragementText: { fontSize: 15, color: '#FFF', fontWeight: '500', lineHeight: 22 },

  // Safety
  safetyNote: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 8 },
  safetyText: { flex: 1, fontSize: 11, color: '#666', lineHeight: 16 },
});
