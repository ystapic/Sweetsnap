import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Dimensions,
  Modal,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeInDown, FadeInRight } from 'react-native-reanimated';
import axios from 'axios';

const { width } = Dimensions.get('window');
const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface Article {
  id: string;
  type: string;
  title: string;
  summary: string;
  content: string;
  category: string;
  read_time: number;
  tags: string[];
}

interface Tutorial {
  id: string;
  title: string;
  summary: string;
  steps: string[];
  duration: string;
  icon: string;
  category: string;
}

const CATEGORY_CONFIG: Record<string, { color: string; icon: string }> = {
  basics: { color: '#4CAF50', icon: 'school' },
  tips: { color: '#FF9800', icon: 'bulb' },
  science: { color: '#2196F3', icon: 'flask' },
  recipes: { color: '#E91E63', icon: 'restaurant' },
  advanced: { color: '#9C27B0', icon: 'trending-up' },
  stories: { color: '#6C63FF', icon: 'book' },
  family: { color: '#FF5722', icon: 'people' },
  future: { color: '#00BCD4', icon: 'rocket' },
  glp1: { color: '#9C88FF', icon: 'medical' },
  lifestyle: { color: '#F44336', icon: 'heart' },
  cgm: { color: '#4CAF50', icon: 'pulse' },
};

