import React, { useCallback, useEffect } from 'react';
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
import Animated, { 
  FadeIn, 
  FadeInDown, 
  useSharedValue, 
  useAnimatedStyle, 
  withRepeat, 
  withTiming,
  withSequence,
  Easing 
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useAppState, getStateColor, getStateLabel, getGreeting } from '../../src/context/AppStateContext';
import { COLORS, GRADIENTS, SHADOWS, SPACING, RADIUS } from '../../src/components/ui';

const { width } = Dimensions.get('window');

// ========================================
// ANIMATED SCORE RING (WHOOP-Style)
// ========================================
const ScoreRing = ({ 
  score, 
  size = 200, 
  strokeWidth = 14,
  label = 'Great',
  sublabel = 'Keep it up!'
}: { 
  score: number; 
  size?: number; 
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const strokeDashoffset = circumference - (Math.min(100, score) / 100) * circumference;
  
  // Pulsing glow animation
  const glowOpacity = useSharedValue(0.4);
  
  useEffect(() => {
    glowOpacity.value = withRepeat(
      withSequence(
        withTiming(0.7, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.4, { duration: 2000, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
  }, []);
  
  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));

  return (
    <View style={[ringStyles.container, { width: size, height: size }]}>
      {/* Outer Glow */}
      <Animated.View style={[ringStyles.glow, { width: size + 40, height: size + 40 }, glowStyle]} />
      
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id="scoreGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={COLORS.primary} />
            <Stop offset="50%" stopColor={COLORS.accent} />
            <Stop offset="100%" stopColor={COLORS.primary} />
          </LinearGradient>
        </Defs>
        {/* Background Track */}
        <Circle 
          stroke={COLORS.surfaceElevated}
          fill="none" 
          cx={size / 2} 
          cy={size / 2} 
          r={radius} 
          strokeWidth={strokeWidth} 
        />
        {/* Progress Arc */}
        <Circle
          stroke="url(#scoreGradient)"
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
      
      {/* Center Content */}
      <View style={ringStyles.center}>
        <Text style={ringStyles.score}>{Math.round(score)}</Text>
        <Text style={ringStyles.label}>{label}</Text>
        <Text style={ringStyles.sublabel}>{sublabel}</Text>
      </View>
    </View>
  );
};

const ringStyles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  glow: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: COLORS.primary,
  },
  center: {
    position: 'absolute',
    alignItems: 'center',
  },
  score: {
    fontSize: 64,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -2,
  },
  label: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: -4,
  },
  sublabel: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 2,
  },
});

// ========================================
// STAT CARD COMPONENT
// ========================================
const StatCard = ({ 
  icon, 
  iconColor, 
  title, 
  value, 
  subtitle, 
  badge,
  onPress 
}: {
  icon: string;
  iconColor: string;
  title: string;
  value: string;
  subtitle?: string;
  badge?: { text: string; color: string };
  onPress?: () => void;
}) => (
  <TouchableOpacity 
    style={cardStyles.container} 
    activeOpacity={onPress ? 0.8 : 1}
    onPress={onPress}
  >
    <View style={cardStyles.header}>
      <View style={[cardStyles.iconBg, { backgroundColor: `${iconColor}20` }]}>
        <Ionicons name={icon as any} size={18} color={iconColor} />
      </View>
      <Text style={cardStyles.title}>{title}</Text>
      {badge && (
        <View style={[cardStyles.badge, { backgroundColor: `${badge.color}20` }]}>
          <Text style={[cardStyles.badgeText, { color: badge.color }]}>{badge.text}</Text>
        </View>
      )}
    </View>
    <Text style={cardStyles.value}>{value}</Text>
    {subtitle && <Text style={cardStyles.subtitle}>{subtitle}</Text>}
  </TouchableOpacity>
);

const cardStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.cardBg,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  iconBg: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: '600',
    flex: 1,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  value: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -1,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 4,
  },
});

// ========================================
// QUICK ACTION CARD
// ========================================
const QuickActionCard = ({ 
  icon, 
  title, 
  subtitle, 
  color = COLORS.primary,
  onPress 
}: {
  icon: string;
  title: string;
  subtitle: string;
  color?: string;
  onPress: () => void;
}) => (
  <TouchableOpacity style={actionStyles.container} activeOpacity={0.85} onPress={onPress}>
    <View style={[actionStyles.iconBg, { backgroundColor: `${color}20` }]}>
      <Ionicons name={icon as any} size={22} color={color} />
    </View>
    <View style={actionStyles.content}>
      <Text style={actionStyles.title}>{title}</Text>
      <Text style={actionStyles.subtitle}>{subtitle}</Text>
    </View>
    <View style={[actionStyles.arrow, { backgroundColor: color }]}>
      <Ionicons name="chevron-forward" size={16} color={COLORS.textPrimary} />
    </View>
  </TouchableOpacity>
);

const actionStyles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBg,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    gap: 14,
  },
  iconBg: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  arrow: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

