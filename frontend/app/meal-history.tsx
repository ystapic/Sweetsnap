import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Image,
  Dimensions,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeInDown, FadeInRight } from 'react-native-reanimated';
import axios from 'axios';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';
const { width } = Dimensions.get('window');

interface Food {
  name: string;
  carbs?: number;
  portion?: string;
}

interface Meal {
  id: string;
  timestamp: string;
  confirmed_at?: string;
  foods?: Food[];
  description?: string;
  carbs_min?: number;
  carbs_max?: number;
  total_carbs?: number;
  insulin_min?: number;
  insulin_max?: number;
  insulin_dose?: number;
  confidence?: string;
  photo_base64?: string;
  feedback?: string;
}

export default function MealHistoryScreen() {
  const router = useRouter();
  const [meals, setMeals] = useState<Meal[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchMeals = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/meals/history?limit=50`);
      setMeals(response.data.meals || []);
    } catch (error) {
      console.log('Error fetching meals:', error);
      // Use sample data if API fails
      setMeals([]);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(useCallback(() => {
    fetchMeals();
  }, []));

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchMeals();
    setRefreshing(false);
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
      return 'Today';
    } else if (date.toDateString() === yesterday.toDateString()) {
      return 'Yesterday';
    } else {
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
  };

  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString('en-US', { 
      hour: 'numeric', 
      minute: '2-digit',
      hour12: true 
    });
  };

  const getConfidenceColor = (confidence?: string) => {
    switch (confidence) {
      case 'high': return '#4CAF50';
      case 'medium': return '#FF9800';
      default: return '#F44336';
    }
  };

  const groupMealsByDate = () => {
    const groups: { [key: string]: Meal[] } = {};
    meals.forEach(meal => {
      const date = formatDate(meal.confirmed_at || meal.timestamp);
      if (!groups[date]) groups[date] = [];
      groups[date].push(meal);
    });
    return groups;
  };

  const groupedMeals = groupMealsByDate();

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <Animated.View entering={FadeIn} style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Meal History</Text>
        <View style={styles.headerSpacer} />
      </Animated.View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6C63FF" />}
      >
        {/* Stats Summary */}
        <Animated.View entering={FadeInDown.delay(100)} style={styles.statsCard}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{meals.length}</Text>
            <Text style={styles.statLabel}>Total Meals</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>
              {meals.reduce((acc, m) => acc + ((m.carbs_min || 0) + (m.carbs_max || 0)) / 2, 0).toFixed(0)}g
            </Text>
            <Text style={styles.statLabel}>Avg Carbs</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>
              {meals.filter(m => m.confidence === 'high').length}
            </Text>
            <Text style={styles.statLabel}>High Conf</Text>
          </View>
        </Animated.View>

        {/* Meal Groups */}
        {Object.keys(groupedMeals).length === 0 ? (
          <Animated.View entering={FadeInDown.delay(200)} style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <Ionicons name="restaurant-outline" size={48} color="#444" />
            </View>
            <Text style={styles.emptyTitle}>No Meals Yet</Text>
            <Text style={styles.emptyText}>Snap your first meal to start tracking!</Text>
            <TouchableOpacity 
              style={styles.snapButton}
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); router.push('/(tabs)/capture'); }}
            >
              <Ionicons name="camera" size={20} color="#FFF" />
              <Text style={styles.snapButtonText}>Snap a Meal</Text>
            </TouchableOpacity>
          </Animated.View>
        ) : (
          Object.entries(groupedMeals).map(([date, dateMeals], groupIndex) => (
            <Animated.View key={date} entering={FadeInDown.delay(200 + groupIndex * 100)}>
              <Text style={styles.dateHeader}>{date}</Text>
              {dateMeals.map((meal, index) => (
                <Animated.View 
                  key={meal.id} 
                  entering={FadeInRight.delay(index * 50)}
                >
                  <TouchableOpacity 
                    style={styles.mealCard}
                    onPress={() => Haptics.selectionAsync()}
                    activeOpacity={0.8}
                  >
                    {/* Meal Photo */}
                    <View style={styles.mealPhotoContainer}>
                      {meal.photo_base64 ? (
                        <Image source={{ uri: meal.photo_base64 }} style={styles.mealPhoto} />
                      ) : (
                        <View style={styles.mealPhotoPlaceholder}>
                          <Ionicons name="image-outline" size={24} color="#444" />
                        </View>
                      )}
                    </View>

                    {/* Meal Info */}
                    <View style={styles.mealInfo}>
                      <View style={styles.mealHeader}>
                        <Text style={styles.mealTime}>{formatTime(meal.confirmed_at || meal.timestamp)}</Text>
                        <View style={[styles.confidenceBadge, { backgroundColor: getConfidenceColor(meal.confidence) + '20' }]}>
                          <View style={[styles.confidenceDot, { backgroundColor: getConfidenceColor(meal.confidence) }]} />
                          <Text style={[styles.confidenceText, { color: getConfidenceColor(meal.confidence) }]}>
                            {meal.confidence || 'low'}
                          </Text>
                        </View>
                      </View>

                      <Text style={styles.mealDescription} numberOfLines={2}>
                        {meal.foods 
                          ? (Array.isArray(meal.foods) 
                              ? meal.foods.map((f: any) => typeof f === 'string' ? f : f.name).join(', ')
                              : meal.foods)
                          : meal.description || 'Meal logged'}
                      </Text>

                      <View style={styles.mealStats}>
                        <View style={styles.mealStat}>
                          <Ionicons name="nutrition" size={14} color="#6C63FF" />
                          <Text style={styles.mealStatText}>
                            {meal.total_carbs 
                              ? `${meal.total_carbs}g` 
                              : (meal.carbs_min && meal.carbs_max 
                                ? `${meal.carbs_min}-${meal.carbs_max}g` 
                                : 'N/A')}
                          </Text>
                        </View>
                        {(meal.insulin_dose || (meal.insulin_min && meal.insulin_max)) && (
                          <View style={styles.mealStat}>
                            <Ionicons name="medical" size={14} color="#FF9800" />
                            <Text style={styles.mealStatText}>
                              {meal.insulin_dose 
                                ? `${meal.insulin_dose}u`
                                : `${meal.insulin_min}-${meal.insulin_max}u`}
                            </Text>
                          </View>
                        )}
                        {meal.feedback && (
                          <View style={[styles.feedbackBadge, 
                            { backgroundColor: meal.feedback === 'right' ? '#4CAF5020' : 
                              meal.feedback === 'high' ? '#F4433620' : '#FF980020' }
                          ]}>
                            <Text style={[styles.feedbackText,
                              { color: meal.feedback === 'right' ? '#4CAF50' : 
                                meal.feedback === 'high' ? '#F44336' : '#FF9800' }
                            ]}>
                              {meal.feedback === 'right' ? '✓ Right' : 
                               meal.feedback === 'high' ? '↑ High' : '↓ Low'}
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>

                    <Ionicons name="chevron-forward" size={20} color="#444" />
                  </TouchableOpacity>
                </Animated.View>
              ))}
            </Animated.View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0F' },
  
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
    borderRadius: 22,
    backgroundColor: '#1A1A2E',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '600', color: '#FFF' },
  headerSpacer: { width: 44 },

  scrollContent: { padding: 20, paddingBottom: 40 },

  // Stats Card
  statsCard: {
    flexDirection: 'row',
    backgroundColor: '#12121A',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#1A1A2E',
  },
  statItem: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 24, fontWeight: '700', color: '#FFF' },
  statLabel: { fontSize: 12, color: '#888', marginTop: 4 },
  statDivider: { width: 1, backgroundColor: '#2A2A4E', marginHorizontal: 16 },

  // Empty State
  emptyState: { alignItems: 'center', paddingVertical: 60 },
  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#1A1A2E',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  emptyTitle: { fontSize: 20, fontWeight: '600', color: '#FFF', marginBottom: 8 },
  emptyText: { fontSize: 14, color: '#888', marginBottom: 24 },
  snapButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#6C63FF',
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 16,
  },
  snapButtonText: { fontSize: 16, fontWeight: '600', color: '#FFF' },

  // Date Header
  dateHeader: {
    fontSize: 12,
    fontWeight: '700',
    color: '#888',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 12,
    marginTop: 8,
  },

  // Meal Card
  mealCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12121A',
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#1A1A2E',
    gap: 12,
  },
  mealPhotoContainer: { width: 70, height: 70, borderRadius: 12, overflow: 'hidden' },
  mealPhoto: { width: '100%', height: '100%' },
  mealPhotoPlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: '#1A1A2E',
    justifyContent: 'center',
    alignItems: 'center',
  },
  mealInfo: { flex: 1 },
  mealHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  mealTime: { fontSize: 14, fontWeight: '600', color: '#FFF' },
  confidenceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    gap: 4,
  },
  confidenceDot: { width: 6, height: 6, borderRadius: 3 },
  confidenceText: { fontSize: 10, fontWeight: '600', textTransform: 'uppercase' },
  mealDescription: { fontSize: 13, color: '#888', marginBottom: 8 },
  mealStats: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mealStat: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  mealStatText: { fontSize: 12, color: '#AAA' },
  feedbackBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  feedbackText: { fontSize: 10, fontWeight: '600' },
});
