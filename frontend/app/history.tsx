import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import axios from 'axios';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface MealLog {
  id: string;
  foods: Array<{ name: string; carbs_min: number; carbs_max: number }>;
  total_carbs: number;
  insulin_dose: number;
  current_glucose?: number;
  confirmed_at: string;
  notes?: string;
}

export default function HistoryScreen() {
  const router = useRouter();
  const [meals, setMeals] = useState<MealLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    loadMeals();
  }, []);

  const loadMeals = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/meals?limit=50`);
      setMeals(response.data);
    } catch (error) {
      console.log('Error loading meals:', error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  const onRefresh = () => {
    setIsRefreshing(true);
    loadMeals();
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      return `Today, ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    } else if (diffDays === 1) {
      return `Yesterday, ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    } else {
      return date.toLocaleDateString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
  };

  const renderMealItem = ({ item, index }: { item: MealLog; index: number }) => (
    <Animated.View entering={FadeInDown.delay(index * 50)}>
      <TouchableOpacity style={styles.mealCard} activeOpacity={0.8}>
        <View style={styles.mealHeader}>
          <Text style={styles.mealTime}>{formatDate(item.confirmed_at)}</Text>
          {item.current_glucose && (
            <View style={styles.glucoseBadge}>
              <Text style={styles.glucoseText}>{item.current_glucose} mg/dL</Text>
            </View>
          )}
        </View>

        <View style={styles.mealStats}>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{item.total_carbs.toFixed(0)}g</Text>
            <Text style={styles.statLabel}>Carbs</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text style={[styles.statValue, styles.insulinValue]}>{item.insulin_dose.toFixed(1)}u</Text>
            <Text style={styles.statLabel}>Insulin</Text>
          </View>
        </View>

        <View style={styles.foodsList}>
          {item.foods.slice(0, 3).map((food, idx) => (
            <Text key={idx} style={styles.foodName}>
              {food.name}
            </Text>
          ))}
          {item.foods.length > 3 && (
            <Text style={styles.moreFoods}>+{item.foods.length - 3} more</Text>
          )}
        </View>
      </TouchableOpacity>
    </Animated.View>
  );

  const renderEmpty = () => (
    <Animated.View entering={FadeIn} style={styles.emptyContainer}>
      <Ionicons name="restaurant-outline" size={64} color="#333" />
      <Text style={styles.emptyTitle}>No Meals Yet</Text>
      <Text style={styles.emptyText}>Your meal history will appear here</Text>
      <TouchableOpacity
        style={styles.emptyButton}
        onPress={() => {
          Haptics.selectionAsync();
          router.push('/camera');
        }}
      >
        <Text style={styles.emptyButtonText}>Log Your First Meal</Text>
      </TouchableOpacity>
    </Animated.View>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <Animated.View entering={FadeIn} style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => {
            Haptics.selectionAsync();
            router.back();
          }}
        >
          <Ionicons name="arrow-back" size={24} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Meal History</Text>
        <View style={styles.headerSpacer} />
      </Animated.View>

      {/* Summary Stats */}
      {meals.length > 0 && (
        <Animated.View entering={FadeInDown.delay(100)} style={styles.summaryCard}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{meals.length}</Text>
            <Text style={styles.summaryLabel}>Total Meals</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>
              {meals.reduce((acc, m) => acc + m.total_carbs, 0).toFixed(0)}g
            </Text>
            <Text style={styles.summaryLabel}>Total Carbs</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>
              {meals.reduce((acc, m) => acc + m.insulin_dose, 0).toFixed(1)}u
            </Text>
            <Text style={styles.summaryLabel}>Total Insulin</Text>
          </View>
        </Animated.View>
      )}

      {/* Meal List */}
      <FlatList
        data={meals}
        renderItem={renderMealItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={!isLoading ? renderEmpty : null}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor="#6C63FF"
          />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1A1A1A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#FFF',
  },
  headerSpacer: {
    width: 44,
  },
  summaryCard: {
    flexDirection: 'row',
    backgroundColor: '#1A1A1A',
    marginHorizontal: 24,
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFF',
  },
  summaryLabel: {
    fontSize: 12,
    color: '#888',
    marginTop: 4,
  },
  summaryDivider: {
    width: 1,
    backgroundColor: '#333',
  },
  listContent: {
    padding: 24,
    paddingTop: 8,
  },
  mealCard: {
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  mealHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  mealTime: {
    fontSize: 14,
    color: '#888',
  },
  glucoseBadge: {
    backgroundColor: 'rgba(108, 99, 255, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  glucoseText: {
    color: '#6C63FF',
    fontSize: 12,
    fontWeight: '500',
  },
  mealStats: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFF',
  },
  insulinValue: {
    color: '#6C63FF',
  },
  statLabel: {
    fontSize: 12,
    color: '#888',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    backgroundColor: '#333',
  },
  foodsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  foodName: {
    backgroundColor: '#2A2A2A',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    color: '#CCC',
    fontSize: 12,
  },
  moreFoods: {
    color: '#666',
    fontSize: 12,
    paddingVertical: 4,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingTop: 80,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFF',
    marginTop: 24,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 16,
    color: '#888',
    marginBottom: 32,
  },
  emptyButton: {
    backgroundColor: '#6C63FF',
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 24,
  },
  emptyButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
});
