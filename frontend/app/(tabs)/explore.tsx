import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import axios from 'axios';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

const CATEGORY_ICONS: Record<string, string> = {
  basics: 'school',
  tips: 'bulb',
  science: 'flask',
  recipes: 'restaurant',
  advanced: 'trending-up',
  lifestyle: 'heart',
  cgm: 'pulse',
  stories: 'book',
  family: 'people',
  future: 'rocket',
};

const CATEGORY_COLORS: Record<string, string> = {
  basics: '#4CAF50',
  tips: '#FF9800',
  science: '#2196F3',
  recipes: '#E91E63',
  advanced: '#9C27B0',
  lifestyle: '#F44336',
  cgm: '#00BCD4',
  stories: '#6C63FF',
  family: '#FF5722',
  future: '#00BCD4',
};

export default function ExploreTab() {
  const router = useRouter();
  const [articles, setArticles] = useState<any[]>([]);
  const [personalized, setPersonalized] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const loadContent = async () => {
    try {
      const [articlesRes, personalizedRes] = await Promise.all([
        axios.get(`${API_URL}/api/explore/articles${selectedCategory ? `?category=${selectedCategory}` : ''}`),
        axios.get(`${API_URL}/api/explore/personalized`),
      ]);
      setArticles(articlesRes.data.articles || []);
      setPersonalized(personalizedRes.data.suggestions || []);
    } catch (error) {
      console.log('Error loading content:', error);
    }
  };

  useEffect(() => {
    loadContent();
  }, [selectedCategory]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadContent();
    setRefreshing(false);
  };

  const categories = ['basics', 'tips', 'science', 'recipes', 'stories', 'lifestyle', 'future'];

  const renderArticleCard = (article: any, index: number) => (
    <Animated.View key={article.id} entering={FadeInDown.delay(100 + index * 50)}>
      <TouchableOpacity
        style={styles.articleCard}
        onPress={() => {
          Haptics.selectionAsync();
          router.push({ pathname: '/article', params: { articleId: article.id } });
        }}
      >
        <View style={[styles.articleIcon, { backgroundColor: `${CATEGORY_COLORS[article.category] || '#6C63FF'}20` }]}>
          <Ionicons
            name={(CATEGORY_ICONS[article.category] || 'document') as any}
            size={24}
            color={CATEGORY_COLORS[article.category] || '#6C63FF'}
          />
        </View>
        <View style={styles.articleContent}>
          <View style={styles.articleHeader}>
            <Text style={styles.articleType}>{article.type.toUpperCase()}</Text>
            <Text style={styles.articleTime}>{article.read_time} min</Text>
          </View>
          <Text style={styles.articleTitle}>{article.title}</Text>
          <Text style={styles.articleSummary} numberOfLines={2}>{article.summary}</Text>
          {article.carbs !== undefined && (
            <View style={styles.carbsBadge}>
              <Ionicons name="nutrition" size={14} color="#FF9800" />
              <Text style={styles.carbsText}>{article.carbs}g carbs</Text>
            </View>
          )}
        </View>
        <Ionicons name="chevron-forward" size={20} color="#666" />
      </TouchableOpacity>
    </Animated.View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6C63FF" />}
      >
        {/* Header */}
        <Animated.View entering={FadeIn} style={styles.header}>
          <Text style={styles.title}>Explore</Text>
          <Text style={styles.subtitle}>Learn & improve your diabetes management</Text>
        </Animated.View>

        {/* Category Filter */}
        <Animated.View entering={FadeInDown.delay(50)}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
            <TouchableOpacity
              style={[styles.categoryChip, !selectedCategory && styles.categoryChipActive]}
              onPress={() => setSelectedCategory(null)}
            >
              <Text style={[styles.categoryText, !selectedCategory && styles.categoryTextActive]}>All</Text>
            </TouchableOpacity>
            {categories.map((cat) => (
              <TouchableOpacity
                key={cat}
                style={[styles.categoryChip, selectedCategory === cat && styles.categoryChipActive]}
                onPress={() => setSelectedCategory(cat)}
              >
                <Ionicons name={CATEGORY_ICONS[cat] as any} size={16} color={selectedCategory === cat ? '#FFF' : CATEGORY_COLORS[cat]} />
                <Text style={[styles.categoryText, selectedCategory === cat && styles.categoryTextActive]}>
                  {cat.charAt(0).toUpperCase() + cat.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </Animated.View>

        {/* Personalized Suggestions */}
        {personalized.length > 0 && !selectedCategory && (
          <Animated.View entering={FadeInDown.delay(100)} style={styles.section}>
            <Text style={styles.sectionTitle}>For You</Text>
            {personalized.map((item, index) => (
              <TouchableOpacity
                key={index}
                style={styles.personalizedCard}
                onPress={() => {
                  Haptics.selectionAsync();
                  router.push({ pathname: '/article', params: { articleId: item.article.id } });
                }}
              >
                <Text style={styles.personalizedReason}>{item.reason}</Text>
                <Text style={styles.personalizedTitle}>{item.article.title}</Text>
              </TouchableOpacity>
            ))}
          </Animated.View>
        )}

        {/* Articles List */}
        <Animated.View entering={FadeInDown.delay(150)} style={styles.section}>
          <Text style={styles.sectionTitle}>{selectedCategory ? `${selectedCategory.charAt(0).toUpperCase() + selectedCategory.slice(1)}` : 'All Articles'}</Text>
          {articles.map((article, index) => renderArticleCard(article, index))}
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0A' },
  scrollContent: { padding: 20, paddingBottom: 40 },
  header: { marginBottom: 20 },
  title: { fontSize: 28, fontWeight: '700', color: '#FFF' },
  subtitle: { fontSize: 14, color: '#888', marginTop: 4 },
  categoryScroll: { marginBottom: 24 },
  categoryChip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#1A1A1A', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, marginRight: 10 },
  categoryChipActive: { backgroundColor: '#6C63FF' },
  categoryText: { color: '#888', fontSize: 14, fontWeight: '500' },
  categoryTextActive: { color: '#FFF' },
  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 18, fontWeight: '600', color: '#FFF', marginBottom: 12 },
  personalizedCard: { backgroundColor: '#1A1A2E', borderRadius: 12, padding: 14, marginBottom: 10, borderLeftWidth: 3, borderLeftColor: '#6C63FF' },
  personalizedReason: { fontSize: 12, color: '#6C63FF', marginBottom: 4 },
  personalizedTitle: { fontSize: 16, fontWeight: '600', color: '#FFF' },
  articleCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1A1A1A', borderRadius: 16, padding: 14, marginBottom: 12, gap: 12 },
  articleIcon: { width: 50, height: 50, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  articleContent: { flex: 1 },
  articleHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  articleType: { fontSize: 10, color: '#6C63FF', fontWeight: '600' },
  articleTime: { fontSize: 10, color: '#666' },
  articleTitle: { fontSize: 15, fontWeight: '600', color: '#FFF', marginBottom: 4 },
  articleSummary: { fontSize: 13, color: '#888', lineHeight: 18 },
  carbsBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8 },
  carbsText: { fontSize: 12, color: '#FF9800' },
});