// ========================================
// MAIN HOME SCREEN
// ========================================
export default function HomeTab() {
  const router = useRouter();
  const { state, refreshState } = useAppState();
  const [refreshing, setRefreshing] = React.useState(false);

  useFocusEffect(useCallback(() => { refreshState(); }, [refreshState]));

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshState();
    setRefreshing(false);
  };

  const stateLabel = getStateLabel(state.dailyState);
  const greeting = getGreeting(state.timeOfDay);

  // Calculate SnapScore
  const snapScore = Math.min(100, Math.round(
    (state.userProgress.adherenceScore * 0.4) + 
    (Math.min(state.userProgress.streak, 10) * 5) + 
    (state.dailyStats.meals >= 3 ? 20 : state.dailyStats.meals * 7)
  ));

  // Get score label
  const getScoreLabel = () => {
    if (snapScore >= 80) return { label: 'Great', sublabel: 'Keep it up!' };
    if (snapScore >= 60) return { label: 'Good', sublabel: 'On track!' };
    if (snapScore >= 40) return { label: 'Fair', sublabel: 'Room to grow' };
    return { label: 'Start', sublabel: 'Log your first meal!' };
  };
  
  const scoreInfo = getScoreLabel();

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl 
            refreshing={refreshing} 
            onRefresh={onRefresh} 
            tintColor={COLORS.primary} 
          />
        }
      >
        {/* Header */}
        <Animated.View entering={FadeIn.duration(600)} style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.greeting}>{greeting.toUpperCase()}</Text>
            <Text style={styles.title}>Home</Text>
          </View>
          <TouchableOpacity 
            style={styles.profileButton} 
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push('/(tabs)/profile');
            }}
          >
            <View style={styles.avatarGlow} />
            <View style={styles.avatar}>
              <Ionicons name="person" size={20} color={COLORS.primary} />
            </View>
          </TouchableOpacity>
        </Animated.View>

        {/* Primary Score Ring */}
        <Animated.View entering={FadeInDown.delay(100).duration(700)} style={styles.scoreSection}>
          <ScoreRing 
            score={snapScore} 
            size={200} 
            label={scoreInfo.label}
            sublabel={scoreInfo.sublabel}
          />
          
          {/* Quick Stats Below Ring */}
          <View style={styles.quickStats}>
            {state.userProgress.streak > 0 && (
              <View style={styles.quickStatBadge}>
                <Ionicons name="flame" size={16} color={COLORS.streak} />
                <Text style={styles.quickStatText}>{state.userProgress.streak} Day Streak</Text>
              </View>
            )}
            <View style={styles.quickStatBadge}>
              <Ionicons name="restaurant-outline" size={16} color={COLORS.primary} />
              <Text style={styles.quickStatText}>{state.userProgress.mealsLogged} Meals</Text>
            </View>
            {state.isEvening && (
              <View style={[styles.quickStatBadge, { backgroundColor: COLORS.eveningGlow }]}>
                <Ionicons name="moon" size={14} color={COLORS.evening} />
                <Text style={[styles.quickStatText, { color: COLORS.evening }]}>Evening</Text>
              </View>
            )}
          </View>
        </Animated.View>

        {/* Last Meal Card */}
        {state.lastMeal && (
          <Animated.View entering={FadeInDown.delay(200).duration(600)} style={styles.lastMealCard}>
            <View style={styles.lastMealHeader}>
              <View style={styles.lastMealIconBg}>
                <Ionicons name="restaurant" size={20} color={COLORS.warning} />
              </View>
              <View style={styles.lastMealInfo}>
                <Text style={styles.lastMealTitle}>Last Meal</Text>
                <Text style={styles.lastMealFoods}>
                  {state.lastMeal.foods?.slice(0, 2).join(', ') || 'Recent meal'}
                </Text>
              </View>
              <View style={styles.lastMealCarbs}>
                <Text style={styles.lastMealCarbsValue}>{state.lastMeal.carbs}g</Text>
                <Text style={styles.lastMealCarbsLabel}>Carbs</Text>
              </View>
            </View>
            {state.lastMeal.insulinRange && (
              <View style={styles.insulinRangeRow}>
                <Ionicons name="water" size={14} color={COLORS.primary} />
                <Text style={styles.insulinRangeText}>
                  Suggested: {state.lastMeal.insulinRange.min}-{state.lastMeal.insulinRange.max}u
                </Text>
              </View>
            )}
          </Animated.View>
        )}

        {/* Stats Grid */}
        <Animated.View entering={FadeInDown.delay(300).duration(600)} style={styles.statsGrid}>
          <StatCard
            icon="nutrition"
            iconColor={COLORS.accent}
            title="Daily Carbs"
            value={`${state.dailyStats.carbs.toFixed(0)}g`}
            subtitle={`${state.dailyStats.meals} meals today`}
          />
          <StatCard
            icon="pulse"
            iconColor={COLORS.success}
            title="Glucose"
            value={state.cgm ? `${state.cgm.value}` : '--'}
            subtitle={state.cgm ? 'mg/dL' : 'Connect CGM'}
            badge={state.cgm?.source === 'mock' ? { text: 'DEMO', color: COLORS.warning } : undefined}
          />
        </Animated.View>

        {/* Streak Badges Section */}
        <Animated.View entering={FadeInDown.delay(350).duration(600)} style={styles.sectionHeader}>
          <View style={styles.sectionIconBg}>
            <Ionicons name="trophy" size={18} color="#FFD700" />
          </View>
          <Text style={styles.sectionTitle}>Streak Badges</Text>
          <TouchableOpacity onPress={() => router.push('/(tabs)/profile')}>
            <Ionicons name="chevron-forward" size={20} color={COLORS.textMuted} />
          </TouchableOpacity>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(400).duration(600)} style={styles.badgesRow}>
          {[
            { icon: 'flame', color: '#FF6B6B', earned: state.userProgress.streak >= 1 },
            { icon: 'heart', color: '#A78BFA', earned: state.userProgress.mealsLogged >= 5 },
            { icon: 'shield-checkmark', color: '#FFD700', earned: state.userProgress.streak >= 7 },
          ].map((badge, idx) => (
            <View 
              key={idx} 
              style={[
                styles.badgeItem, 
                !badge.earned && styles.badgeItemLocked
              ]}
            >
              <View style={[styles.badgeIconBg, { backgroundColor: badge.earned ? `${badge.color}30` : COLORS.surfaceHighlight }]}>
                <Ionicons 
                  name={badge.icon as any} 
                  size={24} 
                  color={badge.earned ? badge.color : COLORS.textMuted} 
                />
              </View>
            </View>
          ))}
        </Animated.View>

        {/* Tips Card */}
        <Animated.View entering={FadeInDown.delay(450).duration(600)}>
          <QuickActionCard
            icon="bulb"
            title="Tips"
            subtitle="Better Sleep"
            color="#FFD93D"
            onPress={() => router.push('/(tabs)/explore')}
          />
        </Animated.View>

        {/* Explore Hub Link */}
        <Animated.View entering={FadeInDown.delay(500).duration(600)} style={styles.exploreSection}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconBg, { backgroundColor: COLORS.successGlow }]}>
              <Ionicons name="compass" size={18} color={COLORS.success} />
            </View>
            <Text style={styles.sectionTitle}>Explore Hub</Text>
            <TouchableOpacity onPress={() => router.push('/(tabs)/explore')}>
              <Ionicons name="chevron-forward" size={20} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>
        </Animated.View>

        {/* Safety Disclaimer */}
        <Animated.View entering={FadeInDown.delay(550).duration(600)} style={styles.disclaimer}>
          <Ionicons name="shield-checkmark-outline" size={14} color={COLORS.textMuted} />
          <Text style={styles.disclaimerText}>
            Educational support only. Always consult your healthcare provider.
          </Text>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ========================================
