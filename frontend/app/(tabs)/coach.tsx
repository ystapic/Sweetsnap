import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeInDown, FadeInUp } from 'react-native-reanimated';
import axios from 'axios';
import { useAppState } from '../../src/context/AppStateContext';
import { COLORS, RADIUS, SPACING } from '../../src/components/ui';

const { width } = Dimensions.get('window');
const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

// ========================================
// MESSAGE BUBBLE COMPONENT
// ========================================
const MessageBubble = ({ message, isUser }: { message: any; isUser: boolean }) => (
  <Animated.View 
    entering={FadeInUp.duration(300)}
    style={[styles.messageBubble, isUser ? styles.userBubble : styles.coachBubble]}
  >
    {!isUser && (
      <View style={styles.coachAvatar}>
        <Ionicons name="sparkles" size={16} color={COLORS.primary} />
      </View>
    )}
    <View style={[styles.messageContent, isUser ? styles.userContent : styles.coachContent]}>
      <Text style={[styles.messageText, isUser && styles.userText]}>{message.content}</Text>
    </View>
  </Animated.View>
);

// ========================================
// QUICK ACTION CARD
// ========================================
const QuickActionCard = ({ 
  icon, 
  title, 
  description, 
  color,
  onPress 
}: { 
  icon: string; 
  title: string; 
  description: string;
  color: string;
  onPress: () => void;
}) => (
  <TouchableOpacity style={styles.quickCard} onPress={onPress} activeOpacity={0.8}>
    <View style={[styles.quickIcon, { backgroundColor: `${color}15` }]}>
      <Ionicons name={icon as any} size={24} color={color} />
    </View>
    <Text style={styles.quickTitle}>{title}</Text>
    <Text style={styles.quickDescription}>{description}</Text>
  </TouchableOpacity>
);

// ========================================
// TIP CARD COMPONENT
// ========================================
const TipCard = ({ icon, title, color }: { icon: string; title: string; color: string }) => (
  <TouchableOpacity style={styles.tipCard} activeOpacity={0.8}>
    <View style={[styles.tipIcon, { backgroundColor: `${color}15` }]}>
      <Ionicons name={icon as any} size={18} color={color} />
    </View>
    <Text style={styles.tipTitle}>{title}</Text>
    <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
  </TouchableOpacity>
);

