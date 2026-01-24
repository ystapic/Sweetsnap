import React, { useCallback } from 'react';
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
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useAppState, getStateColor, getStateLabel, getGreeting } from '../../src/context/AppStateContext';
import { Card, Badge, COLORS } from '../../src/components/ui';

// Progress Ring Component
const StatusRing = ({ progress, size = 160, strokeWidth = 12, color = '#4CAF50' }: { progress: number; size?: number; strokeWidth?: number; color?: string }) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <Svg width={size} height={size}>
      <Defs>
        <LinearGradient id="statusGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor={color} />
          <Stop offset="100%" stopColor={color} stopOpacity={0.4} />
        </LinearGradient>
      </Defs>
      <Circle stroke="#1A1A2E" fill="none" cx={size / 2} cy={size / 2} r={radius} strokeWidth={strokeWidth} />
      <Circle
        stroke="url(#statusGradient)"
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
  const { state, refreshState, isLoading } = useAppState();
  const [refreshing, setRefreshing] = React.useState(false);

  useFocusEffect(useCallback(() => { refreshState(); }, [refreshState]));

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshState();
    setRefreshing(false);
  };

  const stateColor = getStateColor(state.dailyState);
  const stateLabel = getStateLabel(state.dailyState);
  const greeting = getGreeting(state.timeOfDay);

  // Stability score (simplified calculation)
  const stabilityScore = Math.min(100, Math.round(
    (state.userProgress.adherenceScore * 0.4) + 
    (Math.min(state.userProgress.streak, 10) * 5) + 
    (state.dailyStats.meals >= 3 ? 20 : state.dailyStats.meals * 5)
  ));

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
          <TouchableOpacity style={styles.profileButton} onPress={() => router.push('/(tabs)/profile')}>
            <View style={styles.avatarCircle}>
              <Ionicons name="person" size={18} color="#6C63FF" />
            </View>
          </TouchableOpacity>
        </Animated.View>

        {/* Primary Status Card - Visual Dominance */}
        <Animated.View entering={FadeInDown.delay(100)} style={styles.statusCard}>
          <View style={styles.statusContent}>
            <View style={styles.statusRingWrapper}>
              <StatusRing progress={stabilityScore} size={160} strokeWidth={12} color={stateColor} />
              <View style={styles.statusRingCenter}>
                <Text style={[styles.statusLabel, { color: stateColor }]}>{stateLabel}</Text>
                <Text style={styles.stabilityScore}>{stabilityScore}</Text>
                <Text style={styles.stabilityUnit}>%</Text>
              </View>
            </View>
            
            <View style={styles.statusMeta}>
              {/* Streak */}
              {state.userProgress.streak > 0 && (
                <View style={styles.streakBadge}>
                  <Ionicons name="flame" size={18} color="#FF9800" />
                  <Text style={styles.streakText}>{state.userProgress.streak} day streak</Text>
                </View>
              )}
              
              {/* Time of Day Badge */}
              {state.isEvening && (
                <View style={styles.eveningBadge}>
                  <Ionicons name="moon" size={14} color="#9C88FF" />
                  <Text style={styles.eveningBadgeText}>Evening</Text>
                </View>
              )}
            </View>
          </View>
          
          {/* Status Message */}
          <Text style={styles.statusMessage}>{state.statusMessage}</Text>
        </Animated.View>

        {/* Evening Mode Card (only when evening) */}
        {state.isEvening && (
          <Animated.View entering={FadeInDown.delay(150)} style={styles.eveningCard}>
            <View style={styles.eveningIcon}>
              <Ionicons name="moon" size={24} color="#9C88FF" />
            </View>
            <View style={styles.eveningContent}>
              <Text style={styles.eveningTitle}>Evening Mode</Text>
              <Text style={styles.eveningMessage}>
                Evening meals absorb differently. Consider lighter carbs and a post-dinner walk.
              </Text>
            </View>
          </Animated.View>
        )}

        {/* Secondary Cards Grid */}
        <Animated.View entering={FadeInDown.delay(200)} style={styles.secondaryGrid}>
          {/* Last Meal Impact */}
          {state.lastMeal && (
            <View style={styles.secondaryCard}>
              <View style={styles.secondaryHeader}>
                <Ionicons name="restaurant" size={18} color="#FF9800" />
                <Text style={styles.secondaryTitle}>Last Meal</Text>
              </View>
              <Text style={styles.secondaryValue}>{state.lastMeal.carbs}g</Text>
              <Text style={styles.secondaryLabel}>{state.lastMeal.foods.slice(0, 2).join(', ')}</Text>
              <View style={[styles.impactBadge, { 
                backgroundColor: state.lastMeal.impact === 'high' ? 'rgba(244, 67, 54, 0.15)' : 
                                state.lastMeal.impact === 'moderate' ? 'rgba(255, 152, 0, 0.15)' : 
                                'rgba(76, 175, 80, 0.15)' 
              }]}>
                <Text style={[styles.impactText, { 
                  color: state.lastMeal.impact === 'high' ? '#F44336' : 
                         state.lastMeal.impact === 'moderate' ? '#FF9800' : '#4CAF50' 
                }]}>
                  {state.lastMeal.impact?.toUpperCase() || 'MODERATE'} IMPACT
                </Text>
              </View>
            </View>
          )}

          {/* Today vs Yesterday */}
          <View style={styles.secondaryCard}>
            <View style={styles.secondaryHeader}>
              <Ionicons name="trending-up" size={18} color="#6C63FF" />
              <Text style={styles.secondaryTitle}>Today</Text>
            </View>
            <Text style={styles.secondaryValue}>{state.dailyStats.carbs.toFixed(0)}g</Text>
            <Text style={styles.secondaryLabel}>{state.dailyStats.meals} meals logged</Text>
            <View style={[styles.trendBadge, { 
              backgroundColor: state.trendComparison === 'better' ? 'rgba(76, 175, 80, 0.15)' : 
                              state.trendComparison === 'worse' ? 'rgba(244, 67, 54, 0.15)' : 
                              'rgba(136, 136, 136, 0.15)' 
            }]}>
              <Ionicons 
                name={state.trendComparison === 'better' ? 'arrow-down' : state.trendComparison === 'worse' ? 'arrow-up' : 'remove'} 
                size={12} 
                color={state.trendComparison === 'better' ? '#4CAF50' : state.trendComparison === 'worse' ? '#F44336' : '#888'} 
              />
              <Text style={[styles.trendText, { 
                color: state.trendComparison === 'better' ? '#4CAF50' : 
                       state.trendComparison === 'worse' ? '#F44336' : '#888' 
              }]}>vs yesterday</Text>
            </View>
          </View>
        </Animated.View>

        {/* CGM Card (if available) */}
        {state.cgm && (
          <Animated.View entering={FadeInDown.delay(225)} style={styles.cgmCard}>
            <View style={styles.cgmHeader}>
              <Ionicons name="pulse" size={20} color="#4CAF50" />
              <Text style={styles.cgmTitle}>Glucose</Text>
              {state.cgm.source === 'mock' && (
                <View style={styles.demoBadge}><Text style={styles.demoText}>DEMO</Text></View>
              )}
            </View>
            <View style={styles.cgmContent}>
              <Text style={styles.cgmValue}>{state.cgm.value}</Text>
              <Text style={styles.cgmUnit}>mg/dL</Text>
              <Ionicons
                name={state.cgm.trend === 'rising' ? 'arrow-up' : state.cgm.trend === 'falling' ? 'arrow-down' : 'remove'}
                size={28}
                color={state.cgm.trend === 'rising' ? '#FF9800' : state.cgm.trend === 'falling' ? '#2196F3' : '#4CAF50'}
              />
            </View>
          </Animated.View>
        )}

        {/* Last Suggestion */}
        {state.lastSuggestion && (
          <Animated.View entering={FadeInDown.delay(250)} style={styles.suggestionCard}>
            <View style={styles.suggestionHeader}>
              <Ionicons name="medical" size={20} color="#6C63FF" />
              <Text style={styles.suggestionTitle}>Last Suggestion</Text>
            </View>
            <Text style={styles.suggestionRange}>
              {state.lastSuggestion.min} – {state.lastSuggestion.max} units
            </Text>
            {state.lastSuggestion.explanation && (
              <Text style={styles.suggestionExplanation}>{state.lastSuggestion.explanation}</Text>
            )}
            <TouchableOpacity style={styles.coachLink} onPress={() => router.push('/(tabs)/chat')}>
              <Ionicons name="chatbubbles-outline" size={14} color="#6C63FF" />
              <Text style={styles.coachLinkText}>Ask Coach about this</Text>
            </TouchableOpacity>
          </Animated.View>
        )}

        {/* Single Actionable Suggestion */}
        <Animated.View entering={FadeInDown.delay(275)} style={styles.actionCard}>
          <View style={styles.actionIcon}>
            <Ionicons name="bulb" size={24} color="#FFC107" />
          </View>
          <View style={styles.actionContent}>
            <Text style={styles.actionTitle}>Next Step</Text>
            <Text style={styles.actionText}>{state.actionSuggestion}</Text>
          </View>
          <TouchableOpacity 
            style={styles.actionButton}
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); router.push('/camera'); }}
          >
            <Ionicons name="camera" size={20} color="#FFF" />
          </TouchableOpacity>
        </Animated.View>

        {/* Safety Disclaimer */}
        <Animated.View entering={FadeInDown.delay(300)} style={styles.disclaimer}>
          <Ionicons name="shield-checkmark-outline" size={14} color="#666" />
          <Text style={styles.disclaimerText}>
            Educational support only. Always consult your healthcare provider before dosing.
          </Text>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0F' },
  scrollContent: { padding: 20, paddingBottom: 120 },

  // Header
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 },
  greeting: { fontSize: 12, color: '#888', letterSpacing: 2, textTransform: 'uppercase' },
  heroTitle: { fontSize: 36, fontWeight: '800', color: '#FFF', fontStyle: 'italic', letterSpacing: -1, marginTop: 4 },
  profileButton: {},
  avatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(108, 99, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#6C63FF',
  },

  // Primary Status Card
  statusCard: { backgroundColor: '#12121A', borderRadius: 28, padding: 28, marginBottom: 20, borderWidth: 1, borderColor: '#1A1A2E' },
  statusContent: { alignItems: 'center', marginBottom: 20 },
  statusRingWrapper: { position: 'relative', alignItems: 'center', justifyContent: 'center' },
  statusRingCenter: { position: 'absolute', alignItems: 'center' },
  statusLabel: { fontSize: 14, fontWeight: '800', letterSpacing: 2 },
  stabilityScore: { fontSize: 48, fontWeight: '800', color: '#FFF', marginTop: 4 },
  stabilityUnit: { fontSize: 18, color: '#888', marginTop: -4 },
  statusMeta: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16 },
  streakBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255, 152, 0, 0.15)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  streakText: { fontSize: 13, fontWeight: '600', color: '#FF9800' },
  eveningBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(156, 136, 255, 0.15)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  eveningBadgeText: { fontSize: 12, color: '#9C88FF', fontWeight: '500' },
  statusMessage: { fontSize: 16, color: '#CCC', textAlign: 'center', lineHeight: 22 },

  // Evening Card
  eveningCard: { flexDirection: 'row', backgroundColor: '#1A1A2E', borderRadius: 20, padding: 20, marginBottom: 20, borderWidth: 1, borderColor: '#2A2A4E', gap: 16 },
  eveningIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(156, 136, 255, 0.15)', alignItems: 'center', justifyContent: 'center' },
  eveningContent: { flex: 1 },
  eveningTitle: { fontSize: 16, fontWeight: '700', color: '#9C88FF', marginBottom: 4 },
  eveningMessage: { fontSize: 13, color: '#AAA', lineHeight: 18 },

  // Secondary Grid
  secondaryGrid: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  secondaryCard: { flex: 1, backgroundColor: '#12121A', borderRadius: 20, padding: 16, borderWidth: 1, borderColor: '#1A1A2E' },
  secondaryHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  secondaryTitle: { fontSize: 12, color: '#888', fontWeight: '600' },
  secondaryValue: { fontSize: 28, fontWeight: '800', color: '#FFF' },
  secondaryLabel: { fontSize: 12, color: '#666', marginTop: 4, marginBottom: 8 },
  impactBadge: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  impactText: { fontSize: 9, fontWeight: '700', letterSpacing: 1 },
  trendBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  trendText: { fontSize: 10, fontWeight: '500' },

  // CGM Card
  cgmCard: { backgroundColor: '#12121A', borderRadius: 20, padding: 20, marginBottom: 16, borderWidth: 1, borderColor: '#1A1A2E' },
  cgmHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  cgmTitle: { fontSize: 14, color: '#888', flex: 1 },
  demoBadge: { backgroundColor: 'rgba(255, 152, 0, 0.2)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  demoText: { fontSize: 9, fontWeight: '700', color: '#FF9800', letterSpacing: 1 },
  cgmContent: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  cgmValue: { fontSize: 48, fontWeight: '800', color: '#FFF' },
  cgmUnit: { fontSize: 16, color: '#888' },

  // Suggestion Card
  suggestionCard: { backgroundColor: '#12121A', borderRadius: 20, padding: 20, marginBottom: 16, borderWidth: 1, borderColor: '#6C63FF33' },
  suggestionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  suggestionTitle: { fontSize: 14, color: '#888' },
  suggestionRange: { fontSize: 28, fontWeight: '800', color: '#6C63FF', marginBottom: 8 },
  suggestionExplanation: { fontSize: 13, color: '#888', lineHeight: 18, marginBottom: 12 },
  coachLink: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#1A1A2E' },
  coachLinkText: { fontSize: 13, color: '#6C63FF', fontWeight: '600' },

  // Action Card
  actionCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#12121A', borderRadius: 20, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: '#1A1A2E', gap: 16 },
  actionIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(255, 193, 7, 0.15)', alignItems: 'center', justifyContent: 'center' },
  actionContent: { flex: 1 },
  actionTitle: { fontSize: 12, color: '#888', fontWeight: '600', marginBottom: 4 },
  actionText: { fontSize: 15, color: '#FFF', fontWeight: '500' },
  actionButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#6C63FF', alignItems: 'center', justifyContent: 'center' },

  // Disclaimer
  disclaimer: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 8 },
  disclaimerText: { flex: 1, fontSize: 11, color: '#666', lineHeight: 16 },
});