// STYLES
// ========================================
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    padding: SPACING.lg,
    paddingBottom: 140,
  },

  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: SPACING.xl,
  },
  headerLeft: {},
  greeting: {
    fontSize: 11,
    color: COLORS.textMuted,
    letterSpacing: 2,
    fontWeight: '600',
    marginBottom: 4,
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -1,
  },
  profileButton: {
    position: 'relative',
  },
  avatarGlow: {
    position: 'absolute',
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.primary,
    opacity: 0.2,
    top: -4,
    left: -4,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: COLORS.primary,
  },

  // Score Section
  scoreSection: {
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  quickStats: {
    flexDirection: 'row',
    gap: 12,
    marginTop: SPACING.lg,
  },
  quickStatBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.surfaceElevated,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  quickStatText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },

  // Last Meal Card
  lastMealCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    marginBottom: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  lastMealHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  lastMealIconBg: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.warningGlow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lastMealInfo: {
    flex: 1,
    marginLeft: 14,
  },
  lastMealTitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: '600',
    marginBottom: 2,
  },
  lastMealFoods: {
    fontSize: 15,
    color: COLORS.textPrimary,
    fontWeight: '500',
  },
  lastMealCarbs: {
    alignItems: 'flex-end',
  },
  lastMealCarbsValue: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -1,
  },
  lastMealCarbsLabel: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  insulinRangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  insulinRangeText: {
    fontSize: 13,
    color: COLORS.textAccent,
    fontWeight: '500',
  },

  // Stats Grid
  statsGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: SPACING.lg,
  },

  // Section Headers
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: SPACING.md,
  },
  sectionIconBg: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    flex: 1,
  },

  // Badges Row
  badgesRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: SPACING.lg,
  },
  badgeItem: {
    alignItems: 'center',
  },
  badgeItemLocked: {
    opacity: 0.5,
  },
  badgeIconBg: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: COLORS.border,
  },

  // Explore Section
  exploreSection: {
    marginTop: SPACING.md,
    marginBottom: SPACING.lg,
  },

  // Disclaimer
  disclaimer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: SPACING.md,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 11,
    color: COLORS.textMuted,
    lineHeight: 16,
  },
});
