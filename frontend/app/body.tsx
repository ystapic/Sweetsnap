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
import Animated, { 
  FadeIn, 
  FadeInDown,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withRepeat,
  withSequence,
  Easing,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import axios from 'axios';
import { COLORS, RADIUS, SPACING } from '../src/components/ui';

const { width } = Dimensions.get('window');
const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

// ========================================
// STAT RING COMPONENT (Game-like visual)
// ========================================
const StatRing = ({ 
  value, 
  label, 
  icon, 
  color, 
  size = 100,
  confidence = 0.5,
  trend = 'stable'
}: {
  value: number;
  label: string;
  icon: string;
  color: string;
  size?: number;
  confidence?: number;
  trend?: string;
}) => {
  const strokeWidth = 8;
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const strokeDashoffset = circumference - (Math.min(100, value) / 100) * circumference;
  
  const pulseScale = useSharedValue(1);
  
  useEffect(() => {
    pulseScale.value = withRepeat(
      withSequence(
        withTiming(1.03, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
  }, []);
  
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
  }));

  const getTrendIcon = () => {
    switch (trend) {
      case 'improving': return 'trending-up';
      case 'worsening': return 'trending-down';
      default: return 'remove';
    }
  };

  const getTrendColor = () => {
    switch (trend) {
      case 'improving': return COLORS.success;
      case 'worsening': return COLORS.error;
      default: return COLORS.textMuted;
    }
  };

  return (
    <Animated.View style={[styles.statRingContainer, animatedStyle]}>
      <View style={[styles.statRingWrapper, { width: size, height: size }]}>
        {/* Background glow */}
        <View style={[styles.statRingGlow, { backgroundColor: color, width: size + 20, height: size + 20 }]} />
        
        <Svg width={size} height={size}>
          <Defs>
            <LinearGradient id={`gradient-${label}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor={color} />
              <Stop offset="100%" stopColor={color} stopOpacity={0.5} />
            </LinearGradient>
          </Defs>
          {/* Background track */}
          <Circle 
            stroke={COLORS.surfaceElevated}
            fill="none" 
            cx={size / 2} 
            cy={size / 2} 
            r={radius} 
            strokeWidth={strokeWidth} 
          />
          {/* Progress arc */}
          <Circle
            stroke={`url(#gradient-${label})`}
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
        
        {/* Center content */}
        <View style={styles.statRingCenter}>
          <Ionicons name={icon as any} size={20} color={color} />
          <Text style={[styles.statRingValue, { color }]}>{Math.round(value)}</Text>
        </View>
      </View>
      
      {/* Label and trend */}
      <Text style={styles.statRingLabel}>{label}</Text>
      <View style={styles.statRingTrend}>
        <Ionicons name={getTrendIcon() as any} size={12} color={getTrendColor()} />
        <Text style={[styles.statRingTrendText, { color: getTrendColor() }]}>
          {trend === 'stable' ? 'Stable' : trend === 'improving' ? 'Improving' : 'Watch'}
        </Text>
      </View>
      
      {/* Confidence indicator */}
      <View style={styles.confidenceBar}>
        <View style={[styles.confidenceFill, { width: `${confidence * 100}%`, backgroundColor: color }]} />
      </View>
    </Animated.View>
  );
};

// ========================================
// INSIGHT CARD
// ========================================
const InsightCard = ({ text, index }: { text: string; index: number }) => {
  const icons = ['bulb', 'body', 'nutrition', 'walk', 'moon'];
  const colors = [COLORS.warning, COLORS.primary, COLORS.accent, COLORS.success, COLORS.evening];
  
  return (
    <Animated.View 
      entering={FadeInDown.delay(300 + index * 100).duration(500)}
      style={styles.insightCard}
    >
      <View style={[styles.insightIcon, { backgroundColor: `${colors[index % colors.length]}20` }]}>
        <Ionicons name={icons[index % icons.length] as any} size={20} color={colors[index % colors.length]} />
      </View>
      <Text style={styles.insightText}>{text}</Text>
    </Animated.View>
  );
};

// ========================================
// MAIN BODY PAGE
// ========================================
export default function BodyPage() {
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);
  const [bodyStats, setBodyStats] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchBodyStats = async () => {
    try {
      const res = await axios.get(`${API_URL}/api/body-stats`);
      setBodyStats(res.data);
    } catch (error) {
      console.log('Error fetching body stats:', error);
      // Set default stats on error
      setBodyStats({
        carb_sensitivity: 50,
        evening_tolerance: 50,
        insulin_responsiveness: 50,
        activity_impact: 50,
        recovery_speed: 50,
        carb_sensitivity_confidence: 0.3,
        evening_tolerance_confidence: 0.3,
        insulin_responsiveness_confidence: 0.3,
        activity_impact_confidence: 0.3,
        recovery_speed_confidence: 0.3,
        insights: ["Keep logging meals to unlock personalized insights!"],
        total_meals_analyzed: 0,
        total_feedback_received: 0,
      });
    } finally {
      setIsLoading(false);
    }
  };

  useFocusEffect(useCallback(() => {
    fetchBodyStats();
  }, []));

  const onRefresh = async () => {
    setRefreshing(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    
    try {
      // Force recalculation
      await axios.post(`${API_URL}/api/body-stats/recalculate`);
      await fetchBodyStats();
    } catch (error) {
      console.log('Error refreshing:', error);
    }
    
    setRefreshing(false);
  };

  if (isLoading || !bodyStats) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Ionicons name="body" size={48} color={COLORS.primary} />
          <Text style={styles.loadingText}>Analyzing your body...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <Animated.View entering={FadeIn.duration(500)} style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton} 
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.back();
          }}
        >
          <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Your Body</Text>
        <TouchableOpacity 
          style={styles.infoButton}
          onPress={() => Haptics.selectionAsync()}
        >
          <Ionicons name="information-circle-outline" size={24} color={COLORS.textMuted} />
        </TouchableOpacity>
      </Animated.View>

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
        {/* Hero Section */}
        <Animated.View entering={FadeInDown.delay(100).duration(600)} style={styles.heroSection}>
          <View style={styles.heroIcon}>
            <Ionicons name="body" size={32} color={COLORS.primary} />
          </View>
          <Text style={styles.heroTitle}>How Your Body Works</Text>
          <Text style={styles.heroSubtitle}>
            These stats are calculated from your meals, feedback, and CGM data.
            They update automatically as you log more.
          </Text>
        </Animated.View>

        {/* Data Count Badge */}
        <Animated.View entering={FadeInDown.delay(150).duration(500)} style={styles.dataBadge}>
          <Ionicons name="analytics" size={16} color={COLORS.primary} />
          <Text style={styles.dataBadgeText}>
            Based on {bodyStats.total_meals_analyzed} meals & {bodyStats.total_feedback_received} feedback
          </Text>
        </Animated.View>

        {/* Stats Grid */}
        <Animated.View entering={FadeInDown.delay(200).duration(600)} style={styles.statsGrid}>
          <StatRing
            value={bodyStats.carb_sensitivity}
            label="Carb Sensitivity"
            icon="nutrition"
            color={COLORS.accent}
            confidence={bodyStats.carb_sensitivity_confidence}
            trend={bodyStats.carb_sensitivity_trend}
          />
          <StatRing
            value={bodyStats.evening_tolerance}
            label="Evening Tolerance"
            icon="moon"
            color={COLORS.evening}
            confidence={bodyStats.evening_tolerance_confidence}
            trend={bodyStats.evening_tolerance_trend}
          />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(300).duration(600)} style={styles.statsGrid}>
          <StatRing
            value={bodyStats.insulin_responsiveness}
            label="Insulin Response"
            icon="water"
            color={COLORS.primary}
            confidence={bodyStats.insulin_responsiveness_confidence}
            trend={bodyStats.insulin_responsiveness_trend}
          />
          <StatRing
            value={bodyStats.activity_impact}
            label="Activity Impact"
            icon="walk"
            color={COLORS.success}
            confidence={bodyStats.activity_impact_confidence}
            trend={bodyStats.activity_impact_trend}
          />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(400).duration(600)} style={styles.singleStatRow}>
          <StatRing
            value={bodyStats.recovery_speed}
            label="Recovery Speed"
            icon="pulse"
            color={COLORS.info}
            size={110}
            confidence={bodyStats.recovery_speed_confidence}
            trend={bodyStats.recovery_speed_trend}
          />
        </Animated.View>

        {/* Insights Section */}
        <Animated.View entering={FadeInDown.delay(500).duration(600)} style={styles.insightsSection}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionIconBg}>
              <Ionicons name="bulb" size={18} color={COLORS.warning} />
            </View>
            <Text style={styles.sectionTitle}>What This Means For You</Text>
          </View>
          
          {bodyStats.insights && bodyStats.insights.map((insight: string, idx: number) => (
            <InsightCard key={idx} text={insight} index={idx} />
          ))}
        </Animated.View>

        {/* How to Improve */}
        <Animated.View entering={FadeInDown.delay(600).duration(600)} style={styles.improveSection}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconBg, { backgroundColor: COLORS.successGlow }]}>
              <Ionicons name="trending-up" size={18} color={COLORS.success} />
            </View>
            <Text style={styles.sectionTitle}>How To Improve</Text>
          </View>
          
          <View style={styles.improveCard}>
            <View style={styles.improveItem}>
              <Ionicons name="camera" size={20} color={COLORS.primary} />
              <Text style={styles.improveText}>Log meals consistently to improve accuracy</Text>
            </View>
            <View style={styles.improveItem}>
              <Ionicons name="chatbubbles" size={20} color={COLORS.accent} />
              <Text style={styles.improveText}>Give feedback after meals (too low / just right / too high)</Text>
            </View>
            <View style={styles.improveItem}>
              <Ionicons name="walk" size={20} color={COLORS.success} />
              <Text style={styles.improveText}>Walk after meals and log it in feedback</Text>
            </View>
          </View>
        </Animated.View>

        {/* Disclaimer */}
        <Animated.View entering={FadeInDown.delay(700).duration(500)} style={styles.disclaimer}>
          <Ionicons name="shield-checkmark-outline" size={14} color={COLORS.textMuted} />
          <Text style={styles.disclaimerText}>
            These insights are educational estimates based on your app data. 
            Always consult your healthcare provider for medical decisions.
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  loadingText: {
    fontSize: 16,
    color: COLORS.textSecondary,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceElevated,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  infoButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },

  scrollContent: {
    padding: 20,
    paddingBottom: 100,
  },

  // Hero
  heroSection: {
    alignItems: 'center',
    marginBottom: 20,
  },
  heroIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: COLORS.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  heroTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: 8,
  },
  heroSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 20,
  },

  // Data Badge
  dataBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    alignSelf: 'center',
    marginBottom: 24,
  },
  dataBadgeText: {
    fontSize: 13,
    color: COLORS.primary,
    fontWeight: '600',
  },

  // Stats Grid
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 20,
  },
  singleStatRow: {
    alignItems: 'center',
    marginBottom: 24,
  },

  // Stat Ring
  statRingContainer: {
    alignItems: 'center',
    width: (width - 60) / 2,
  },
  statRingWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  statRingGlow: {
    position: 'absolute',
    borderRadius: 999,
    opacity: 0.15,
  },
  statRingCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statRingValue: {
    fontSize: 24,
    fontWeight: '800',
    marginTop: 2,
  },
  statRingLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 8,
    textAlign: 'center',
  },
  statRingTrend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  statRingTrendText: {
    fontSize: 10,
    fontWeight: '600',
  },
  confidenceBar: {
    width: 60,
    height: 3,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 2,
    marginTop: 6,
    overflow: 'hidden',
  },
  confidenceFill: {
    height: '100%',
    borderRadius: 2,
  },

  // Sections
  insightsSection: {
    marginBottom: 24,
  },
  improveSection: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  sectionIconBg: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.warningGlow,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },

  // Insight Card
  insightCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBg,
    borderRadius: RADIUS.lg,
    padding: 14,
    marginBottom: 10,
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  insightIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  insightText: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textPrimary,
    lineHeight: 20,
  },

  // Improve Card
  improveCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: RADIUS.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  improveItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  improveText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },

  // Disclaimer
  disclaimer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 8,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 11,
    color: COLORS.textMuted,
    lineHeight: 16,
  },
});