// ========================================
// MAIN COACH TAB
// ========================================
export default function CoachTab() {
  const { state } = useAppState();
  const [messages, setMessages] = useState<any[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);

  const sendMessage = async (text: string) => {
    if (!text.trim()) return;
    
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowChat(true);
    
    const userMessage = { role: 'user', content: text };
    setMessages(prev => [...prev, userMessage]);
    setInputText('');
    setIsLoading(true);
    
    try {
      const response = await axios.post(`${API_URL}/api/chat`, {
        message: text,
        session_id: 'coach-session',
      });
      
      const assistantMessage = { role: 'assistant', content: response.data.response };
      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      const errorMessage = { role: 'assistant', content: "Sorry, I couldn't process that. Try again?" };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickQuestion = (question: string) => {
    sendMessage(question);
  };

  const startNewChat = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setMessages([]);
    setShowChat(false);
  };

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollViewRef.current && messages.length > 0) {
      setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [messages]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView 
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.headerTitle}>Coach</Text>
            <Text style={styles.headerSubtitle}>Your AI companion</Text>
          </View>
          {showChat && (
            <TouchableOpacity style={styles.newChatButton} onPress={startNewChat}>
              <Ionicons name="add" size={22} color={COLORS.primary} />
            </TouchableOpacity>
          )}
        </View>

        {!showChat ? (
          /* Home State - Quick Actions & Tips */
          <ScrollView 
            contentContainerStyle={styles.homeContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Hero */}
            <Animated.View entering={FadeIn.duration(500)} style={styles.heroSection}>
              <View style={styles.heroIcon}>
                <Ionicons name="sparkles" size={40} color={COLORS.primary} />
              </View>
              <Text style={styles.heroTitle}>How can I help?</Text>
              <Text style={styles.heroSubtitle}>
                Ask me anything about your meals, glucose, or diabetes management
              </Text>
            </Animated.View>

            {/* Quick Questions */}
            <Animated.View entering={FadeInDown.delay(100).duration(500)}>
              <Text style={styles.sectionLabel}>QUICK QUESTIONS</Text>
              <View style={styles.quickGrid}>
                <QuickActionCard
                  icon="help-circle"
                  title="Why this dose?"
                  description="Explain my last suggestion"
                  color={COLORS.primary}
                  onPress={() => handleQuickQuestion("Can you explain why you suggested my last insulin dose?")}
                />
                <QuickActionCard
                  icon="trending-up"
                  title="Why the spike?"
                  description="Understand glucose changes"
                  color={COLORS.warning}
                  onPress={() => handleQuickQuestion("Why did my glucose spike after my last meal?")}
                />
                <QuickActionCard
                  icon="moon"
                  title="Evening advice"
                  description="Better night control"
                  color={COLORS.evening}
                  onPress={() => handleQuickQuestion("What should I consider for evening meals?")}
                />
                <QuickActionCard
                  icon="restaurant"
                  title="Meal ideas"
                  description="Low-carb suggestions"
                  color={COLORS.success}
                  onPress={() => handleQuickQuestion("Can you suggest some good low-carb meal ideas?")}
                />
              </View>
            </Animated.View>

            {/* Tips & Articles */}
            <Animated.View entering={FadeInDown.delay(200).duration(500)} style={styles.tipsSection}>
              <Text style={styles.sectionLabel}>TIPS & INSIGHTS</Text>
              <TipCard icon="bulb" title="Understanding carb counting" color={COLORS.warning} />
              <TipCard icon="fitness" title="Exercise and glucose" color={COLORS.success} />
              <TipCard icon="moon" title="Better evening control" color={COLORS.evening} />
              <TipCard icon="heart" title="Long-term health habits" color={COLORS.accent} />
            </Animated.View>

            {/* Disclaimer */}
            <View style={styles.disclaimer}>
              <Ionicons name="shield-checkmark-outline" size={14} color={COLORS.textMuted} />
              <Text style={styles.disclaimerText}>
                Educational guidance only. Always consult your healthcare provider.
              </Text>
            </View>
          </ScrollView>
        ) : (
          /* Chat State */
          <>
            <ScrollView 
              ref={scrollViewRef}
              contentContainerStyle={styles.chatContent}
              showsVerticalScrollIndicator={false}
            >
              {messages.map((msg, idx) => (
                <MessageBubble key={idx} message={msg} isUser={msg.role === 'user'} />
              ))}
              {isLoading && (
                <View style={styles.loadingBubble}>
                  <View style={styles.coachAvatar}>
                    <Ionicons name="sparkles" size={16} color={COLORS.primary} />
                  </View>
                  <View style={styles.typingIndicator}>
                    <ActivityIndicator size="small" color={COLORS.primary} />
                    <Text style={styles.typingText}>Thinking...</Text>
                  </View>
                </View>
              )}
            </ScrollView>
          </>
        )}

        {/* Input Bar */}
        <View style={styles.inputContainer}>
          <View style={styles.inputWrapper}>
            <TextInput
              style={styles.input}
              placeholder="Ask your coach..."
              placeholderTextColor={COLORS.textMuted}
              value={inputText}
              onChangeText={setInputText}
              multiline
              maxLength={500}
            />
            <TouchableOpacity 
              style={[styles.sendButton, !inputText.trim() && styles.sendButtonDisabled]}
              onPress={() => sendMessage(inputText)}
              disabled={!inputText.trim() || isLoading}
            >
              <Ionicons 
                name="send" 
                size={20} 
                color={inputText.trim() ? '#FFF' : COLORS.textMuted} 
              />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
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
  keyboardView: {
    flex: 1,
  },

  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  headerLeft: {},
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  headerSubtitle: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  newChatButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Home Content
  homeContent: {
    padding: 20,
    paddingBottom: 120,
  },
  heroSection: {
    alignItems: 'center',
    marginBottom: 32,
  },
  heroIcon: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  heroTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  heroSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },

  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
    letterSpacing: 1.5,
    marginBottom: 12,
  },

  // Quick Grid
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 32,
  },
  quickCard: {
    width: (width - 52) / 2,
    backgroundColor: COLORS.cardBg,
    borderRadius: RADIUS.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  quickIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  quickTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  quickDescription: {
    fontSize: 12,
    color: COLORS.textMuted,
  },

  // Tips
  tipsSection: {
    marginBottom: 24,
  },
  tipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBg,
    borderRadius: RADIUS.lg,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  tipIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  tipTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.textPrimary,
  },

  disclaimer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 8,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 11,
    color: COLORS.textMuted,
  },

  // Chat Content
  chatContent: {
    padding: 20,
    paddingBottom: 20,
  },
  messageBubble: {
    flexDirection: 'row',
    marginBottom: 16,
    alignItems: 'flex-end',
  },
  userBubble: {
    justifyContent: 'flex-end',
  },
  coachBubble: {
    justifyContent: 'flex-start',
  },
  coachAvatar: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  messageContent: {
    maxWidth: '75%',
    borderRadius: RADIUS.lg,
    padding: 14,
  },
  coachContent: {
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  userContent: {
    backgroundColor: COLORS.primary,
  },
  messageText: {
    fontSize: 14,
    color: COLORS.textPrimary,
    lineHeight: 20,
  },
  userText: {
    color: '#FFF',
  },
  loadingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  typingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.cardBg,
    borderRadius: RADIUS.lg,
    padding: 12,
  },
  typingText: {
    fontSize: 13,
    color: COLORS.textMuted,
  },

  // Input
  inputContainer: {
    padding: 16,
    paddingBottom: Platform.OS === 'ios' ? 24 : 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.lg,
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 12,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: COLORS.textPrimary,
    maxHeight: 100,
    paddingVertical: 6,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: COLORS.surfaceHighlight,
  },
});
