import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Dimensions,
  Image,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeInDown, FadeInRight, useSharedValue, useAnimatedStyle, withRepeat, withTiming, Easing } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useAppState, getStateColor, getStateLabel, getGreeting } from '../../src/context/AppStateContext';
import { useUser } from '../../src/context/UserContext';
import { useAuth } from '../../src/context/AuthContext';
import { Card, Badge, SectionHeader, CTAButton, COLORS } from '../../src/components/ui';
import axios from 'axios';

const { width } = Dimensions.get('window');
const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

// SnapScore™ Ring Component
const SnapScoreRing = ({ score, size = 180, strokeWidth = 14 }: { score: number; size?: number; strokeWidth?: number }) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const strokeDashoffset = circumference - (Math.min(100, score) / 100) * circumference;
  
  return (
    <View style={[snapStyles.ringContainer, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id="snapGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={COLORS.primary} />
            <Stop offset="50%" stopColor={COLORS.accent} />
            <Stop offset="100%" stopColor={COLORS.primary} />
          </LinearGradient>
        </Defs>
        <Circle 
          stroke={COLORS.surfaceElevated}
          fill="none" 
          cx={size / 2} 
          cy={size / 2} 
          r={radius} 
          strokeWidth={strokeWidth} 
        />
        <Circle
          stroke="url(#snapGradient)"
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
      <View style={snapStyles.ringCenter}>
        <Text style={[snapStyles.ringLabel, { color: COLORS.primary }]}>SNAP</Text>
        <Text style={snapStyles.ringScore}>{Math.round(score)}</Text>
        <Text style={snapStyles.ringUnit}>SCORE™</Text>
      </View>
    </View>
  );
};

// Score Breakdown Component
const ScoreBreakdown = ({ label, value, maxValue = 100, color, weight }: { 
  label: string; 
  value: number; 
  maxValue?: number;
  color: string; 
  weight: string;
}) => {
  const percentage = (value / maxValue) * 100;
  
  return (
    <View style={snapStyles.breakdownItem}>
      <View style={snapStyles.breakdownHeader}>
        <Text style={snapStyles.breakdownLabel}>{label}</Text>
        <Text style={snapStyles.breakdownWeight}>{weight}</Text>
      </View>
      <View style={snapStyles.breakdownBar}>
        <View style={[snapStyles.breakdownFill, { width: `${percentage}%`, backgroundColor: color }]} />
      </View>
      <Text style={[snapStyles.breakdownValue, { color }]}>{Math.round(value)}/{maxValue}</Text>
    </View>
  );
};

// Badge Card Component
const BadgeCard = ({ badge, earned }: { badge: any; earned: boolean }) => (
  <View style={[snapStyles.badgeCard, !earned && snapStyles.badgeCardLocked]}>
    <View style={[snapStyles.badgeIconContainer, !earned && snapStyles.badgeIconLocked]}>
      <Ionicons 
        name={badge.icon as any || 'trophy'} 
        size={28} 
        color={earned ? '#6C63FF' : '#444'} 
      />
    </View>
    <Text style={[snapStyles.badgeName, !earned && snapStyles.badgeNameLocked]}>{badge.name}</Text>
    <Text style={snapStyles.badgeDesc}>{badge.description}</Text>
    {badge.progress && !earned && (
      <Text style={snapStyles.badgeProgress}>{badge.progress}</Text>
    )}
  </View>
);

export default function ProfileTab() {
  const router = useRouter();
  const { state, refreshState } = useAppState();
  const { profile } = useUser();
  const { user, isDemoMode } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [snapScore, setSnapScore] = useState(0);
  const [scoreBreakdown, setScoreBreakdown] = useState({
    logging: 0,
    stability: 0,
    evening: 0,
    engagement: 0,
  });

  // Streak flame animation
  const flameScale = useSharedValue(1);
  useEffect(() => {
    flameScale.value = withRepeat(
      withTiming(1.15, { duration: 800, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
  }, []);
  const flameStyle = useAnimatedStyle(() => ({
    transform: [{ scale: flameScale.value }],
  }));

  useFocusEffect(useCallback(() => { 
    refreshState(); 
    calculateSnapScore();
  }, [refreshState]));

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshState();
    await calculateSnapScore();
    setRefreshing(false);
  };

  const calculateSnapScore = async () => {
    try {
      // Calculate SnapScore™ based on user's data
      // Weights: Logging 40%, Stability 30%, Evening 20%, Engagement 10%
      
      const loggingScore = Math.min(100, (state.dailyStats.meals / 3) * 100);
      const stabilityScore = state.cgm ? 75 : Math.min(100, state.userProgress.adherenceScore);
      const eveningScore = state.isEvening ? 70 : 80; // Placeholder - would check evening meal patterns
      const engagementScore = Math.min(100, state.userProgress.totalMealsLogged * 2);
      
      const calculatedScore = 
        (loggingScore * 0.4) + 
        (stabilityScore * 0.3) + 
        (eveningScore * 0.2) + 
        (engagementScore * 0.1);
      
      setSnapScore(Math.round(calculatedScore));
      setScoreBreakdown({
        logging: Math.round(loggingScore),
        stability: Math.round(stabilityScore),
        evening: Math.round(eveningScore),
        engagement: Math.round(engagementScore),
      });
    } catch (error) {
      console.log('Error calculating SnapScore:', error);
    }
  };

  useEffect(() => {
    calculateSnapScore();
  }, [state]);

  const stateColor = getStateColor(state.dailyState);
  const stateLabel = getStateLabel(state.dailyState);
  const greeting = getGreeting(state.timeOfDay);

  // Weekly goals
  const weeklyGoals = [
    { id: 1, label: 'Log 3 meals/day', completed: state.dailyStats.meals >= 3, icon: 'restaurant' },
    { id: 2, label: 'Maintain streak', completed: state.userProgress.streak > 0, icon: 'flame' },
    { id: 3, label: 'Read an article', completed: false, icon: 'book' },
    { id: 4, label: 'Ask the Coach', completed: false, icon: 'chatbubbles' },
  ];

  // Default badges
  const defaultBadges = [
    { id: 'first_meal', name: 'First Snap', description: 'Log your first meal', icon: 'camera', earned: state.userProgress.totalMealsLogged > 0 },
    { id: 'streak_3', name: '3-Day Streak', description: 'Log meals 3 days in a row', icon: 'flame', earned: state.userProgress.streak >= 3 },
    { id: 'streak_7', name: 'Week Warrior', description: '7-day logging streak', icon: 'medal', earned: state.userProgress.streak >= 7 },
    { id: 'explorer', name: 'Explorer', description: 'Read 5 articles', icon: 'compass', earned: false, progress: '0/5' },
    { id: 'night_owl', name: 'Night Owl', description: 'Perfect evening logging', icon: 'moon', earned: false },
    { id: 'coach_friend', name: 'Coach Friend', description: 'Ask 10 questions', icon: 'chatbubbles', earned: false, progress: '0/10' },
  ];

  const badges = state.userProgress.badges.length > 0 ? state.userProgress.badges : defaultBadges;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6C63FF" />}
      >
        {/* Header */}
        <Animated.View entering={FadeIn} style={styles.header}>
          <View style={styles.headerLeft}>
            <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
              <Ionicons name="arrow-back" size={22} color="#FFF" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Profile</Text>
          </View>
          <TouchableOpacity style={styles.settingsButton} onPress={() => router.push('/settings')}>
            <Ionicons name="settings-outline" size={22} color="#888" />
          </TouchableOpacity>
        </Animated.View>

        {/* Profile Card with Avatar */}
        <Animated.View entering={FadeInDown.delay(100)} style={styles.profileCard}>
          <TouchableOpacity style={styles.avatarSection} onPress={() => router.push('/edit-profile')}>
            {user?.picture ? (
              <Image source={{ uri: user.picture }} style={styles.avatarImage} />
            ) : (
              <View style={styles.avatar}>
                <Ionicons name="person" size={44} color="#6C63FF" />
              </View>
            )}
            <View style={[styles.statusBadge, { backgroundColor: stateColor }]}>
              <Text style={styles.statusBadgeText}>{stateLabel}</Text>
            </View>
            <View style={styles.editBadge}>
              <Ionicons name="pencil" size={12} color="#FFF" />
            </View>
          </TouchableOpacity>
          <View style={styles.profileInfo}>
            <Text style={styles.profileGreeting}>{user?.full_name || user?.name || greeting}</Text>
            <Text style={styles.profileStats}>
              {state.userProgress.daysActive} days active • {state.userProgress.totalMealsLogged} meals logged
            </Text>
            {state.userProgress.streak > 0 && (
              <Animated.View style={[styles.streakRow, flameStyle]}>
                <Ionicons name="flame" size={18} color="#FF9800" />
                <Text style={styles.streakText}>{state.userProgress.streak} day streak!</Text>
              </Animated.View>
            )}
            {isDemoMode && (
              <View style={styles.demoBadge}>
                <Ionicons name="flask" size={12} color="#FF9800" />
                <Text style={styles.demoBadgeText}>DEMO MODE</Text>
              </View>
            )}
          </View>
          <TouchableOpacity style={styles.editProfileButton} onPress={() => router.push('/edit-profile')}>
            <Ionicons name="create-outline" size={18} color="#6C63FF" />
          </TouchableOpacity>
        </Animated.View>

        {/* SnapScore™ Card - THE HERO */}
        <Animated.View entering={FadeInDown.delay(150)}>
          <Card variant="elevated" style={styles.snapScoreCard}>
            <View style={styles.snapScoreHeader}>
              <View>
                <Badge text="SNAPSCORE™" color="#6C63FF" variant="filled" size="medium" />
                <Text style={styles.snapScoreSubtitle}>Your metabolic health score</Text>
              </View>
              <TouchableOpacity onPress={() => Haptics.selectionAsync()}>
                <Ionicons name="information-circle-outline" size={20} color="#888" />
              </TouchableOpacity>
            </View>
            
            <SnapScoreRing score={snapScore} />
            
            {/* Score Breakdown */}
            <View style={styles.breakdownContainer}>
              <ScoreBreakdown 
                label="Meal Logging" 
                value={scoreBreakdown.logging} 
                color="#4CAF50" 
                weight="40%"
              />
              <ScoreBreakdown 
                label="Glucose Stability" 
                value={scoreBreakdown.stability} 
                color="#6C63FF" 
                weight="30%"
              />
              <ScoreBreakdown 
                label="Evening Performance" 
                value={scoreBreakdown.evening} 
                color="#9C88FF" 
                weight="20%"
              />
              <ScoreBreakdown 
                label="Learning Engagement" 
                value={scoreBreakdown.engagement} 
                color="#FF9800" 
                weight="10%"
              />
            </View>
            
            <Text style={styles.snapScoreMessage}>
              {snapScore >= 80 ? "Outstanding! You're mastering your metabolic health." :
               snapScore >= 60 ? "Great progress! Keep building those healthy habits." :
               snapScore >= 40 ? "You're on the right track. Consistency is key." :
               "Let's build your baseline together. Every meal logged helps!"}
            </Text>
          </Card>
        </Animated.View>

        {/* Weekly Goals */}
        <Animated.View entering={FadeInDown.delay(200)}>
          <SectionHeader title="WEEKLY GOALS" subtitle="Complete to boost your score" />
          <Card style={styles.goalsCard}>
            {weeklyGoals.map((goal, index) => (
              <View key={goal.id} style={[styles.goalRow, index < weeklyGoals.length - 1 && styles.goalRowBorder]}>
                <View style={[styles.goalIcon, goal.completed && styles.goalIconCompleted]}>
                  <Ionicons 
                    name={goal.completed ? 'checkmark' : goal.icon as any} 
                    size={18} 
                    color={goal.completed ? '#4CAF50' : '#666'} 
                  />
                </View>
                <Text style={[styles.goalText, goal.completed && styles.goalTextCompleted]}>
                  {goal.label}
                </Text>
                {goal.completed && <Badge text="DONE" color="#4CAF50" />}
              </View>
            ))}
          </Card>
        </Animated.View>

        {/* Badges & Achievements */}
        <Animated.View entering={FadeInDown.delay(250)} style={styles.badgesSection}>
          <SectionHeader title="ACHIEVEMENTS" action="See All" onAction={() => {}} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.badgesScroll}>
            {badges.map((badge: any, index: number) => (
              <Animated.View key={badge.id} entering={FadeInRight.delay(index * 50)}>
                <BadgeCard badge={badge} earned={badge.earned} />
              </Animated.View>
            ))}
          </ScrollView>
        </Animated.View>

        {/* Insulin Settings Summary */}
        <Animated.View entering={FadeInDown.delay(300)}>
          <SectionHeader title="YOUR SETTINGS" action="Edit" onAction={() => router.push('/settings')} />
          <Card>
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
            
            {/* Insulin Type */}
            <View style={styles.insulinTypeRow}>
              <Ionicons name="medical" size={18} color="#6C63FF" />
              <Text style={styles.insulinTypeLabel}>Insulin Type:</Text>
              <Text style={styles.insulinTypeValue}>
                {profile?.insulin_type ? profile.insulin_type.charAt(0).toUpperCase() + profile.insulin_type.slice(1) : 'Not set'}
              </Text>
            </View>
          </Card>
        </Animated.View>

        {/* Quick Links */}
        <Animated.View entering={FadeInDown.delay(350)} style={styles.quickLinks}>
          <TouchableOpacity style={styles.quickLink} onPress={() => router.push('/body')}>
            <View style={[styles.quickLinkIcon, { backgroundColor: 'rgba(139, 92, 246, 0.15)' }]}>
              <Ionicons name="body-outline" size={20} color="#8B5CF6" />
            </View>
            <Text style={styles.quickLinkText}>Your Body</Text>
            <View style={styles.newBadge}>
              <Text style={styles.newBadgeText}>NEW</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#444" />
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.quickLink} onPress={() => router.push('/meal-history')}>
            <View style={[styles.quickLinkIcon, { backgroundColor: 'rgba(156, 136, 255, 0.15)' }]}>
              <Ionicons name="restaurant-outline" size={20} color="#9C88FF" />
            </View>
            <Text style={styles.quickLinkText}>Meal History</Text>
            <Ionicons name="chevron-forward" size={18} color="#444" />
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.quickLink} onPress={() => router.push('/integrations')}>
            <View style={[styles.quickLinkIcon, { backgroundColor: 'rgba(108, 99, 255, 0.15)' }]}>
              <Ionicons name="fitness-outline" size={20} color="#6C63FF" />
            </View>
            <Text style={styles.quickLinkText}>CGM & Integrations</Text>
            <Ionicons name="chevron-forward" size={18} color="#444" />
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.quickLink} onPress={() => router.push('/healthspan')}>
            <View style={[styles.quickLinkIcon, { backgroundColor: 'rgba(16, 185, 129, 0.15)' }]}>
              <Ionicons name="heart-outline" size={20} color="#10B981" />
            </View>
            <Text style={styles.quickLinkText}>Healthspan</Text>
            <Ionicons name="chevron-forward" size={18} color="#444" />
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.quickLink} onPress={() => router.push('/settings')}>
            <View style={[styles.quickLinkIcon, { backgroundColor: 'rgba(255, 152, 0, 0.15)' }]}>
              <Ionicons name="settings-outline" size={20} color="#FF9800" />
            </View>
            <Text style={styles.quickLinkText}>Settings</Text>
            <Ionicons name="chevron-forward" size={18} color="#444" />
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.quickLink} onPress={() => router.push('/(tabs)/chat')}>
            <View style={[styles.quickLinkIcon, { backgroundColor: 'rgba(0, 188, 212, 0.15)' }]}>
              <Ionicons name="chatbubbles-outline" size={20} color="#00BCD4" />
            </View>
            <Text style={styles.quickLinkText}>Ask Coach</Text>
            <Ionicons name="chevron-forward" size={18} color="#444" />
          </TouchableOpacity>
        </Animated.View>

        {/* App Info */}
        <Animated.View entering={FadeInDown.delay(400)} style={styles.appInfo}>
          <Text style={styles.appName}>Sweet Snap</Text>
          <Text style={styles.appVersion}>Version 2.1 • Beta</Text>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const snapStyles = StyleSheet.create({
  ringContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginVertical: 24,
  },
  ringCenter: {
    position: 'absolute',
    alignItems: 'center',
  },
  ringLabel: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2,
  },
  ringScore: {
    fontSize: 52,
    fontWeight: '800',
    color: '#FFF',
    marginTop: -4,
  },
  ringUnit: {
    fontSize: 11,
    fontWeight: '600',
    color: '#888',
    letterSpacing: 1,
  },
  breakdownItem: {
    marginBottom: 12,
  },
  breakdownHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  breakdownLabel: {
    fontSize: 13,
    color: '#AAA',
    fontWeight: '500',
  },
  breakdownWeight: {
    fontSize: 11,
    color: '#666',
  },
  breakdownBar: {
    height: 6,
    backgroundColor: '#1A1A2E',
    borderRadius: 3,
    overflow: 'hidden',
  },
  breakdownFill: {
    height: '100%',
    borderRadius: 3,
  },
  breakdownValue: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 4,
    textAlign: 'right',
  },
  badgeCard: {
    width: 110,
    backgroundColor: '#12121A',
    borderRadius: 16,
    padding: 14,
    marginRight: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1A1A2E',
  },
  badgeCardLocked: {
    opacity: 0.5,
  },
  badgeIconContainer: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(108, 99, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  badgeIconLocked: {
    backgroundColor: 'rgba(136, 136, 136, 0.1)',
  },
  badgeName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFF',
    textAlign: 'center',
    marginBottom: 4,
  },
  badgeNameLocked: {
    color: '#666',
  },
  badgeDesc: {
    fontSize: 10,
    color: '#888',
    textAlign: 'center',
  },
  badgeProgress: {
    fontSize: 10,
    color: '#6C63FF',
    marginTop: 6,
    fontWeight: '600',
  },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { padding: 20, paddingBottom: 120 },

  // Header
  header: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    marginBottom: 20 
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1A1A2E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFF',
  },
  settingsButton: { 
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1A1A2E',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Profile Card
  profileCard: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    marginBottom: 20, 
    gap: 16 
  },
  avatarSection: { 
    position: 'relative' 
  },
  avatar: { 
    width: 80, 
    height: 80, 
    borderRadius: 40, 
    backgroundColor: 'rgba(108, 99, 255, 0.15)', 
    alignItems: 'center', 
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#6C63FF',
  },
  avatarImage: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 3,
    borderColor: '#6C63FF',
  },
  statusBadge: { 
    position: 'absolute', 
    bottom: -4, 
    right: -4, 
    paddingHorizontal: 8, 
    paddingVertical: 3, 
    borderRadius: 10 
  },
  editBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#6C63FF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#0A0A0F',
  },
  editProfileButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(108, 99, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  demoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 152, 0, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginTop: 6,
    alignSelf: 'flex-start',
  },
  demoBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FF9800',
    letterSpacing: 1,
  },
  statusBadgeText: { 
    fontSize: 9, 
    fontWeight: '700', 
    color: '#FFF', 
    letterSpacing: 1 
  },
  profileInfo: { 
    flex: 1 
  },
  profileGreeting: { 
    fontSize: 22, 
    fontWeight: '700', 
    color: '#FFF' 
  },
  profileStats: { 
    fontSize: 13, 
    color: '#888', 
    marginTop: 4 
  },
  streakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  streakText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FF9800',
  },

  // SnapScore Card
  snapScoreCard: { 
    marginBottom: 24,
    backgroundColor: '#12121A',
    borderColor: '#6C63FF33',
  },
  snapScoreHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  snapScoreSubtitle: {
    fontSize: 12,
    color: '#888',
    marginTop: 6,
  },
  breakdownContainer: {
    marginTop: 8,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#1A1A2E',
  },
  snapScoreMessage: {
    fontSize: 14,
    color: '#AAA',
    textAlign: 'center',
    marginTop: 16,
    lineHeight: 20,
  },

  // Goals
  goalsCard: {
    marginBottom: 24,
  },
  goalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    gap: 12,
  },
  goalRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#1A1A2E',
  },
  goalIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#1A1A2E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalIconCompleted: {
    backgroundColor: 'rgba(76, 175, 80, 0.15)',
  },
  goalText: {
    flex: 1,
    fontSize: 15,
    color: '#FFF',
    fontWeight: '500',
  },
  goalTextCompleted: {
    color: '#888',
    textDecorationLine: 'line-through',
  },

  // Badges
  badgesSection: { 
    marginBottom: 24 
  },
  badgesScroll: { 
    marginHorizontal: -20, 
    paddingHorizontal: 20 
  },

  // Settings Grid
  settingsGrid: { 
    flexDirection: 'row', 
    flexWrap: 'wrap', 
    gap: 10,
    marginBottom: 16,
  },
  settingItem: { 
    width: '47%', 
    backgroundColor: '#1A1A2E', 
    borderRadius: 12, 
    padding: 12 
  },
  settingLabel: { 
    fontSize: 11, 
    color: '#888', 
    marginBottom: 4 
  },
  settingValue: { 
    fontSize: 20, 
    fontWeight: '700', 
    color: '#FFF' 
  },
  insulinTypeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#1A1A2E',
  },
  insulinTypeLabel: {
    fontSize: 13,
    color: '#888',
  },
  insulinTypeValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFF',
  },

  // Quick Links
  quickLinks: { 
    gap: 10, 
    marginBottom: 24 
  },
  quickLink: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#12121A', 
    borderRadius: 16, 
    padding: 16, 
    gap: 12, 
    borderWidth: 1, 
    borderColor: '#1A1A2E' 
  },
  quickLinkIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLinkText: { 
    flex: 1, 
    fontSize: 15, 
    color: '#FFF',
    fontWeight: '500',
  },
  newBadge: {
    backgroundColor: 'rgba(139, 92, 246, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginRight: 4,
  },
  newBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#8B5CF6',
    letterSpacing: 0.5,
  },

  // App Info
  appInfo: { 
    alignItems: 'center', 
    paddingTop: 16 
  },
  appName: { 
    fontSize: 18, 
    fontWeight: '700', 
    color: '#6C63FF' 
  },
  appVersion: { 
    fontSize: 12, 
    color: '#666', 
    marginTop: 4 
  },
});
