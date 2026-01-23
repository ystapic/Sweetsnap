import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeInDown, FadeInRight } from 'react-native-reanimated';
import axios from 'axios';
import { useAppState, getStateColor, getStateLabel } from '../../src/context/AppStateContext';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

export default function ChatTab() {
  const { state } = useAppState();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [followUpSuggestions, setFollowUpSuggestions] = useState<string[]>([]);
  const flatListRef = useRef<FlatList>(null);

  const stateColor = getStateColor(state.dailyState);
  const stateLabel = getStateLabel(state.dailyState);

  // Context-aware quick prompts based on state
  const getQuickPrompts = () => {
    const prompts = [];
    
    if (state.lastSuggestion) {
      prompts.push("Why was my last insulin suggestion that range?");
    }
    
    if (state.isEvening) {
      prompts.push("What should I consider for dinner tonight?");
    } else {
      prompts.push("What should I eat for my next meal?");
    }
    
    if (state.cgm) {
      prompts.push(`My glucose is ${state.cgm.value} - what does that mean?`);
    }
    
    if (state.dailyState === 'watch') {
      prompts.push("How can I improve my consistency?");
    }
    
    if (state.userProgress.streak > 3) {
      prompts.push("What patterns do you see in my recent meals?");
    }
    
    // Default prompts
    if (prompts.length < 4) {
      prompts.push("Explain how my ICR affects dosing");
      prompts.push("Tips for stable overnight glucose");
    }
    
    return prompts.slice(0, 4);
  };

  useEffect(() => {
    // Add context-aware welcome message
    if (messages.length === 0) {
      let welcomeMsg = "Hi! I'm your diabetes coach. ";
      
      if (state.isEvening) {
        welcomeMsg += "I see it's evening - I can help you think through dinner choices and overnight glucose. ";
      }
      
      if (state.lastSuggestion) {
        welcomeMsg += "I noticed you recently analyzed a meal. Want me to explain why I suggested that insulin range?";
      } else {
        welcomeMsg += "What would you like to know about managing your blood sugar?";
      }
      
      setMessages([{
        id: 'welcome',
        role: 'assistant',
        content: welcomeMsg,
        timestamp: new Date(),
      }]);
    }
  }, []);

  const sendMessage = async (text: string) => {
    if (!text.trim() || isLoading) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: text,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);
    setFollowUpSuggestions([]);

    try {
      const response = await axios.post(`${API_URL}/api/chat`, {
        message: text,
        session_id: sessionId,
      });

      if (response.data.session_id) {
        setSessionId(response.data.session_id);
      }

      const assistantMessage: Message = {
        id: Date.now().toString() + '-assistant',
        role: 'assistant',
        content: response.data.response,
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
      
      // Set follow-up suggestions from API
      if (response.data.follow_up_suggestions) {
        setFollowUpSuggestions(response.data.follow_up_suggestions);
      }
    } catch (error) {
      console.error('Chat error:', error);
      setMessages((prev) => [...prev, {
        id: Date.now().toString() + '-error',
        role: 'assistant',
        content: "I'm having trouble connecting right now. Please try again in a moment.",
        timestamp: new Date(),
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickPrompt = (prompt: string) => {
    Haptics.selectionAsync();
    sendMessage(prompt);
  };

  const startNewChat = () => {
    Haptics.selectionAsync();
    setSessionId(null);
    setFollowUpSuggestions([]);
    setMessages([{
      id: 'welcome-new',
      role: 'assistant',
      content: "Starting a fresh conversation. What's on your mind?",
      timestamp: new Date(),
    }]);
  };

  const renderMessage = ({ item }: { item: Message }) => (
    <Animated.View
      entering={FadeInDown.duration(300)}
      style={[styles.messageContainer, item.role === 'user' ? styles.userMessage : styles.assistantMessage]}
    >
      {item.role === 'assistant' && (
        <View style={styles.avatarContainer}>
          <Ionicons name="fitness" size={18} color="#6C63FF" />
        </View>
      )}
      <View style={[styles.messageBubble, item.role === 'user' ? styles.userBubble : styles.assistantBubble]}>
        <Text style={[styles.messageText, item.role === 'user' && styles.userText]}>{item.content}</Text>
      </View>
    </Animated.View>
  );

  const quickPrompts = getQuickPrompts();

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
        keyboardVerticalOffset={90}
      >
        {/* Header */}
        <Animated.View entering={FadeIn} style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.headerIcon}>
              <Ionicons name="chatbubbles" size={22} color="#FF9800" />
            </View>
            <View>
              <Text style={styles.headerTitle}>Coach</Text>
              <View style={styles.contextBadges}>
                <View style={[styles.stateBadge, { backgroundColor: `${stateColor}20` }]}>
                  <View style={[styles.stateDot, { backgroundColor: stateColor }]} />
                  <Text style={[styles.stateText, { color: stateColor }]}>{stateLabel}</Text>
                </View>
                {state.isEvening && (
                  <View style={styles.eveningBadge}>
                    <Ionicons name="moon" size={10} color="#9C88FF" />
                    <Text style={styles.eveningText}>Evening</Text>
                  </View>
                )}
              </View>
            </View>
          </View>
          <TouchableOpacity style={styles.newChatButton} onPress={startNewChat}>
            <Ionicons name="add" size={20} color="#6C63FF" />
          </TouchableOpacity>
        </Animated.View>

        {/* Messages */}
        <FlatList
          ref={flatListRef}
          data={messages}
          renderItem={renderMessage}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.messagesList}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd()}
          ListFooterComponent={() => (
            <>
              {isLoading && (
                <Animated.View entering={FadeIn} style={styles.loadingContainer}>
                  <View style={styles.avatarContainer}>
                    <Ionicons name="fitness" size={18} color="#6C63FF" />
                  </View>
                  <View style={styles.typingIndicator}>
                    <ActivityIndicator size="small" color="#6C63FF" />
                    <Text style={styles.typingText}>Coach is thinking...</Text>
                  </View>
                </Animated.View>
              )}
              
              {/* Follow-up suggestions */}
              {followUpSuggestions.length > 0 && !isLoading && (
                <Animated.View entering={FadeInDown} style={styles.followUpsContainer}>
                  <Text style={styles.followUpsLabel}>You might also ask:</Text>
                  {followUpSuggestions.map((suggestion, index) => (
                    <TouchableOpacity
                      key={index}
                      style={styles.followUpChip}
                      onPress={() => handleQuickPrompt(suggestion)}
                    >
                      <Text style={styles.followUpText}>{suggestion}</Text>
                      <Ionicons name="arrow-forward" size={14} color="#6C63FF" />
                    </TouchableOpacity>
                  ))}
                </Animated.View>
              )}
            </>
          )}
        />

        {/* Quick Prompts (only show initially) */}
        {messages.length <= 1 && (
          <Animated.View entering={FadeIn} style={styles.quickPrompts}>
            <Text style={styles.quickPromptsLabel}>Quick questions</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.quickPromptsScroll}>
              {quickPrompts.map((prompt, index) => (
                <Animated.View key={index} entering={FadeInRight.delay(index * 50)}>
                  <TouchableOpacity
                    style={styles.quickPromptChip}
                    onPress={() => handleQuickPrompt(prompt)}
                  >
                    <Text style={styles.quickPromptText}>{prompt}</Text>
                  </TouchableOpacity>
                </Animated.View>
              ))}
            </ScrollView>
          </Animated.View>
        )}

        {/* Input Area */}
        <Animated.View entering={FadeIn} style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            value={input}
            onChangeText={setInput}
            placeholder="Ask me anything..."
            placeholderTextColor="#666"
            multiline
            maxLength={500}
            onSubmitEditing={() => sendMessage(input)}
          />
          <TouchableOpacity
            style={[styles.sendButton, (!input.trim() || isLoading) && styles.sendButtonDisabled]}
            onPress={() => sendMessage(input)}
            disabled={!input.trim() || isLoading}
          >
            <Ionicons name="send" size={20} color={input.trim() && !isLoading ? '#FFF' : '#666'} />
          </TouchableOpacity>
        </Animated.View>

        {/* Disclaimer */}
        <View style={styles.disclaimer}>
          <Ionicons name="shield-checkmark-outline" size={12} color="#666" />
          <Text style={styles.disclaimerText}>Educational support only. Always consult your healthcare provider.</Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0F' },
  keyboardView: { flex: 1 },
  
  // Header
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#1A1A2E' },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255, 152, 0, 0.15)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 20, fontWeight: '700', color: '#FFF' },
  contextBadges: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  stateBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  stateDot: { width: 6, height: 6, borderRadius: 3 },
  stateText: { fontSize: 10, fontWeight: '600' },
  eveningBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: 'rgba(156, 136, 255, 0.15)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8 },
  eveningText: { fontSize: 10, color: '#9C88FF' },
  newChatButton: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#1A1A2E', alignItems: 'center', justifyContent: 'center' },

  // Messages
  messagesList: { padding: 20, paddingBottom: 10 },
  messageContainer: { marginBottom: 16, flexDirection: 'row', alignItems: 'flex-start' },
  userMessage: { justifyContent: 'flex-end' },
  assistantMessage: { justifyContent: 'flex-start' },
  avatarContainer: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(108, 99, 255, 0.15)', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  messageBubble: { maxWidth: '80%', padding: 14, borderRadius: 18 },
  userBubble: { backgroundColor: '#6C63FF', borderBottomRightRadius: 4 },
  assistantBubble: { backgroundColor: '#1A1A2E', borderBottomLeftRadius: 4 },
  messageText: { fontSize: 15, color: '#FFF', lineHeight: 22 },
  userText: { color: '#FFF' },

  // Loading
  loadingContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  typingIndicator: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#1A1A2E', paddingHorizontal: 16, paddingVertical: 12, borderRadius: 18 },
  typingText: { fontSize: 13, color: '#888' },

  // Follow-ups
  followUpsContainer: { marginTop: 8, marginBottom: 16, paddingLeft: 42 },
  followUpsLabel: { fontSize: 11, color: '#888', marginBottom: 8 },
  followUpChip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#12121A', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 8, borderWidth: 1, borderColor: '#1A1A2E' },
  followUpText: { fontSize: 13, color: '#FFF', flex: 1, marginRight: 8 },

  // Quick Prompts
  quickPrompts: { paddingHorizontal: 20, paddingVertical: 12, borderTopWidth: 1, borderTopColor: '#1A1A2E' },
  quickPromptsLabel: { fontSize: 11, color: '#888', marginBottom: 10 },
  quickPromptsScroll: { marginHorizontal: -20, paddingHorizontal: 20 },
  quickPromptChip: { backgroundColor: '#1A1A2E', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, marginRight: 8, borderWidth: 1, borderColor: '#2A2A3E' },
  quickPromptText: { fontSize: 13, color: '#FFF' },

  // Input
  inputContainer: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 20, paddingVertical: 12, gap: 10, borderTopWidth: 1, borderTopColor: '#1A1A2E' },
  input: { flex: 1, backgroundColor: '#1A1A2E', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 12, color: '#FFF', fontSize: 15, maxHeight: 100 },
  sendButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#6C63FF', alignItems: 'center', justifyContent: 'center' },
  sendButtonDisabled: { backgroundColor: '#1A1A2E' },

  // Disclaimer
  disclaimer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 8, paddingBottom: 20 },
  disclaimerText: { fontSize: 10, color: '#666' },
});
