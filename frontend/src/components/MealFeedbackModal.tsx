import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { 
  FadeIn, 
  FadeInUp,
  FadeOut,
  SlideInDown,
  SlideOutDown,
} from 'react-native-reanimated';
import axios from 'axios';
import { COLORS, RADIUS, SPACING } from './ui';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface MealFeedbackModalProps {
  visible: boolean;
  mealId: string;
  onClose: () => void;
  onSuccess?: () => void;
}

const OUTCOMES = [
  { 
    id: 'too_low', 
    label: 'Too Low', 
    icon: 'trending-down', 
    color: COLORS.info,
    description: 'Glucose dropped more than expected'
  },
  { 
    id: 'just_right', 
    label: 'Just Right', 
    icon: 'checkmark-circle', 
    color: COLORS.success,
    description: 'Glucose stayed in a good range'
  },
  { 
    id: 'too_high', 
    label: 'Too High', 
    icon: 'trending-up', 
    color: COLORS.warning,
    description: 'Glucose spiked more than expected'
  },
];

const ACTIVITIES = [
  { id: 'walked_after', label: 'Walked after', icon: 'walk' },
  { id: 'exercised', label: 'Exercised', icon: 'fitness' },
  { id: 'stressed', label: 'Felt stressed', icon: 'alert-circle' },
];

