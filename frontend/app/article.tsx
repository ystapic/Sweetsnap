import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import axios from 'axios';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

const CATEGORY_COLORS: Record<string, string> = {
  basics: '#4CAF50', tips: '#FF9800', science: '#2196F3', recipes: '#E91E63',
  advanced: '#9C27B0', lifestyle: '#F44336', cgm: '#00BCD4',
};

export default function ArticleScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ articleId: string }>();
  const [article, setArticle] = useState<any>(null);
  const [isSaved, setIsSaved] = useState(false);

  useEffect(() => {
    loadArticle();
  }, [params.articleId]);

  const loadArticle = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/explore/articles/${params.articleId}`);
      setArticle(response.data);
    } catch (error) {
      console.log('Error loading article:', error);
    }
  };

  if (!article) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <Animated.View entering={FadeIn} style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => { Haptics.selectionAsync(); router.back(); }}>
            <Ionicons name="arrow-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.saveButton}
            onPress={() => {
              Haptics.selectionAsync();
              setIsSaved(!isSaved);
            }}
          >
            <Ionicons name={isSaved ? 'bookmark' : 'bookmark-outline'} size={24} color={isSaved ? '#6C63FF' : '#FFF'} />
          </TouchableOpacity>
        </Animated.View>

        {/* Article Type Badge */}
        <Animated.View entering={FadeInDown.delay(100)} style={styles.badgeContainer}>
          <View style={[styles.badge, { backgroundColor: `${CATEGORY_COLORS[article.category] || '#6C63FF'}20` }]}>
            <Text style={[styles.badgeText, { color: CATEGORY_COLORS[article.category] || '#6C63FF' }]}>
              {article.type?.toUpperCase()}
            </Text>
          </View>
          <Text style={styles.readTime}>{article.read_time} min read</Text>
        </Animated.View>

        {/* Title */}
        <Animated.Text entering={FadeInDown.delay(150)} style={styles.title}>
          {article.title}
        </Animated.Text>

        {/* Summary */}
        <Animated.Text entering={FadeInDown.delay(200)} style={styles.summary}>
          {article.summary}
        </Animated.Text>

        {/* Content */}
        <Animated.View entering={FadeInDown.delay(250)} style={styles.contentContainer}>
          <Text style={styles.content}>{article.content}</Text>
        </Animated.View>

        {/* Carbs Info (for recipes) */}
        {article.carbs !== undefined && (
          <Animated.View entering={FadeInDown.delay(300)} style={styles.carbsCard}>
            <Ionicons name="nutrition" size={24} color="#FF9800" />
            <View>
              <Text style={styles.carbsLabel}>Total Carbs</Text>
              <Text style={styles.carbsValue}>{article.carbs}g per serving</Text>
            </View>
          </Animated.View>
        )}

        {/* Tags */}
        {article.tags && article.tags.length > 0 && (
          <Animated.View entering={FadeInDown.delay(350)} style={styles.tagsContainer}>
            {article.tags.map((tag: string, index: number) => (
              <View key={index} style={styles.tag}>
                <Text style={styles.tagText}>#{tag}</Text>
              </View>
            ))}
          </Animated.View>
        )}

        {/* Try Recipe Button (for recipes) */}
        {article.type === 'recipe' && (
          <Animated.View entering={FadeInDown.delay(400)}>
            <TouchableOpacity
              style={styles.tryButton}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                router.push('/camera');
              }}
            >
              <Ionicons name="camera" size={24} color="#FFF" />
              <Text style={styles.tryButtonText}>Made this? Snap it!</Text>
            </TouchableOpacity>
          </Animated.View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0A' },
  scrollContent: { padding: 20, paddingBottom: 40 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { color: '#888', fontSize: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  backButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#1A1A1A', justifyContent: 'center', alignItems: 'center' },
  saveButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#1A1A1A', justifyContent: 'center', alignItems: 'center' },
  badgeContainer: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  badge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  badgeText: { fontSize: 12, fontWeight: '700' },
  readTime: { color: '#888', fontSize: 14 },
  title: { fontSize: 28, fontWeight: '700', color: '#FFF', marginBottom: 12, lineHeight: 36 },
  summary: { fontSize: 16, color: '#888', marginBottom: 24, lineHeight: 24 },
  contentContainer: { backgroundColor: '#1A1A1A', borderRadius: 16, padding: 20, marginBottom: 20 },
  content: { fontSize: 16, color: '#FFF', lineHeight: 26 },
  carbsCard: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: 'rgba(255, 152, 0, 0.1)', borderRadius: 16, padding: 16, marginBottom: 20 },
  carbsLabel: { color: '#888', fontSize: 12 },
  carbsValue: { color: '#FF9800', fontSize: 18, fontWeight: '700' },
  tagsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 24 },
  tag: { backgroundColor: '#1A1A1A', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  tagText: { color: '#888', fontSize: 13 },
  tryButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: '#6C63FF', borderRadius: 28, padding: 18 },
  tryButtonText: { color: '#FFF', fontSize: 18, fontWeight: '600' },
});
