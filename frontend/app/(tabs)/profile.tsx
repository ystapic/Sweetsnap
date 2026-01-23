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
import Animated, { FadeIn, FadeInDown, FadeInRight } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useAppState, getStateColor, getStateLabel, getGreeting } from '../../src/context/AppStateContext';
import { useUser } from '../../src/context/UserContext';

// Progress Ring Component
const ProgressRing = ({ progress, size = 80, strokeWidth = 6, color = '#6C63FF' }: { progress: number; size?: number; strokeWidth?: number; color?: string }) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <Svg width={size} height={size}>
      <Defs>
        <LinearGradient id="ringGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor={color} />
          <Stop offset="100%" stopColor={color} stopOpacity={0.5} />
        </LinearGradient>
      </Defs>
      <Circle stroke="#1A1A2E" fill="none" cx={size / 2} cy={size / 2} r={radius} strokeWidth={strokeWidth} />
      <Circle
        stroke="url(#ringGradient)"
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

export default function ProfileTab() {
  const router = useRouter();
  const { state, refreshState } = useAppState();
  const { profile } = useUser();
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(useCallback(() => { refreshState(); }, [refreshState]));

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshState();
    setRefreshing(false);
  };

  const stateColor = getStateColor(state.dailyState);
  const stateLabel = getStateLabel(state.dailyState);
  const greeting = getGreeting(state.timeOfDay);

  // Calculate weekly consistency
  const weeklyScore = Math.min(100, Math.round((state.userProgress.adherenceScore + state.userProgress.streak * 10) / 2));

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6C63FF" />}
      >
        {/* Header */}
        <Animated.View entering={FadeIn} style={styles.header}>
          <Text style={styles.greeting}>{greeting}</Text>
          <TouchableOpacity style={styles.settingsButton} onPress={() => router.push('/settings')}>
            <Ionicons name="settings-outline" size={24} color="#888" />
          </TouchableOpacity>
        </Animated.View>

        {/* Profile Card */}
        <Animated.View entering={FadeInDown.delay(100)} style={styles.profileCard}>
          <View style={styles.avatarContainer}>
            <View style={styles.avatar}>
              <Ionicons name="person" size={40} color="#6C63FF" />
            </View>
            <View style={[styles.statusBadge, { backgroundColor: stateColor }]}>
              <Text style={styles.statusBadgeText}>{stateLabel}</Text>
            </View>
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>Your Profile</Text>
            <Text style={styles.profileStats}>
              {state.userProgress.daysActive} days active • {state.userProgress.totalMealsLogged} meals logged
            </Text>
          </View>
        </Animated.View>

        {/* Weekly Score Card */}
        <Animated.View entering={FadeInDown.delay(150)} style={styles.weeklyCard}>
          <View style={styles.weeklyHeader}>
            <Text style={styles.weeklyTitle}>WEEKLY CONSISTENCY</Text>
            <Text style={styles.weeklyLabel}>Metabolic Stability Score</Text>
          </View>
          <View style={styles.weeklyContent}>
            <View style={styles.weeklyRing}>
              <ProgressRing progress={weeklyScore} size={100} strokeWidth={8} color="#6C63FF" />
              <View style={styles.weeklyRingContent}>
                <Text style={styles.weeklyScore}>{weeklyScore}</Text>
                <Text style={styles.weeklyScoreLabel}>%</Text>
              </View>
            </View>
            <View style={styles.weeklyStats}>
              <View style={styles.weeklyStat}>
                <Ionicons name="flame" size={20} color="#FF9800" />
                <Text style={styles.weeklyStatValue}>{state.userProgress.streak}</Text>
                <Text style={styles.weeklyStatLabel}>streak</Text>
              </View>
              <View style={styles.weeklyStat}>
                <Ionicons name="restaurant" size={20} color="#4CAF50" />
                <Text style={styles.weeklyStatValue}>{state.dailyStats.meals}</Text>
                <Text style={styles.weeklyStatLabel}>today</Text>
              </View>
              <View style={styles.weeklyStat}>
                <Ionicons name="trending-up" size={20} color="#6C63FF" />
                <Text style={styles.weeklyStatValue}>{state.userProgress.adherenceScore}%</Text>
                <Text style={styles.weeklyStatLabel}>adherence</Text>
              </View>
            </View>
          </View>
          <Text style={styles.weeklyMessage}>
            {weeklyScore >= 80 ? "You're building a strong baseline. Keep it up!" :
             weeklyScore >= 50 ? "Good progress. Consistency is key." :
             "Every meal logged helps. You've got this."}
          </Text>
        </Animated.View>

        {/* You vs Last Week */}
        <Animated.View entering={FadeInDown.delay(200)} style={styles.comparisonCard}>
          <Text style={styles.sectionTitle}>YOU VS LAST WEEK</Text>
          <View style={styles.comparisonGrid}>
            <View style={styles.comparisonItem}>
              <Text style={styles.comparisonLabel}>Carbs</Text>
              <View style={styles.comparisonValue}>
                <Text style={styles.comparisonNumber}>{state.dailyStats.carbs.toFixed(0)}g</Text>
                <View style={[styles.comparisonTrend, { backgroundColor: state.trendComparison === 'better' ? 'rgba(76, 175, 80, 0.2)' : state.trendComparison === 'worse' ? 'rgba(244, 67, 54, 0.2)' : 'rgba(136, 136, 136, 0.2)' }]}>
                  <Ionicons 
                    name={state.trendComparison === 'better' ? 'arrow-down' : state.trendComparison === 'worse' ? 'arrow-up' : 'remove'} 
                    size={12} 
                    color={state.trendComparison === 'better' ? '#4CAF50' : state.trendComparison === 'worse' ? '#F44336' : '#888'} 
                  />
                </View>
              </View>
            </View>
            <View style={styles.comparisonItem}>
              <Text style={styles.comparisonLabel}>Meals</Text>
              <View style={styles.comparisonValue}>
                <Text style={styles.comparisonNumber}>{state.dailyStats.meals}</Text>
                <View style={styles.comparisonTrend}>
                  <Ionicons name="remove" size={12} color="#888" />
                </View>
              </View>
            </View>
            <View style={styles.comparisonItem}>
              <Text style={styles.comparisonLabel}>Insulin</Text>
              <View style={styles.comparisonValue}>
                <Text style={styles.comparisonNumber}>{state.dailyStats.insulin.toFixed(1)}u</Text>
                <View style={styles.comparisonTrend}>
                  <Ionicons name="remove" size={12} color="#888" />
                </View>
              </View>
            </View>
          </View>
        </Animated.View>

        {/* Badges Section */}
        <Animated.View entering={FadeInDown.delay(250)} style={styles.badgesSection}>
          <Text style={styles.sectionTitle}>ACHIEVEMENTS</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.badgesScroll}>
            {state.userProgress.badges.filter(b => b.earned).map((badge, index) => (
              <Animated.View key={badge.id} entering={FadeInRight.delay(index * 50)} style={styles.badgeCard}>
                <View style={styles.badgeIcon}>
                  <Ionicons name={badge.icon as any || 'trophy'} size={28} color="#6C63FF" />
                </View>
                <Text style={styles.badgeName}>{badge.name}</Text>
                <Text style={styles.badgeDesc}>{badge.description}</Text>
              </Animated.View>
            ))}
            {state.userProgress.badges.filter(b => !b.earned).slice(0, 3).map((badge, index) => (
              <Animated.View key={badge.id} entering={FadeInRight.delay((index + 3) * 50)} style={[styles.badgeCard, styles.badgeCardLocked]}>
                <View style={[styles.badgeIcon, styles.badgeIconLocked]}>
                  <Ionicons name={badge.icon as any || 'trophy'} size={28} color="#444" />
                </View>
                <Text style={styles.badgeNameLocked}>{badge.name}</Text>
                {badge.progress && <Text style={styles.badgeProgress}>{badge.progress}</Text>}
              </Animated.View>
            ))}
          </ScrollView>
        </Animated.View>

        {/* Insulin Settings Summary */}
        <Animated.View entering={FadeInDown.delay(300)} style={styles.settingsCard}>
          <View style={styles.settingsHeader}>
            <Ionicons name="medical" size={20} color="#6C63FF" />
            <Text style={styles.settingsTitle}>Your Insulin Settings</Text>
            <TouchableOpacity onPress={() => router.push('/settings')}>
              <Text style={styles.editLink}>Edit</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.settingsGrid}>
            <View style={styles.settingItem}>
              <Text style={styles.settingLabel}>ICR</Text>
              <Text style={styles.settingValue}>1:{profile?.insulin_to_carb_ratio || 10}</Text>
            </View>
            <View style={styles.settingItem}>
              <Text style={styles.settingLabel}>ISF</Text>
              <Text style={styles.settingValue}>{profile?.correction_factor || 50}</Text>
            </View>
            <View style={styles.settingItem}>
              <Text style={styles.settingLabel}>Target</Text>
              <Text style={styles.settingValue}>{profile?.target_glucose || 100}</Text>
            </View>
            <View style={styles.settingItem}>
              <Text style={styles.settingLabel}>Max Bolus</Text>
              <Text style={styles.settingValue}>{profile?.max_bolus || 15}u</Text>
            </View>
          </View>
        </Animated.View>

        {/* Quick Links */}
        <Animated.View entering={FadeInDown.delay(350)} style={styles.quickLinks}>
          <TouchableOpacity style={styles.quickLink} onPress={() => router.push('/settings')}>
            <Ionicons name="settings-outline" size={22} color="#888" />
            <Text style={styles.quickLinkText}>Settings</Text>
            <Ionicons name="chevron-forward" size={18} color="#444" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickLink} onPress={() => router.push('/(tabs)/chat')}>
            <Ionicons name="chatbubbles-outline" size={22} color="#888" />
            <Text style={styles.quickLinkText}>Ask Coach</Text>
            <Ionicons name="chevron-forward" size={18} color="#444" />
          </TouchableOpacity>
        </Animated.View>

        {/* App Info */}
        <Animated.View entering={FadeInDown.delay(400)} style={styles.appInfo}>
          <Text style={styles.appName}>Sweet Snap</Text>
          <Text style={styles.appVersion}>Version 2.0</Text>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0F' },
  scrollContent: { padding: 20, paddingBottom: 120 },

  // Header
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  greeting: { fontSize: 14, color: '#888', letterSpacing: 1, textTransform: 'uppercase' },
  settingsButton: { padding: 8 },

  // Profile Card
  profileCard: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, gap: 16 },
  avatarContainer: { position: 'relative' },
  avatar: { width: 72, height: 72, borderRadius: 36, backgroundColor: 'rgba(108, 99, 255, 0.15)', alignItems: 'center', justifyContent: 'center' },
  statusBadge: { position: 'absolute', bottom: -4, right: -4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  statusBadgeText: { fontSize: 9, fontWeight: '700', color: '#FFF', letterSpacing: 1 },
  profileInfo: { flex: 1 },
  profileName: { fontSize: 24, fontWeight: '700', color: '#FFF' },
  profileStats: { fontSize: 13, color: '#888', marginTop: 4 },

  // Weekly Card
  weeklyCard: { backgroundColor: '#12121A', borderRadius: 24, padding: 24, marginBottom: 20, borderWidth: 1, borderColor: '#1A1A2E' },
  weeklyHeader: { marginBottom: 20 },
  weeklyTitle: { fontSize: 12, fontWeight: '700', color: '#888', letterSpacing: 2 },
  weeklyLabel: { fontSize: 14, color: '#666', marginTop: 4 },
  weeklyContent: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  weeklyRing: { position: 'relative', alignItems: 'center', justifyContent: 'center' },
  weeklyRingContent: { position: 'absolute', alignItems: 'center', flexDirection: 'row' },
  weeklyScore: { fontSize: 32, fontWeight: '800', color: '#FFF' },
  weeklyScoreLabel: { fontSize: 16, color: '#888', marginLeft: 2 },
  weeklyStats: { flex: 1, gap: 12 },
  weeklyStat: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  weeklyStatValue: { fontSize: 18, fontWeight: '700', color: '#FFF' },
  weeklyStatLabel: { fontSize: 12, color: '#888' },
  weeklyMessage: { fontSize: 14, color: '#AAA', marginTop: 16, lineHeight: 20 },

  // Comparison Card
  comparisonCard: { backgroundColor: '#12121A', borderRadius: 20, padding: 20, marginBottom: 20, borderWidth: 1, borderColor: '#1A1A2E' },
  sectionTitle: { fontSize: 12, fontWeight: '700', color: '#888', letterSpacing: 2, marginBottom: 16 },
  comparisonGrid: { flexDirection: 'row', justifyContent: 'space-between' },
  comparisonItem: { alignItems: 'center' },
  comparisonLabel: { fontSize: 12, color: '#666', marginBottom: 8 },
  comparisonValue: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  comparisonNumber: { fontSize: 20, fontWeight: '700', color: '#FFF' },
  comparisonTrend: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(136, 136, 136, 0.2)' },

  // Badges
  badgesSection: { marginBottom: 20 },
  badgesScroll: { marginHorizontal: -20, paddingHorizontal: 20 },
  badgeCard: { width: 110, backgroundColor: '#12121A', borderRadius: 16, padding: 16, marginRight: 12, alignItems: 'center', borderWidth: 1, borderColor: '#1A1A2E' },
  badgeCardLocked: { opacity: 0.5 },
  badgeIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(108, 99, 255, 0.15)', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  badgeIconLocked: { backgroundColor: 'rgba(136, 136, 136, 0.1)' },
  badgeName: { fontSize: 12, fontWeight: '600', color: '#FFF', textAlign: 'center', marginBottom: 4 },
  badgeNameLocked: { fontSize: 12, color: '#666', textAlign: 'center', marginBottom: 4 },
  badgeDesc: { fontSize: 10, color: '#888', textAlign: 'center' },
  badgeProgress: { fontSize: 10, color: '#6C63FF', marginTop: 4 },

  // Settings Card
  settingsCard: { backgroundColor: '#12121A', borderRadius: 20, padding: 20, marginBottom: 20, borderWidth: 1, borderColor: '#1A1A2E' },
  settingsHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
  settingsTitle: { flex: 1, fontSize: 14, fontWeight: '600', color: '#FFF' },
  editLink: { fontSize: 13, color: '#6C63FF', fontWeight: '600' },
  settingsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  settingItem: { width: '47%', backgroundColor: '#1A1A2E', borderRadius: 12, padding: 12 },
  settingLabel: { fontSize: 11, color: '#888', marginBottom: 4 },
  settingValue: { fontSize: 18, fontWeight: '700', color: '#FFF' },

  // Quick Links
  quickLinks: { gap: 8, marginBottom: 24 },
  quickLink: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#12121A', borderRadius: 16, padding: 16, gap: 12, borderWidth: 1, borderColor: '#1A1A2E' },
  quickLinkText: { flex: 1, fontSize: 15, color: '#FFF' },

  // App Info
  appInfo: { alignItems: 'center', paddingTop: 16 },
  appName: { fontSize: 18, fontWeight: '700', color: '#6C63FF' },
  appVersion: { fontSize: 12, color: '#666', marginTop: 4 },
});
