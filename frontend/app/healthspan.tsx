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
  withTiming,
  withRepeat,
  withSequence,
  Easing 
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useAppState } from '../src/context/AppStateContext';
import axios from 'axios';

const { width } = Dimensions.get('window');
const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

// Healthspan Ring Component
const HealthspanRing = ({ age, size = 200, strokeWidth = 16 }: { age: number; size?: number; strokeWidth?: number }) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  // Age is typically 20-80, normalize to 0-100 for display
  const normalizedAge = Math.max(0, Math.min(100, ((80 - age) / 60) * 100));
  const strokeDashoffset = circumference - (normalizedAge / 100) * circumference;
  
  const getAgeColor = () => {
    if (age < 30) return '#4CAF50';
    if (age < 40) return '#8BC34A';
    if (age < 50) return '#FF9800';
    return '#F44336';
  };
  
  const ageColor = getAgeColor();
  const pulseScale = useSharedValue(1);
  
  useEffect(() => {
    pulseScale.value = withRepeat(
      withSequence(
        withTiming(1.02, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
  }, []);
  
  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
  }));

  return (
    <Animated.View style={[styles.ringContainer, { width: size, height: size }, pulseStyle]}>
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id="healthGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={ageColor} />
            <Stop offset="100%" stopColor={ageColor} stopOpacity={0.4} />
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
          stroke="url(#healthGradient)"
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
      <View style={styles.ringCenter}>
        <Text style={[styles.ringLabel, { color: ageColor }]}>METABOLIC</Text>
        <Text style={styles.ringAge}>{age.toFixed(1)}</Text>
        <Text style={styles.ringUnit}>years</Text>
      </View>
    </Animated.View>
  );
};

// Driver Card Component
const DriverCard = ({ icon, label, value, trend, color, description }: {
  icon: string;
  label: string;
  value: string;
  trend: 'up' | 'down' | 'stable';
  color: string;
  description: string;
}) => (
  <View style={styles.driverCard}>
    <View style={[styles.driverIcon, { backgroundColor: `${color}20` }]}>
      <Ionicons name={icon as any} size={22} color={color} />
    </View>
    <View style={styles.driverInfo}>
      <Text style={styles.driverLabel}>{label}</Text>
      <Text style={styles.driverDescription}>{description}</Text>
    </View>
    <View style={styles.driverRight}>
      <Text style={[styles.driverValue, { color }]}>{value}</Text>
      <View style={[styles.trendBadge, { backgroundColor: trend === 'up' ? '#4CAF5020' : trend === 'down' ? '#F4433620' : '#88888820' }]}>
        <Ionicons 
          name={trend === 'up' ? 'arrow-up' : trend === 'down' ? 'arrow-down' : 'remove'} 
          size={12} 
          color={trend === 'up' ? '#4CAF50' : trend === 'down' ? '#F44336' : '#888'} 
        />
      </View>
    </View>
  </View>
);