export function MealFeedbackModal({ visible, mealId, onClose, onSuccess }: MealFeedbackModalProps) {
  const [selectedOutcome, setSelectedOutcome] = useState<string | null>(null);
  const [selectedActivities, setSelectedActivities] = useState<Set<string>>(new Set());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const toggleActivity = (id: string) => {
    Haptics.selectionAsync();
    const newSet = new Set(selectedActivities);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setSelectedActivities(newSet);
  };

  const handleSubmit = async () => {
    if (!selectedOutcome) return;
    
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsSubmitting(true);
    
    try {
      await axios.post(`${API_URL}/api/meals/${mealId}/feedback`, {
        meal_id: mealId,
        outcome: selectedOutcome,
        walked_after: selectedActivities.has('walked_after'),
        exercised: selectedActivities.has('exercised'),
        stressed: selectedActivities.has('stressed'),
      });
      
      setSubmitted(true);
      
      setTimeout(() => {
        onSuccess?.();
        onClose();
        // Reset state after closing
        setTimeout(() => {
          setSelectedOutcome(null);
          setSelectedActivities(new Set());
          setSubmitted(false);
        }, 300);
      }, 1500);
    } catch (error) {
      console.log('Error submitting feedback:', error);
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onClose();
    // Reset state
    setTimeout(() => {
      setSelectedOutcome(null);
      setSelectedActivities(new Set());
      setSubmitted(false);
    }, 300);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={handleClose}
    >
      <Pressable style={styles.overlay} onPress={handleClose}>
        <Animated.View 
          entering={SlideInDown.springify().damping(20)}
          exiting={SlideOutDown}
          style={styles.modalContainer}
        >
          <Pressable onPress={(e) => e.stopPropagation()}>
            {submitted ? (
              // Success State
              <Animated.View entering={FadeIn} style={styles.successContainer}>
                <View style={styles.successIcon}>
                  <Ionicons name="checkmark-circle" size={48} color={COLORS.success} />
                </View>
                <Text style={styles.successTitle}>Thank You!</Text>
                <Text style={styles.successText}>
                  Your feedback helps improve future suggestions
                </Text>
              </Animated.View>
            ) : (
              // Feedback Form
              <View>
                {/* Header */}
                <View style={styles.header}>
                  <Text style={styles.title}>How did it go?</Text>
                  <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
                    <Ionicons name="close" size={24} color={COLORS.textMuted} />
                  </TouchableOpacity>
                </View>
                
                <Text style={styles.subtitle}>
                  Help us learn how your body responds
                </Text>

                {/* Outcome Selection */}
                <View style={styles.outcomesContainer}>
                  {OUTCOMES.map((outcome) => (
                    <TouchableOpacity
                      key={outcome.id}
                      style={[
                        styles.outcomeButton,
                        selectedOutcome === outcome.id && { 
                          borderColor: outcome.color,
                          backgroundColor: `${outcome.color}15`
                        }
                      ]}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setSelectedOutcome(outcome.id);
                      }}
                      activeOpacity={0.8}
                    >
                      <View style={[
                        styles.outcomeIcon,
                        { backgroundColor: `${outcome.color}20` }
                      ]}>
                        <Ionicons 
                          name={outcome.icon as any} 
                          size={24} 
                          color={selectedOutcome === outcome.id ? outcome.color : COLORS.textMuted} 
                        />
                      </View>
                      <Text style={[
                        styles.outcomeLabel,
                        selectedOutcome === outcome.id && { color: outcome.color }
                      ]}>
                        {outcome.label}
                      </Text>
                      <Text style={styles.outcomeDescription}>{outcome.description}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Activity Tags */}
                <Text style={styles.activityLabel}>What else happened? (optional)</Text>
                <View style={styles.activitiesContainer}>
                  {ACTIVITIES.map((activity) => (
                    <TouchableOpacity
                      key={activity.id}
                      style={[
                        styles.activityTag,
                        selectedActivities.has(activity.id) && styles.activityTagSelected
                      ]}
                      onPress={() => toggleActivity(activity.id)}
                      activeOpacity={0.8}
                    >
                      <Ionicons 
                        name={activity.icon as any} 
                        size={16} 
                        color={selectedActivities.has(activity.id) ? COLORS.primary : COLORS.textMuted} 
                      />
                      <Text style={[
                        styles.activityText,
                        selectedActivities.has(activity.id) && styles.activityTextSelected
                      ]}>
                        {activity.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Submit Button */}
                <TouchableOpacity
                  style={[
                    styles.submitButton,
                    !selectedOutcome && styles.submitButtonDisabled
                  ]}
                  onPress={handleSubmit}
                  disabled={!selectedOutcome || isSubmitting}
                  activeOpacity={0.85}
                >
                  {isSubmitting ? (
                    <ActivityIndicator color="#FFF" size="small" />
                  ) : (
                    <>
                      <Ionicons name="send" size={18} color="#FFF" />
                      <Text style={styles.submitButtonText}>Submit Feedback</Text>
                    </>
                  )}
                </TouchableOpacity>

                {/* Skip Link */}
                <TouchableOpacity style={styles.skipButton} onPress={handleClose}>
                  <Text style={styles.skipText}>Skip for now</Text>
                </TouchableOpacity>
              </View>
            )}
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    paddingBottom: 40,
  },

  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceElevated,
    justifyContent: 'center',
    alignItems: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 24,
  },

  // Outcomes
  outcomesContainer: {
    gap: 12,
    marginBottom: 24,
  },
  outcomeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: RADIUS.lg,
    borderWidth: 2,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceElevated,
  },
  outcomeIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  outcomeLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    flex: 1,
  },
  outcomeDescription: {
    fontSize: 11,
    color: COLORS.textMuted,
    position: 'absolute',
    bottom: 8,
    left: 78,
  },

  // Activities
  activityLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 12,
  },
  activitiesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 24,
  },
  activityTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  activityTagSelected: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
  },
  activityText: {
    fontSize: 13,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  activityTextSelected: {
    color: COLORS.primary,
  },

  // Submit
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: RADIUS.lg,
    marginBottom: 12,
  },
  submitButtonDisabled: {
    backgroundColor: COLORS.surfaceHighlight,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFF',
  },
  skipButton: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  skipText: {
    fontSize: 14,
    color: COLORS.textMuted,
  },

  // Success State
  successContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  successIcon: {
    marginBottom: 16,
  },
  successTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  successText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
});

export default MealFeedbackModal;
