import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeInDown, useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import axios from 'axios';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface FeedbackModalProps {
  visible: boolean;
  mealId: string;
  insulinDose: number;
  onClose: () => void;
  onSubmit: (feedback: string) => void;
}

export const DoseFeedbackModal: React.FC<FeedbackModalProps> = ({
  visible,
  mealId,
  insulinDose,
  onClose,
  onSubmit,
}) => {
  const [selectedFeedback, setSelectedFeedback] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const scale1 = useSharedValue(1);
  const scale2 = useSharedValue(1);
  const scale3 = useSharedValue(1);

  const handleSelect = (feedback: string, scaleValue: Animated.SharedValue<number>) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSelectedFeedback(feedback);
    scaleValue.value = withSpring(1.1, { damping: 10 });
    setTimeout(() => {
      scaleValue.value = withSpring(1);
    }, 200);
  };

  const handleSubmit = async () => {
    if (!selectedFeedback) return;
    
    setSubmitting(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    
    try {
      await axios.post(`${API_URL}/api/feedback/dose`, {
        meal_id: mealId,
        insulin_dose: insulinDose,
        feedback: selectedFeedback,
        timestamp: new Date().toISOString(),
      });
      
      onSubmit(selectedFeedback);
      onClose();
    } catch (error) {
      console.error('Error submitting feedback:', error);
      // Still close and acknowledge locally
      onSubmit(selectedFeedback);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const animStyle1 = useAnimatedStyle(() => ({ transform: [{ scale: scale1.value }] }));
  const animStyle2 = useAnimatedStyle(() => ({ transform: [{ scale: scale2.value }] }));
  const animStyle3 = useAnimatedStyle(() => ({ transform: [{ scale: scale3.value }] }));

  if (!visible) return null;

  return (
    <View style={styles.overlay}>
      <Animated.View entering={FadeIn} style={styles.backdrop}>
        <TouchableOpacity style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>
      
      <Animated.View entering={FadeInDown.springify()} style={styles.modal}>
        <View style={styles.header}>
          <View style={styles.iconContainer}>
            <Ionicons name="chatbubble-ellipses" size={28} color="#6C63FF" />
          </View>
          <Text style={styles.title}>How was your dose?</Text>
          <Text style={styles.subtitle}>Help us learn from your experience</Text>
        </View>

        <View style={styles.options}>
          <Animated.View style={animStyle1}>
            <TouchableOpacity
              style={[styles.option, selectedFeedback === 'low' && styles.optionSelected]}
              onPress={() => handleSelect('low', scale1)}
            >
              <View style={[styles.optionIcon, { backgroundColor: 'rgba(244, 67, 54, 0.15)' }]}>
                <Ionicons name="arrow-down" size={24} color="#F44336" />
              </View>
              <Text style={styles.optionLabel}>Too Low</Text>
              <Text style={styles.optionHint}>Went high after</Text>
            </TouchableOpacity>
          </Animated.View>

          <Animated.View style={animStyle2}>
            <TouchableOpacity
              style={[styles.option, styles.optionCenter, selectedFeedback === 'right' && styles.optionSelected]}
              onPress={() => handleSelect('right', scale2)}
            >
              <View style={[styles.optionIcon, { backgroundColor: 'rgba(76, 175, 80, 0.15)' }]}>
                <Ionicons name="checkmark" size={24} color="#4CAF50" />
              </View>
              <Text style={styles.optionLabel}>About Right</Text>
              <Text style={styles.optionHint}>Stayed in range</Text>
            </TouchableOpacity>
          </Animated.View>

          <Animated.View style={animStyle3}>
            <TouchableOpacity
              style={[styles.option, selectedFeedback === 'high' && styles.optionSelected]}
              onPress={() => handleSelect('high', scale3)}
            >
              <View style={[styles.optionIcon, { backgroundColor: 'rgba(255, 152, 0, 0.15)' }]}>
                <Ionicons name="arrow-up" size={24} color="#FF9800" />
              </View>
              <Text style={styles.optionLabel}>Too High</Text>
              <Text style={styles.optionHint}>Went low after</Text>
            </TouchableOpacity>
          </Animated.View>
        </View>

        <View style={styles.actions}>
          <TouchableOpacity style={styles.skipButton} onPress={onClose}>
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[styles.submitButton, !selectedFeedback && styles.submitButtonDisabled]}
            onPress={handleSubmit}
            disabled={!selectedFeedback || submitting}
          >
            <Text style={styles.submitText}>{submitting ? 'Saving...' : 'Submit'}</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.disclaimer}>
          Your feedback helps personalize future suggestions
        </Text>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
    zIndex: 1000,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
  },
  modal: {
    backgroundColor: '#12121A',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  iconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(108, 99, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#FFF',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#888',
  },
  options: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
    gap: 12,
  },
  option: {
    flex: 1,
    backgroundColor: '#1A1A2E',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  optionCenter: {
    transform: [{ scale: 1.05 }],
  },
  optionSelected: {
    borderColor: '#6C63FF',
    backgroundColor: 'rgba(108, 99, 255, 0.1)',
  },
  optionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  optionLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFF',
    marginBottom: 4,
  },
  optionHint: {
    fontSize: 11,
    color: '#888',
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  skipButton: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 16,
    backgroundColor: '#1A1A2E',
    alignItems: 'center',
  },
  skipText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#888',
  },
  submitButton: {
    flex: 2,
    paddingVertical: 16,
    borderRadius: 16,
    backgroundColor: '#6C63FF',
    alignItems: 'center',
  },
  submitButtonDisabled: {
    backgroundColor: '#333',
  },
  submitText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFF',
  },
  disclaimer: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
});

export default DoseFeedbackModal;