export default function HealthspanScreen() {
  const router = useRouter();
  const { state, refreshState } = useAppState();
  const [refreshing, setRefreshing] = useState(false);
  const [metabolicAge, setMetabolicAge] = useState(35.2);
  const [chronologicalAge, setChronologicalAge] = useState(38);
  const [history, setHistory] = useState<{date: string; age: number}[]>([]);
  
  const [drivers, setDrivers] = useState([
    { icon: 'time', label: 'Consistency', value: '85%', trend: 'up' as const, color: '#4CAF50', description: 'Meal logging regularity' },
    { icon: 'pulse', label: 'Stability', value: '72%', trend: 'stable' as const, color: '#6C63FF', description: 'Glucose variability' },
    { icon: 'moon', label: 'Evening', value: '68%', trend: 'down' as const, color: '#9C88FF', description: 'Post-dinner control' },
    { icon: 'fitness', label: 'Activity', value: '60%', trend: 'up' as const, color: '#FF9800', description: 'Movement & exercise' },
  ]);

  useFocusEffect(useCallback(() => {
    calculateMetabolicAge();
    fetchHistory();
  }, []));

  const calculateMetabolicAge = async () => {
    try {
      // Calculate based on SnapScore and user behavior
      const snapScore = state.userProgress.adherenceScore || 50;
      const streak = state.userProgress.streak || 0;
      const mealsLogged = state.userProgress.totalMealsLogged || 0;
      
      // Base metabolic age calculation
      // Higher SnapScore = younger metabolic age
      let baseAge = chronologicalAge;
      
      // Reduce age based on good behaviors
      if (snapScore > 70) baseAge -= 2;
      if (snapScore > 85) baseAge -= 1.5;
      if (streak > 7) baseAge -= 1;
      if (mealsLogged > 50) baseAge -= 0.5;
      
      // Add penalties for poor behaviors (simulated)
      if (state.isEvening && state.dailyState === 'variable') baseAge += 0.5;
      
      setMetabolicAge(Math.max(20, Math.min(80, baseAge)));
      
      // Update drivers based on real data
      setDrivers([
        { 
          icon: 'time', 
          label: 'Consistency', 
          value: `${Math.min(100, (mealsLogged / 50) * 100).toFixed(0)}%`, 
          trend: streak > 3 ? 'up' : 'stable', 
          color: '#4CAF50', 
          description: 'Meal logging regularity' 
        },
        { 
          icon: 'pulse', 
          label: 'Stability', 
          value: state.cgm ? '75%' : '70%', 
          trend: 'stable', 
          color: '#6C63FF', 
          description: 'Glucose variability' 
        },
        { 
          icon: 'moon', 
          label: 'Evening', 
          value: state.isEvening ? '65%' : '72%', 
          trend: state.isEvening ? 'down' : 'stable', 
          color: '#9C88FF', 
          description: 'Post-dinner control' 
        },
        { 
          icon: 'fitness', 
          label: 'Activity', 
          value: '60%', 
          trend: 'up', 
          color: '#FF9800', 
          description: 'Movement & exercise' 
        },
      ]);
    } catch (error) {
      console.log('Error calculating metabolic age:', error);
    }
  };

  const fetchHistory = async () => {
    // Generate mock history for demo
    const hist = [];
    for (let i = 30; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      hist.push({
        date: date.toISOString().split('T')[0],
        age: metabolicAge + (Math.random() - 0.5) * 2,
      });
    }
    setHistory(hist);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshState();
    await calculateMetabolicAge();
    setRefreshing(false);
  };

  const ageDifference = chronologicalAge - metabolicAge;
  const isYounger = ageDifference > 0;

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <Animated.View entering={FadeIn} style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Metabolic Age</Text>
        <TouchableOpacity style={styles.infoButton} onPress={() => Haptics.selectionAsync()}>
          <Ionicons name="information-circle-outline" size={24} color="#888" />
        </TouchableOpacity>
      </Animated.View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6C63FF" />}
      >
        {/* Hero Section */}
        <Animated.View entering={FadeInDown.delay(100)} style={styles.heroSection}>
          <HealthspanRing age={metabolicAge} />
          
          <View style={styles.ageComparison}>
            <View style={[styles.ageBadge, isYounger ? styles.ageBadgePositive : styles.ageBadgeNegative]}>
              <Ionicons 
                name={isYounger ? 'trending-down' : 'trending-up'} 
                size={18} 
                color={isYounger ? '#4CAF50' : '#F44336'} 
              />
              <Text style={[styles.ageBadgeText, { color: isYounger ? '#4CAF50' : '#F44336' }]}>
                {Math.abs(ageDifference).toFixed(1)} years {isYounger ? 'younger' : 'older'}
              </Text>
            </View>
            <Text style={styles.chronoAge}>vs. chronological age of {chronologicalAge}</Text>
          </View>
          
          <Text style={styles.heroMessage}>
            {isYounger 
              ? "You're aging slower than average! Keep up the great habits."
              : "Room for improvement. Focus on consistency and evening meals."}
          </Text>
        </Animated.View>

        {/* What is Metabolic Age */}
        <Animated.View entering={FadeInDown.delay(200)} style={styles.infoCard}>
          <View style={styles.infoHeader}>
            <Ionicons name="help-circle" size={20} color="#6C63FF" />
            <Text style={styles.infoTitle}>What is Metabolic Age?</Text>
          </View>
          <Text style={styles.infoText}>
            Your Metabolic Age reflects how well your body manages blood sugar compared to typical aging patterns. 
            It's influenced by your logging consistency, glucose stability, and lifestyle habits.
          </Text>
          <Text style={styles.infoDisclaimer}>
            This is an educational estimate, not a medical diagnosis.
          </Text>
        </Animated.View>

        {/* Health Drivers */}
        <Animated.View entering={FadeInDown.delay(300)} style={styles.driversSection}>
          <Text style={styles.sectionTitle}>HEALTH DRIVERS</Text>
          <Text style={styles.sectionSubtitle}>Factors influencing your metabolic age</Text>
          
          {drivers.map((driver, index) => (
            <Animated.View key={driver.label} entering={FadeInDown.delay(350 + index * 50)}>
              <DriverCard {...driver} />
            </Animated.View>
          ))}
        </Animated.View>

        {/* Trend Section */}
        <Animated.View entering={FadeInDown.delay(500)} style={styles.trendSection}>
          <Text style={styles.sectionTitle}>30-DAY TREND</Text>
          <View style={styles.trendCard}>
            <View style={styles.trendHeader}>
              <Text style={styles.trendValue}>{metabolicAge.toFixed(1)}</Text>
              <View style={styles.trendChange}>
                <Ionicons name="trending-down" size={16} color="#4CAF50" />
                <Text style={styles.trendChangeText}>-0.8 years</Text>
              </View>
            </View>
            <View style={styles.trendBars}>
              {history.slice(-14).map((h, i) => (
                <View 
                  key={i} 
                  style={[
                    styles.trendBar, 
                    { height: Math.max(20, (80 - h.age) * 2), backgroundColor: h.age < metabolicAge ? '#4CAF50' : '#6C63FF' }
                  ]} 
                />
              ))}
            </View>
            <View style={styles.trendLabels}>
              <Text style={styles.trendLabel}>14 days ago</Text>
              <Text style={styles.trendLabel}>Today</Text>
            </View>
          </View>
        </Animated.View>

        {/* Improvement Tips */}
        <Animated.View entering={FadeInDown.delay(600)} style={styles.tipsSection}>
          <Text style={styles.sectionTitle}>HOW TO IMPROVE</Text>
          
          <View style={styles.tipCard}>
            <View style={styles.tipIcon}>
              <Ionicons name="restaurant" size={20} color="#6C63FF" />
            </View>
            <View style={styles.tipContent}>
              <Text style={styles.tipTitle}>Log meals consistently</Text>
              <Text style={styles.tipText}>Aim for 3 meals/day to build a reliable pattern</Text>
            </View>
          </View>
          
          <View style={styles.tipCard}>
            <View style={styles.tipIcon}>
              <Ionicons name="moon" size={20} color="#9C88FF" />
            </View>
            <View style={styles.tipContent}>
              <Text style={styles.tipTitle}>Master evening meals</Text>
              <Text style={styles.tipText}>Dinner choices have the biggest impact on overnight glucose</Text>
            </View>
          </View>
          
          <View style={styles.tipCard}>
            <View style={styles.tipIcon}>
              <Ionicons name="walk" size={20} color="#FF9800" />
            </View>
            <View style={styles.tipContent}>
              <Text style={styles.tipTitle}>Post-meal movement</Text>
              <Text style={styles.tipText}>A 10-minute walk after meals can reduce spikes</Text>
            </View>
          </View>
        </Animated.View>

        {/* Disclaimer */}
        <Animated.View entering={FadeInDown.delay(700)} style={styles.disclaimer}>
          <Ionicons name="information-circle" size={16} color="#666" />
          <Text style={styles.disclaimerText}>
            Metabolic Age is an educational metric based on your app usage patterns. 
            It is not a medical measurement and should not be used for diagnosis or treatment decisions.
          </Text>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F0F1A' },
  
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
    backgroundColor: '#1E1E32',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '600', color: '#FFF' },
  infoButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },

  scrollContent: { padding: 20, paddingBottom: 40 },

  // Hero Section
  heroSection: { alignItems: 'center', marginBottom: 24 },
  ringContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  ringCenter: {
    position: 'absolute',
    alignItems: 'center',
  },
  ringLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 2,
  },
  ringAge: {
    fontSize: 48,
    fontWeight: '800',
    color: '#FFF',
    marginTop: -4,
  },
  ringUnit: {
    fontSize: 14,
    color: '#A1A1B5',
    fontWeight: '500',
  },
  ageComparison: { alignItems: 'center', marginBottom: 16 },
  ageBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 8,
  },
  ageBadgePositive: { backgroundColor: 'rgba(16, 185, 129, 0.15)' },
  ageBadgeNegative: { backgroundColor: 'rgba(239, 68, 68, 0.15)' },
  ageBadgeText: { fontSize: 16, fontWeight: '600' },
  chronoAge: { fontSize: 14, color: '#A1A1B5' },
  heroMessage: {
    fontSize: 15,
    color: '#A1A1B5',
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: 20,
  },

  // Info Card
  infoCard: {
    backgroundColor: 'rgba(30, 30, 50, 0.8)',
    borderRadius: 18,
    padding: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.15)',
  },
  infoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  infoTitle: { fontSize: 14, fontWeight: '600', color: '#FFF' },
  infoText: { fontSize: 13, color: '#A1A1B5', lineHeight: 20 },
  infoDisclaimer: { fontSize: 11, color: '#6B6B80', marginTop: 10, fontStyle: 'italic' },

  // Drivers Section
  driversSection: { marginBottom: 24 },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6B6B80',
    letterSpacing: 2,
    marginBottom: 4,
  },
  sectionSubtitle: { fontSize: 13, color: '#6B6B80', marginBottom: 16 },
  driverCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(30, 30, 50, 0.8)',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  driverIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  driverInfo: { flex: 1 },
  driverLabel: { fontSize: 15, fontWeight: '600', color: '#FFF' },
  driverDescription: { fontSize: 12, color: '#A1A1B5', marginTop: 2 },
  driverRight: { alignItems: 'flex-end' },
  driverValue: { fontSize: 18, fontWeight: '700' },
  trendBadge: {
    width: 24,
    height: 24,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
  },

  // Trend Section
  trendSection: { marginBottom: 24 },
  trendCard: {
    backgroundColor: 'rgba(30, 30, 50, 0.8)',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.15)',
  },
  trendHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  trendValue: { fontSize: 28, fontWeight: '700', color: '#FFF' },
  trendChange: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  trendChangeText: { fontSize: 13, color: '#10B981', fontWeight: '600' },
  trendBars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 80,
    gap: 4,
  },
  trendBar: {
    flex: 1,
    borderRadius: 4,
    minHeight: 20,
  },
  trendLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  trendLabel: { fontSize: 11, color: '#6B6B80' },

  // Tips Section
  tipsSection: { marginBottom: 24 },
  tipCard: {
    flexDirection: 'row',
    backgroundColor: 'rgba(30, 30, 50, 0.8)',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  tipIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(139, 92, 246, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tipContent: { flex: 1 },
  tipTitle: { fontSize: 14, fontWeight: '600', color: '#FFF', marginBottom: 2 },
  tipText: { fontSize: 12, color: '#A1A1B5', lineHeight: 18 },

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
    color: '#6B6B80',
    lineHeight: 16,
  },
});
