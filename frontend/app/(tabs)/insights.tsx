import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Dimensions, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { BarChart, LineChart } from 'react-native-gifted-charts';
import axios from 'axios';

const { width } = Dimensions.get('window');
const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

export default function InsightsTab() {
  const [dailyData, setDailyData] = useState<any>(null);
  const [timeInRange, setTimeInRange] = useState<any>(null);
  const [trends, setTrends] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState<'7' | '14' | '30'>('7');

  const loadData = async () => {
    try {
      const [dailyRes, tirRes, trendsRes] = await Promise.all([
        axios.get(`${API_URL}/api/insights/daily?days=${selectedPeriod}`),
        axios.get(`${API_URL}/api/insights/time-in-range?days=${selectedPeriod}`),
        axios.get(`${API_URL}/api/insights/trends`),
      ]);
      setDailyData(dailyRes.data);
      setTimeInRange(tirRes.data);
      setTrends(trendsRes.data.insights || []);
    } catch (error) {
      console.log('Error loading insights:', error);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [selectedPeriod])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  // Prepare chart data
  const carbsChartData = dailyData?.data
    ? Object.entries(dailyData.data)
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-7)
        .map(([date, data]: [string, any]) => ({
          value: data.carbs || 0,
          label: date.slice(-2),
          frontColor: '#FF9800',
        }))
    : [];

  const insulinChartData = dailyData?.data
    ? Object.entries(dailyData.data)
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-7)
        .map(([date, data]: [string, any]) => ({
          value: data.insulin || 0,
          label: date.slice(-2),
          frontColor: '#6C63FF',
        }))
    : [];

  const glucoseChartData = dailyData?.data
    ? Object.entries(dailyData.data)
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-7)
        .map(([date, data]: [string, any]) => ({
          value: data.avg_glucose || 0,
          dataPointText: data.avg_glucose ? `${data.avg_glucose}` : '',
        }))
    : [];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6C63FF" />}
      >
        {/* Header */}
        <Animated.View entering={FadeIn} style={styles.header}>
          <Text style={styles.title}>Insights</Text>
          <View style={styles.periodSelector}>
            {(['7', '14', '30'] as const).map((period) => (
              <TouchableOpacity
                key={period}
                style={[styles.periodButton, selectedPeriod === period && styles.periodButtonActive]}
                onPress={() => setSelectedPeriod(period)}
              >
                <Text style={[styles.periodText, selectedPeriod === period && styles.periodTextActive]}>{period}d</Text>
              </TouchableOpacity>
            ))}
          </View>
        </Animated.View>

        {/* Time in Range */}
        {timeInRange?.has_data && (
          <Animated.View entering={FadeInDown.delay(100)} style={styles.tirCard}>
            <Text style={styles.cardTitle}>Time in Range</Text>
            <View style={styles.tirContainer}>
              <View style={styles.tirBar}>
                <View style={[styles.tirSegment, { flex: timeInRange.below_range_percent, backgroundColor: '#F44336' }]} />
                <View style={[styles.tirSegment, { flex: timeInRange.in_range_percent, backgroundColor: '#4CAF50' }]} />
                <View style={[styles.tirSegment, { flex: timeInRange.above_range_percent, backgroundColor: '#FF9800' }]} />
              </View>
              <View style={styles.tirLegend}>
                <View style={styles.tirLegendItem}>
                  <View style={[styles.tirDot, { backgroundColor: '#F44336' }]} />
                  <Text style={styles.tirLabel}>Low {timeInRange.below_range_percent}%</Text>
                </View>
                <View style={styles.tirLegendItem}>
                  <View style={[styles.tirDot, { backgroundColor: '#4CAF50' }]} />
                  <Text style={styles.tirLabel}>In Range {timeInRange.in_range_percent}%</Text>
                </View>
                <View style={styles.tirLegendItem}>
                  <View style={[styles.tirDot, { backgroundColor: '#FF9800' }]} />
                  <Text style={styles.tirLabel}>High {timeInRange.above_range_percent}%</Text>
                </View>
              </View>
              <Text style={styles.tirAvg}>Avg Glucose: {timeInRange.average_glucose} mg/dL</Text>
            </View>
          </Animated.View>
        )}

        {/* Carbs Chart */}
        {carbsChartData.length > 0 && (
          <Animated.View entering={FadeInDown.delay(200)} style={styles.chartCard}>
            <Text style={styles.cardTitle}>Daily Carbs</Text>
            <BarChart
              data={carbsChartData}
              width={width - 80}
              height={150}
              barWidth={24}
              spacing={16}
              roundedTop
              xAxisColor="#333"
              yAxisColor="#333"
              yAxisTextStyle={{ color: '#888', fontSize: 10 }}
              xAxisLabelTextStyle={{ color: '#888', fontSize: 10 }}
              noOfSections={4}
              backgroundColor="transparent"
              hideRules
            />
          </Animated.View>
        )}

        {/* Insulin Chart */}
        {insulinChartData.length > 0 && (
          <Animated.View entering={FadeInDown.delay(300)} style={styles.chartCard}>
            <Text style={styles.cardTitle}>Daily Insulin</Text>
            <BarChart
              data={insulinChartData}
              width={width - 80}
              height={150}
              barWidth={24}
              spacing={16}
              roundedTop
              xAxisColor="#333"
              yAxisColor="#333"
              yAxisTextStyle={{ color: '#888', fontSize: 10 }}
              xAxisLabelTextStyle={{ color: '#888', fontSize: 10 }}
              noOfSections={4}
              backgroundColor="transparent"
              hideRules
            />
          </Animated.View>
        )}

        {/* AI Insights */}
        {trends.length > 0 && (
          <Animated.View entering={FadeInDown.delay(400)} style={styles.insightsCard}>
            <Text style={styles.cardTitle}>AI Insights</Text>
            {trends.map((insight, index) => (
              <View key={index} style={styles.insightRow}>
                <View style={styles.insightIcon}>
                  <Ionicons name={insight.icon as any || 'bulb'} size={20} color="#6C63FF" />
                </View>
                <View style={styles.insightText}>
                  <Text style={styles.insightTitle}>{insight.title}</Text>
                  <Text style={styles.insightMessage}>{insight.message}</Text>
                </View>
              </View>
            ))}
          </Animated.View>
        )}

        {/* No Data State */}
        {!dailyData?.data || Object.keys(dailyData.data).length === 0 ? (
          <Animated.View entering={FadeInDown.delay(200)} style={styles.emptyState}>
            <Ionicons name="stats-chart-outline" size={64} color="#333" />
            <Text style={styles.emptyTitle}>No Data Yet</Text>
            <Text style={styles.emptyText}>Log meals to see your insights</Text>
          </Animated.View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0A' },
  scrollContent: { padding: 20, paddingBottom: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  title: { fontSize: 28, fontWeight: '700', color: '#FFF' },
  periodSelector: { flexDirection: 'row', backgroundColor: '#1A1A1A', borderRadius: 12, padding: 4 },
  periodButton: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  periodButtonActive: { backgroundColor: '#6C63FF' },
  periodText: { color: '#888', fontSize: 14, fontWeight: '500' },
  periodTextActive: { color: '#FFF' },
  tirCard: { backgroundColor: '#1A1A1A', borderRadius: 16, padding: 16, marginBottom: 16 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#FFF', marginBottom: 16 },
  tirContainer: { gap: 12 },
  tirBar: { flexDirection: 'row', height: 24, borderRadius: 12, overflow: 'hidden' },
  tirSegment: { height: '100%' },
  tirLegend: { flexDirection: 'row', justifyContent: 'space-around' },
  tirLegendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tirDot: { width: 10, height: 10, borderRadius: 5 },
  tirLabel: { color: '#888', fontSize: 12 },
  tirAvg: { color: '#FFF', fontSize: 16, fontWeight: '600', textAlign: 'center' },
  chartCard: { backgroundColor: '#1A1A1A', borderRadius: 16, padding: 16, marginBottom: 16 },
  insightsCard: { backgroundColor: '#1A1A1A', borderRadius: 16, padding: 16, marginBottom: 16 },
  insightRow: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  insightIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(108, 99, 255, 0.15)', justifyContent: 'center', alignItems: 'center' },
  insightText: { flex: 1 },
  insightTitle: { color: '#FFF', fontSize: 14, fontWeight: '600' },
  insightMessage: { color: '#888', fontSize: 13, marginTop: 4 },
  emptyState: { alignItems: 'center', paddingTop: 60 },
  emptyTitle: { fontSize: 20, fontWeight: '600', color: '#FFF', marginTop: 16 },
  emptyText: { fontSize: 14, color: '#888', marginTop: 8 },
});