export default function ExploreTab() {
  const router = useRouter();
  const [articles, setArticles] = useState<Article[]>([]);
  const [tutorials, setTutorials] = useState<Tutorial[]>([]);
  const [featured, setFeatured] = useState<Article | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [selectedTutorial, setSelectedTutorial] = useState<Tutorial | null>(null);
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);

  const loadContent = async () => {
    try {
      const [articlesRes, tutorialsRes, personalizedRes] = await Promise.all([
        axios.get(`${API_URL}/api/explore/articles`),
        axios.get(`${API_URL}/api/explore/tutorials`),
        axios.get(`${API_URL}/api/explore/personalized`)
      ]);
      setArticles(articlesRes.data.articles || []);
      setTutorials(tutorialsRes.data.tutorials || []);
      setFeatured(personalizedRes.data.featured || articlesRes.data.articles?.[0]);
    } catch (error) {
      console.log('Error loading explore content:', error);
    }
  };

  useFocusEffect(useCallback(() => { loadContent(); }, []));

  const onRefresh = async () => {
    setRefreshing(true);
    await loadContent();
    setRefreshing(false);
  };

  const filteredArticles = selectedCategory === 'all' 
    ? articles 
    : articles.filter(a => a.category === selectedCategory || a.tags?.includes(selectedCategory));

  const categories = ['all', 'basics', 'tips', 'glp1', 'recipes', 'stories'];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6C63FF" />}
      >
        {/* Header */}
        <Animated.View entering={FadeIn} style={styles.header}>
          <Text style={styles.heroTitle}>EXPLORE</Text>
          <Text style={styles.subtitle}>Learn, grow, and feel less alone</Text>
        </Animated.View>

        {/* Featured Card */}
        {featured && (
          <Animated.View entering={FadeInDown.delay(100)}>
            <TouchableOpacity 
              style={styles.featuredCard} 
              onPress={() => { Haptics.selectionAsync(); setSelectedArticle(featured); }}
            >
              <View style={styles.featuredGradient}>
                <View style={styles.featuredBadge}>
                  <Ionicons name="star" size={14} color="#FFC107" />
                  <Text style={styles.featuredBadgeText}>FOR YOU</Text>
                </View>
                <Text style={styles.featuredTitle}>{featured.title}</Text>
                <Text style={styles.featuredSummary}>{featured.summary}</Text>
                <View style={styles.featuredMeta}>
                  <Ionicons name={CATEGORY_CONFIG[featured.category]?.icon as any || 'document'} size={14} color="#888" />
                  <Text style={styles.featuredMetaText}>{featured.read_time} min read</Text>
                </View>
              </View>
            </TouchableOpacity>
          </Animated.View>
        )}

        {/* Tutorials Section */}
        <Animated.View entering={FadeInDown.delay(200)} style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>TUTORIALS</Text>
            <Text style={styles.sectionSubtitle}>Quick how-to guides</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizontalScroll}>
            {tutorials.map((tutorial, index) => (
              <Animated.View key={tutorial.id} entering={FadeInRight.delay(index * 50)}>
                <TouchableOpacity 
                  style={styles.tutorialCard}
                  onPress={() => { Haptics.selectionAsync(); setSelectedTutorial(tutorial); }}
                >
                  <View style={[styles.tutorialIcon, { backgroundColor: `${CATEGORY_CONFIG[tutorial.category]?.color || '#6C63FF'}20` }]}>
                    <Ionicons name={tutorial.icon as any || 'book'} size={24} color={CATEGORY_CONFIG[tutorial.category]?.color || '#6C63FF'} />
                  </View>
                  <Text style={styles.tutorialTitle} numberOfLines={2}>{tutorial.title}</Text>
                  <Text style={styles.tutorialDuration}>{tutorial.duration}</Text>
                </TouchableOpacity>
              </Animated.View>
            ))}
          </ScrollView>
        </Animated.View>

        {/* GLP-1 Section */}
        <Animated.View entering={FadeInDown.delay(250)} style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleRow}>
              <View style={styles.glp1Badge}>
                <Ionicons name="medical" size={14} color="#9C88FF" />
                <Text style={styles.glp1BadgeText}>GLP-1</Text>
              </View>
              <Text style={styles.sectionTitle}>FOR OZEMPIC, WEGOVY & MORE</Text>
            </View>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizontalScroll}>
            {articles.filter(a => a.category === 'glp1').map((article, index) => (
              <Animated.View key={article.id} entering={FadeInRight.delay(index * 50)}>
                <TouchableOpacity 
                  style={styles.glp1Card}
                  onPress={() => { Haptics.selectionAsync(); setSelectedArticle(article); }}
                >
                  <Text style={styles.glp1CardTitle} numberOfLines={2}>{article.title}</Text>
                  <Text style={styles.glp1CardSummary} numberOfLines={2}>{article.summary}</Text>
                  <Text style={styles.glp1CardMeta}>{article.read_time} min</Text>
                </TouchableOpacity>
              </Animated.View>
            ))}
          </ScrollView>
        </Animated.View>

        {/* Category Chips */}
        <Animated.View entering={FadeInDown.delay(300)} style={styles.section}>
          <Text style={styles.sectionTitle}>ALL ARTICLES</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
            {categories.map(cat => (
              <TouchableOpacity
                key={cat}
                style={[styles.categoryChip, selectedCategory === cat && styles.categoryChipActive]}
                onPress={() => { Haptics.selectionAsync(); setSelectedCategory(cat); }}
              >
                <Text style={[styles.categoryChipText, selectedCategory === cat && styles.categoryChipTextActive]}>
                  {cat === 'all' ? 'All' : cat.charAt(0).toUpperCase() + cat.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </Animated.View>

        {/* Articles List */}
        <View style={styles.articlesGrid}>
          {filteredArticles.map((article, index) => (
            <Animated.View key={article.id} entering={FadeInDown.delay(350 + index * 30)}>
              <TouchableOpacity 
                style={styles.articleCard}
                onPress={() => { Haptics.selectionAsync(); setSelectedArticle(article); }}
              >
                <View style={styles.articleContent}>
                  <View style={styles.articleTypeRow}>
                    <View style={[styles.articleTypeBadge, { backgroundColor: `${CATEGORY_CONFIG[article.category]?.color || '#888'}20` }]}>
                      <Text style={[styles.articleTypeText, { color: CATEGORY_CONFIG[article.category]?.color || '#888' }]}>
                        {article.type.toUpperCase()}
                      </Text>
                    </View>
                    <Text style={styles.articleReadTime}>{article.read_time} min</Text>
                  </View>
                  <Text style={styles.articleTitle}>{article.title}</Text>
                  <Text style={styles.articleSummary} numberOfLines={2}>{article.summary}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#444" />
              </TouchableOpacity>
            </Animated.View>
          ))}
        </View>

        {/* Disclaimer */}
        <View style={styles.disclaimer}>
          <Ionicons name="information-circle" size={14} color="#666" />
          <Text style={styles.disclaimerText}>
            Content is educational only. Always consult your healthcare provider.
          </Text>
        </View>
      </ScrollView>

      {/* Tutorial Modal */}
      <Modal visible={!!selectedTutorial} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{selectedTutorial?.title}</Text>
              <TouchableOpacity onPress={() => setSelectedTutorial(null)}>
                <Ionicons name="close" size={24} color="#FFF" />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSummary}>{selectedTutorial?.summary}</Text>
            <View style={styles.stepsContainer}>
              {selectedTutorial?.steps.map((step, index) => (
                <View key={index} style={styles.stepRow}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>{index + 1}</Text>
                  </View>
                  <Text style={styles.stepText}>{step}</Text>
                </View>
              ))}
            </View>
            <TouchableOpacity style={styles.modalButton} onPress={() => setSelectedTutorial(null)}>
              <Text style={styles.modalButtonText}>Got it!</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Article Modal */}
      <Modal visible={!!selectedArticle} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleContainer}>
                <View style={[styles.articleTypeBadge, { backgroundColor: `${CATEGORY_CONFIG[selectedArticle?.category || 'basics']?.color || '#888'}20` }]}>
                  <Text style={[styles.articleTypeText, { color: CATEGORY_CONFIG[selectedArticle?.category || 'basics']?.color || '#888' }]}>
                    {selectedArticle?.type?.toUpperCase()}
                  </Text>
                </View>
                <Text style={styles.modalReadTime}>{selectedArticle?.read_time} min read</Text>
              </View>
              <TouchableOpacity onPress={() => setSelectedArticle(null)}>
                <Ionicons name="close" size={24} color="#FFF" />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.articleScrollContent}>
              <Text style={styles.modalArticleTitle}>{selectedArticle?.title}</Text>
              <Text style={styles.modalArticleContent}>{selectedArticle?.content}</Text>
              {selectedArticle?.category === 'glp1' && (
                <View style={styles.articleDisclaimer}>
                  <Ionicons name="shield-checkmark" size={16} color="#9C88FF" />
                  <Text style={styles.articleDisclaimerText}>
                    This is educational content only. Always consult your healthcare provider for medical advice.
                  </Text>
                </View>
              )}
            </ScrollView>
            <TouchableOpacity style={styles.modalButton} onPress={() => setSelectedArticle(null)}>
              <Text style={styles.modalButtonText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0F' },
  scrollContent: { padding: 20, paddingBottom: 40 },

  // Header
  header: { marginBottom: 24 },
  heroTitle: { fontSize: 36, fontWeight: '800', color: '#FFF', fontStyle: 'italic', letterSpacing: -1 },
  subtitle: { fontSize: 14, color: '#888', marginTop: 4 },

  // Featured Card
  featuredCard: { marginBottom: 24, borderRadius: 24, overflow: 'hidden' },
  featuredGradient: { backgroundColor: '#1A1A2E', padding: 24, borderWidth: 1, borderColor: '#2A2A4E', borderRadius: 24 },
  featuredBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255, 193, 7, 0.15)', alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, marginBottom: 12 },
  featuredBadgeText: { fontSize: 10, fontWeight: '700', color: '#FFC107', letterSpacing: 1 },
  featuredTitle: { fontSize: 22, fontWeight: '700', color: '#FFF', marginBottom: 8 },
  featuredSummary: { fontSize: 14, color: '#AAA', lineHeight: 20, marginBottom: 12 },
  featuredMeta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  featuredMetaText: { fontSize: 12, color: '#888' },

  // Section
  section: { marginBottom: 24 },
  sectionHeader: { marginBottom: 16 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { fontSize: 12, fontWeight: '700', color: '#888', letterSpacing: 2 },
  sectionSubtitle: { fontSize: 12, color: '#666', marginTop: 2 },
  horizontalScroll: { marginHorizontal: -20, paddingHorizontal: 20 },

  // Tutorial Card
  tutorialCard: { width: 140, backgroundColor: '#12121A', borderRadius: 16, padding: 16, marginRight: 12, borderWidth: 1, borderColor: '#1A1A2E' },
  tutorialIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  tutorialTitle: { fontSize: 14, fontWeight: '600', color: '#FFF', marginBottom: 8, lineHeight: 18 },
  tutorialDuration: { fontSize: 11, color: '#888' },

  // GLP-1 Section
  glp1Badge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(156, 136, 255, 0.2)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  glp1BadgeText: { fontSize: 10, fontWeight: '700', color: '#9C88FF' },
  glp1Card: { width: 200, backgroundColor: '#1A1A2E', borderRadius: 16, padding: 16, marginRight: 12, borderWidth: 1, borderColor: '#2A2A4E' },
  glp1CardTitle: { fontSize: 15, fontWeight: '600', color: '#FFF', marginBottom: 8, lineHeight: 20 },
  glp1CardSummary: { fontSize: 12, color: '#888', lineHeight: 16, marginBottom: 8 },
  glp1CardMeta: { fontSize: 11, color: '#9C88FF' },

  // Category Chips
  categoryScroll: { marginBottom: 16, marginHorizontal: -20, paddingHorizontal: 20 },
  categoryChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#1A1A1A', marginRight: 8 },
  categoryChipActive: { backgroundColor: '#6C63FF' },
  categoryChipText: { fontSize: 13, color: '#888', fontWeight: '500' },
  categoryChipTextActive: { color: '#FFF' },

  // Articles Grid
  articlesGrid: { gap: 12 },
  articleCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#12121A', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#1A1A2E' },
  articleContent: { flex: 1 },
  articleTypeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  articleTypeBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  articleTypeText: { fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  articleReadTime: { fontSize: 11, color: '#666' },
  articleTitle: { fontSize: 16, fontWeight: '600', color: '#FFF', marginBottom: 4 },
  articleSummary: { fontSize: 13, color: '#888', lineHeight: 18 },

  // Disclaimer
  disclaimer: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 24 },
  disclaimerText: { flex: 1, fontSize: 11, color: '#666' },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#12121A', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  modalTitleContainer: { flex: 1, marginRight: 16 },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#FFF', marginBottom: 8 },
  modalReadTime: { fontSize: 12, color: '#888', marginTop: 8 },
  modalSummary: { fontSize: 14, color: '#AAA', lineHeight: 20, marginBottom: 24 },
  articleScrollContent: { maxHeight: 400 },
  modalArticleTitle: { fontSize: 24, fontWeight: '700', color: '#FFF', marginBottom: 16 },
  modalArticleContent: { fontSize: 15, color: '#CCC', lineHeight: 24, marginBottom: 16 },
  articleDisclaimer: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: 'rgba(156, 136, 255, 0.1)', borderRadius: 12, padding: 12, marginTop: 16 },
  articleDisclaimerText: { flex: 1, fontSize: 12, color: '#9C88FF', lineHeight: 16 },
  stepsContainer: { gap: 16, marginBottom: 24 },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  stepNumber: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#6C63FF', alignItems: 'center', justifyContent: 'center' },
  stepNumberText: { fontSize: 14, fontWeight: '700', color: '#FFF' },
  stepText: { flex: 1, fontSize: 15, color: '#FFF', lineHeight: 22 },
  modalButton: { backgroundColor: '#6C63FF', borderRadius: 16, paddingVertical: 16, alignItems: 'center', marginTop: 8 },
  modalButtonText: { fontSize: 16, fontWeight: '700', color: '#FFF' },
});
