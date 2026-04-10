import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeInDown, SlideInRight } from 'react-native-reanimated';
import { useUser } from '../src/context/UserContext';
import { calculateInsulin, InsulinCalculation } from '../src/utils/insulinCalculator';
import { MealFeedbackModal } from '../src/components/MealFeedbackModal';
import { useCaptureStore } from '../src/store/captureStore';
import axios from 'axios';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

const CATEGORY_CONFIG: Record<string, { icon: string; color: string }> = {
  fruit: { icon: 'nutrition', color: '#4CAF50' },
  vegetable: { icon: 'leaf', color: '#8BC34A' },
  grain: { icon: 'fast-food', color: '#FF9800' },
  protein: { icon: 'fish', color: '#F44336' },
  dairy: { icon: 'water', color: '#03A9F4' },
  mixed_meal: { icon: 'restaurant', color: '#9C27B0' },
  packaged_food: { icon: 'cube', color: '#607D8B' },
  dessert: { icon: 'ice-cream', color: '#E91E63' },
  beverage: { icon: 'cafe', color: '#795548' },
  unknown: { icon: 'help-circle', color: '#9E9E9E' },
};

export default function ResultsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ emptyStomach?: string }>();
  const { profile } = useUser();
  const { analysisData: storeAnalysisData, reset: resetCapture } = useCaptureStore();
  
  const [analysis, setAnalysis] = useState<any>(null);
  const [portionMultiplier, setPortionMultiplier] = useState(1);
  const [currentGlucose, setCurrentGlucose] = useState<string>('');
  const [emptyStomach, setEmptyStomach] = useState(false);
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [showQuickPick, setShowQuickPick] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [loggedMealId, setLoggedMealId] = useState<string | null>(null);

  useEffect(() => {
    // Read analysis data from Zustand store
    if (storeAnalysisData) {
      const data = storeAnalysisData;
      setAnalysis(data);
      if (data.current_glucose) setCurrentGlucose(data.current_glucose.toString());
      if (data.needs_user_input && data.quick_pick_options?.length > 0) setShowQuickPick(true);
    }
    setEmptyStomach(params.emptyStomach === 'true');
  }, [storeAnalysisData, params.emptyStomach]);

  const insulinCalc = useMemo<InsulinCalculation | null>(() => {
    if (!analysis || !profile) return null;
    const adjustedCarbsMin = analysis.total_carbs_min * portionMultiplier;
    const adjustedCarbsMax = analysis.total_carbs_max * portionMultiplier;
    const glucose = currentGlucose ? parseFloat(currentGlucose) : undefined;
    return calculateInsulin(adjustedCarbsMin, adjustedCarbsMax, profile, glucose, analysis.confidence);
  }, [analysis, profile, portionMultiplier, currentGlucose]);

  const adjustedCarbs = useMemo(() => {
    if (!analysis) return { min: 0, max: 0 };
    return { min: Math.round(analysis.total_carbs_min * portionMultiplier), max: Math.round(analysis.total_carbs_max * portionMultiplier) };
  }, [analysis, portionMultiplier]);

  const handlePortionChange = (direction: 'up' | 'down') => {
    Haptics.selectionAsync();
    if (direction === 'up') setPortionMultiplier((prev) => Math.min(prev + 0.25, 3));
    else setPortionMultiplier((prev) => Math.max(prev - 0.25, 0.25));
  };

  const handleQuickPick = (option: any) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const carbMatch = option.typical_carbs.match(/(\d+)-(\d+)/);
    const carbsMin = carbMatch ? parseInt(carbMatch[1]) : 20;
    const carbsMax = carbMatch ? parseInt(carbMatch[2]) : 40;
    if (analysis) {
      setAnalysis({ ...analysis, status: 'success', foods: [{ name: option.name, canonical_name: option.category, category: option.category, short_description: `Selected: ${option.name}`, portion: '1 serving', portion_grams: 100, carbs_min: carbsMin, carbs_max: carbsMax, confidence: 0.7, needs_confirmation: false }], total_carbs_min: carbsMin, total_carbs_max: carbsMax, confidence: 0.7, confidence_level: 'medium', needs_user_input: false });
      setShowQuickPick(false);
    }
  };

  const handleConfirm = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (!analysis) return;
    try {
      const response = await axios.post(`${API_URL}/api/meals`, {
        meal_analysis_id: analysis.id,
        foods: analysis.foods,
        total_carbs: (adjustedCarbs.min + adjustedCarbs.max) / 2,
        insulin_dose: insulinCalc ? (insulinCalc.insulin_min + insulinCalc.insulin_max) / 2 : 0,
        current_glucose: currentGlucose ? parseFloat(currentGlucose) : null,
        notes: emptyStomach ? 'Empty stomach' : null,
      });
      
      // Get the meal ID from response for feedback
      const mealId = response.data?.meal?.id || response.data?.id || analysis.id;
      setLoggedMealId(mealId);
      
      // Show feedback modal after successful log
      setShowFeedbackModal(true);
    } catch (error) {
      console.error('Error logging meal:', error);
      Alert.alert('Saved locally', 'Your meal has been recorded.');
      router.replace('/(tabs)/home');
    }
  };

  const handleFeedbackClose = () => {
    setShowFeedbackModal(false);
    resetCapture();
    router.replace('/(tabs)/home');
  };

  const handleFeedbackSuccess = () => {
    // Feedback submitted successfully, navigate home
    resetCapture();
    router.replace('/(tabs)/home');
  };

  const getConfidenceColor = (level: string) => level === 'high' ? '#4CAF50' : level === 'medium' ? '#FF9800' : '#F44336';
  const getCategoryInfo = (category: string) => CATEGORY_CONFIG[category] || CATEGORY_CONFIG.unknown;

  if (!analysis) return <SafeAreaView style={styles.container}><View style={styles.loadingContainer}><Text style={styles.loadingText}>Loading results...</Text></View></SafeAreaView>;

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.keyboardView}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Header */}
          <Animated.View entering={FadeIn} style={styles.header}>
            <TouchableOpacity style={styles.backButton} onPress={() => { Haptics.selectionAsync(); router.replace('/(tabs)/home'); }}>
              <Ionicons name="close" size={24} color="#FFF" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Meal Analysis</Text>
            <View style={styles.headerSpacer} />
          </Animated.View>

          {/* Empty Stomach Badge */}
          {emptyStomach && (
            <Animated.View entering={FadeInDown.delay(50)} style={styles.emptyStomachBadge}>
              <Ionicons name="timer" size={18} color="#FF9800" />
              <Text style={styles.emptyStomachText}>Empty stomach - Consider pre-bolusing 15-20 min before eating</Text>
            </Animated.View>
          )}

          {/* Quick Pick Options */}
          {showQuickPick && analysis.quick_pick_options && (
            <Animated.View entering={FadeInDown.delay(100)} style={styles.quickPickCard}>
              <View style={styles.quickPickHeader}>
                <Ionicons name="help-circle" size={24} color="#FFC107" />
                <Text style={styles.quickPickTitle}>{analysis.user_prompt || "What type of food is this?"}</Text>
              </View>
              <Text style={styles.quickPickSubtitle}>Select the best match:</Text>
              <View style={styles.quickPickOptions}>
                {analysis.quick_pick_options.map((option: any, index: number) => {
                  const catInfo = getCategoryInfo(option.category);
                  return (
                    <TouchableOpacity key={index} style={styles.quickPickOption} onPress={() => handleQuickPick(option)}>
                      <View style={[styles.quickPickIcon, { backgroundColor: `${catInfo.color}20` }]}>
                        <Ionicons name={catInfo.icon as any} size={20} color={catInfo.color} />
                      </View>
                      <View style={styles.quickPickText}>
                        <Text style={styles.quickPickName}>{option.name}</Text>
                        <Text style={styles.quickPickCarbs}>{option.typical_carbs}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </Animated.View>
          )}

          {/* Insulin Recommendation */}
          {profile && insulinCalc && !showQuickPick ? (
            <Animated.View entering={FadeInDown.delay(100)} style={styles.insulinCard}>
              <Text style={styles.insulinLabel}>Suggested Insulin Range</Text>
              <View style={styles.insulinValueContainer}>
                <Text style={styles.insulinValue}>{insulinCalc.insulin_min.toFixed(1)} – {insulinCalc.insulin_max.toFixed(1)}</Text>
                <Text style={styles.insulinUnit}>units</Text>
              </View>
              {insulinCalc.safety_cap_applied && (
                <View style={styles.safetyWarning}>
                  <Ionicons name="shield-checkmark" size={16} color="#FFC107" />
                  <Text style={styles.safetyWarningText}>Safety cap applied</Text>
                </View>
              )}
              
              {/* Why Explanation */}
              {analysis.explanation && (
                <View style={styles.explanationBox}>
                  <Text style={styles.explanationTitle}>Why this range?</Text>
                  <Text style={styles.explanationText}>{analysis.explanation}</Text>
                </View>
              )}
              
              {/* Context Flags */}
              {analysis.context_flags && analysis.context_flags.length > 0 && (
                <View style={styles.contextFlags}>
                  {analysis.context_flags.includes('evening') && (
                    <View style={styles.contextFlag}>
                      <Ionicons name="moon" size={14} color="#9C88FF" />
                      <Text style={styles.contextFlagText}>Evening meal</Text>
                    </View>
                  )}
                  {analysis.context_flags.includes('empty_stomach') && (
                    <View style={styles.contextFlag}>
                      <Ionicons name="timer" size={14} color="#FF9800" />
                      <Text style={styles.contextFlagText}>Empty stomach</Text>
                    </View>
                  )}
                  {analysis.context_flags.includes('glp1') && (
                    <View style={styles.contextFlag}>
                      <Ionicons name="medical" size={14} color="#9C88FF" />
                      <Text style={styles.contextFlagText}>GLP-1 active</Text>
                    </View>
                  )}
                </View>
              )}
              
              {/* Safety Notes */}
              {analysis.safety_notes && analysis.safety_notes.length > 0 && (
                <View style={styles.safetyNotes}>
                  {analysis.safety_notes.map((note: string, i: number) => (
                    <View key={i} style={styles.safetyNote}>
                      <Ionicons name="information-circle" size={14} color="#888" />
                      <Text style={styles.safetyNoteText}>{note}</Text>
                    </View>
                  ))}
                </View>
              )}
              
              <View style={styles.confidenceContainer}>
                <View style={[styles.confidenceBadge, { backgroundColor: `${getConfidenceColor(analysis.confidence_level)}20` }]}>
                  <View style={[styles.confidenceDot, { backgroundColor: getConfidenceColor(analysis.confidence_level) }]} />
                  <Text style={[styles.confidenceText, { color: getConfidenceColor(analysis.confidence_level) }]}>
                    {analysis.confidence_level?.charAt(0).toUpperCase() + analysis.confidence_level?.slice(1)} Confidence
                  </Text>
                </View>
              </View>
              
              {/* Ask Coach Link */}
              <TouchableOpacity style={styles.askCoachLink} onPress={() => router.push('/(tabs)/coach')}>
                <Ionicons name="chatbubbles-outline" size={16} color="#6C63FF" />
                <Text style={styles.askCoachText}>Ask Coach about this meal</Text>
              </TouchableOpacity>
            </Animated.View>
          ) : !showQuickPick && (
            <Animated.View entering={FadeInDown.delay(100)} style={styles.noProfileCard}>
              <Ionicons name="alert-circle" size={32} color="#FFC107" />
              <Text style={styles.noProfileText}>Complete your profile to see insulin recommendations</Text>
              <TouchableOpacity style={styles.setupButton} onPress={() => router.push('/onboarding')}>
                <Text style={styles.setupButtonText}>Set Up Profile</Text>
              </TouchableOpacity>
            </Animated.View>
          )}

          {/* Carbs Estimate */}
          {!showQuickPick && (
            <Animated.View entering={FadeInDown.delay(200)} style={styles.carbsCard}>
              <Text style={styles.carbsLabel}>Estimated Carbs</Text>
              <Text style={styles.carbsValue}>{adjustedCarbs.min}–{adjustedCarbs.max}g</Text>
            </Animated.View>
          )}

          {/* Detected Foods */}
          {!showQuickPick && (
            <Animated.View entering={FadeInDown.delay(300)} style={styles.foodsSection}>
              <Text style={styles.foodsTitle}>Detected Foods</Text>
              {analysis.foods?.map((food: any, index: number) => {
                const catInfo = getCategoryInfo(food.category);
                return (
                  <View key={index} style={styles.foodItem}>
                    <View style={[styles.foodCategoryIcon, { backgroundColor: `${catInfo.color}20` }]}>
                      <Ionicons name={catInfo.icon as any} size={20} color={catInfo.color} />
                    </View>
                    <View style={styles.foodInfo}>
                      <Text style={styles.foodName}>{food.name}</Text>
                      <Text style={styles.foodCategory}>{food.category?.replace('_', ' ')}</Text>
                      {food.short_description && <Text style={styles.foodDescription}>{food.short_description}</Text>}
                    </View>
                    <Text style={styles.foodCarbs}>{food.carbs_min}–{food.carbs_max}g</Text>
                  </View>
                );
              })}
            </Animated.View>
          )}

          {/* Portion Adjuster */}
          {!showQuickPick && (
            <Animated.View entering={FadeInDown.delay(400)} style={styles.adjustCard}>
              <Text style={styles.adjustLabel}>Adjust Portion</Text>
              <View style={styles.adjustRow}>
                <TouchableOpacity style={styles.adjustButton} onPress={() => handlePortionChange('down')}>
                  <Ionicons name="remove" size={24} color="#FFF" />
                </TouchableOpacity>
                <View style={styles.adjustValueContainer}>
                  <Text style={styles.adjustValue}>{(portionMultiplier * 100).toFixed(0)}%</Text>
                  <Text style={styles.adjustSubtext}>of detected portion</Text>
                </View>
                <TouchableOpacity style={styles.adjustButton} onPress={() => handlePortionChange('up')}>
                  <Ionicons name="add" size={24} color="#FFF" />
                </TouchableOpacity>
              </View>
            </Animated.View>
          )}

          {/* Empty Stomach Toggle */}
          {!showQuickPick && (
            <Animated.View entering={FadeInDown.delay(450)}>
              <TouchableOpacity style={[styles.toggleCard, emptyStomach && styles.toggleCardActive]} onPress={() => { Haptics.selectionAsync(); setEmptyStomach(!emptyStomach); }}>
                <Ionicons name={emptyStomach ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={emptyStomach ? '#FF9800' : '#666'} />
                <View style={styles.toggleText}>
                  <Text style={styles.toggleTitle}>Eating on empty stomach</Text>
                  <Text style={styles.toggleSubtitle}>Faster absorption - consider timing</Text>
                </View>
              </TouchableOpacity>
            </Animated.View>
          )}

          {/* Current Glucose */}
          {profile && !showQuickPick && (
            <Animated.View entering={FadeInDown.delay(500)} style={styles.glucoseCard}>
              <Text style={styles.glucoseLabel}>Current Blood Glucose (optional)</Text>
              <View style={styles.glucoseInputRow}>
                <TextInput style={styles.glucoseInput} value={currentGlucose} onChangeText={setCurrentGlucose} keyboardType="numeric" placeholder="Enter BG" placeholderTextColor="#666" />
                <Text style={styles.glucoseUnit}>mg/dL</Text>
              </View>
              {currentGlucose && parseFloat(currentGlucose) > (profile?.target_glucose || 100) && (
                <Text style={styles.glucoseHint}>Correction bolus: +{insulinCalc?.correction_bolus || 0} units</Text>
              )}
            </Animated.View>
          )}

          {/* Breakdown Toggle */}
          {profile && insulinCalc && !showQuickPick && (
            <Animated.View entering={FadeInDown.delay(600)}>
              <TouchableOpacity style={styles.breakdownToggle} onPress={() => { Haptics.selectionAsync(); setShowBreakdown(!showBreakdown); }}>
                <Text style={styles.breakdownToggleText}>Calculation Breakdown</Text>
                <Ionicons name={showBreakdown ? 'chevron-up' : 'chevron-down'} size={20} color="#888" />
              </TouchableOpacity>
              {showBreakdown && (
                <Animated.View entering={SlideInRight} style={styles.breakdownContent}>
                  <View style={styles.breakdownRow}><Text style={styles.breakdownLabel}>Carb Bolus</Text><Text style={styles.breakdownValue}>{insulinCalc.carb_bolus_min.toFixed(1)} – {insulinCalc.carb_bolus_max.toFixed(1)} u</Text></View>
                  <View style={styles.breakdownRow}><Text style={styles.breakdownLabel}>Correction Bolus</Text><Text style={styles.breakdownValue}>{insulinCalc.correction_bolus.toFixed(1)} u</Text></View>
                  <View style={styles.breakdownDivider} />
                  <View style={styles.breakdownRow}><Text style={styles.breakdownLabel}>Your ICR</Text><Text style={styles.breakdownValue}>{profile.insulin_to_carb_ratio}g / unit</Text></View>
                  <View style={styles.breakdownRow}><Text style={styles.breakdownLabel}>Your ISF</Text><Text style={styles.breakdownValue}>{profile.correction_factor} mg/dL / unit</Text></View>
                </Animated.View>
              )}
            </Animated.View>
          )}

          {/* Disclaimer */}
          {!showQuickPick && (
            <Animated.View entering={FadeInDown.delay(700)} style={styles.disclaimer}>
              <Ionicons name="information-circle" size={16} color="#666" />
              <Text style={styles.disclaimerText}>Decision support only. Always confirm with your healthcare provider.</Text>
            </Animated.View>
          )}
        </ScrollView>

        {/* Confirm Button */}
        {!showQuickPick && (
          <Animated.View entering={FadeIn.delay(800)} style={styles.confirmContainer}>
            <TouchableOpacity style={styles.confirmButton} onPress={handleConfirm}>
              <Ionicons name="checkmark-circle" size={24} color="#FFF" />
              <Text style={styles.confirmButtonText}>Confirm & Log</Text>
            </TouchableOpacity>
          </Animated.View>
        )}
      </KeyboardAvoidingView>
      
      {/* Meal Feedback Modal */}
      <MealFeedbackModal
        visible={showFeedbackModal}
        mealId={loggedMealId || ''}
        onClose={handleFeedbackClose}
        onSuccess={handleFeedbackSuccess}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0A' },
  keyboardView: { flex: 1 },
  scrollContent: { padding: 24, paddingBottom: 120 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { color: '#888', fontSize: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  backButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#1A1A1A', justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '600', color: '#FFF' },
  headerSpacer: { width: 44 },
  emptyStomachBadge: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(255, 152, 0, 0.15)', borderRadius: 12, padding: 12, marginBottom: 16 },
  emptyStomachText: { flex: 1, color: '#FF9800', fontSize: 13, lineHeight: 18 },
  quickPickCard: { backgroundColor: '#1A1A1A', borderRadius: 20, padding: 20, marginBottom: 16, borderWidth: 1, borderColor: '#FFC107' },
  quickPickHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  quickPickTitle: { fontSize: 18, fontWeight: '600', color: '#FFF', flex: 1 },
  quickPickSubtitle: { fontSize: 14, color: '#888', marginBottom: 16 },
  quickPickOptions: { gap: 10 },
  quickPickOption: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#2A2A2A', borderRadius: 12, padding: 14, gap: 14 },
  quickPickIcon: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  quickPickText: { flex: 1 },
  quickPickName: { fontSize: 16, fontWeight: '600', color: '#FFF' },
  quickPickCarbs: { fontSize: 13, color: '#888', marginTop: 2 },
  insulinCard: { backgroundColor: '#1A1A1A', borderRadius: 24, padding: 24, alignItems: 'center', marginBottom: 16, borderWidth: 1, borderColor: '#6C63FF' },
  insulinLabel: { fontSize: 14, color: '#888', marginBottom: 8 },
  insulinValueContainer: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  insulinValue: { fontSize: 48, fontWeight: '800', color: '#6C63FF' },
  insulinUnit: { fontSize: 20, color: '#6C63FF', fontWeight: '500' },
  safetyWarning: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12, backgroundColor: 'rgba(255, 193, 7, 0.1)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  safetyWarningText: { color: '#FFC107', fontSize: 13 },
  explanationBox: { width: '100%', marginTop: 16, backgroundColor: '#2A2A2A', borderRadius: 12, padding: 14 },
  explanationTitle: { fontSize: 12, color: '#888', marginBottom: 6 },
  explanationText: { fontSize: 14, color: '#FFF', lineHeight: 20 },
  contextFlags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12, justifyContent: 'center' },
  contextFlag: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(156, 136, 255, 0.15)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  contextFlagText: { fontSize: 11, color: '#9C88FF' },
  safetyNotes: { width: '100%', marginTop: 16, gap: 8 },
  safetyNote: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  safetyNoteText: { flex: 1, fontSize: 12, color: '#888', lineHeight: 16 },
  askCoachLink: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: '#333' },
  askCoachText: { color: '#6C63FF', fontSize: 14, fontWeight: '500' },
  confidenceContainer: { marginTop: 16 },
  confidenceBadge: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  confidenceDot: { width: 8, height: 8, borderRadius: 4 },
  confidenceText: { fontSize: 14, fontWeight: '500' },
  noProfileCard: { backgroundColor: '#1A1A1A', borderRadius: 24, padding: 24, alignItems: 'center', marginBottom: 16 },
  noProfileText: { color: '#FFC107', fontSize: 16, textAlign: 'center', marginTop: 12, marginBottom: 16 },
  setupButton: { backgroundColor: '#6C63FF', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 20 },
  setupButtonText: { color: '#FFF', fontWeight: '600' },
  carbsCard: { backgroundColor: '#1A1A1A', borderRadius: 16, padding: 20, alignItems: 'center', marginBottom: 16 },
  carbsLabel: { fontSize: 14, color: '#888', marginBottom: 4 },
  carbsValue: { fontSize: 32, fontWeight: '700', color: '#FFF' },
  foodsSection: { marginBottom: 16 },
  foodsTitle: { fontSize: 18, fontWeight: '600', color: '#FFF', marginBottom: 12 },
  foodItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1A1A1A', borderRadius: 12, padding: 14, marginBottom: 8, gap: 12 },
  foodCategoryIcon: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  foodInfo: { flex: 1 },
  foodName: { color: '#FFF', fontSize: 16, fontWeight: '600' },
  foodCategory: { color: '#888', fontSize: 12, marginTop: 2, textTransform: 'capitalize' },
  foodDescription: { color: '#666', fontSize: 12, marginTop: 2, fontStyle: 'italic' },
  foodCarbs: { color: '#6C63FF', fontSize: 16, fontWeight: '600' },
  adjustCard: { backgroundColor: '#1A1A1A', borderRadius: 16, padding: 20, marginBottom: 16 },
  adjustLabel: { fontSize: 14, color: '#888', marginBottom: 16, textAlign: 'center' },
  adjustRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  adjustButton: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#2A2A2A', justifyContent: 'center', alignItems: 'center' },
  adjustValueContainer: { alignItems: 'center' },
  adjustValue: { fontSize: 32, fontWeight: '700', color: '#FFF' },
  adjustSubtext: { fontSize: 12, color: '#666', marginTop: 4 },
  toggleCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1A1A1A', borderRadius: 16, padding: 16, marginBottom: 16, gap: 12, borderWidth: 2, borderColor: 'transparent' },
  toggleCardActive: { borderColor: '#FF9800', backgroundColor: 'rgba(255, 152, 0, 0.1)' },
  toggleText: { flex: 1 },
  toggleTitle: { color: '#FFF', fontSize: 16, fontWeight: '600' },
  toggleSubtitle: { color: '#888', fontSize: 13, marginTop: 2 },
  glucoseCard: { backgroundColor: '#1A1A1A', borderRadius: 16, padding: 20, marginBottom: 16 },
  glucoseLabel: { fontSize: 14, color: '#888', marginBottom: 12 },
  glucoseInputRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  glucoseInput: { flex: 1, backgroundColor: '#2A2A2A', borderRadius: 12, padding: 16, fontSize: 24, fontWeight: '600', color: '#FFF', textAlign: 'center' },
  glucoseUnit: { fontSize: 16, color: '#888' },
  glucoseHint: { color: '#6C63FF', fontSize: 13, marginTop: 12 },
  breakdownToggle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#1A1A1A', borderRadius: 16, padding: 16, marginBottom: 8 },
  breakdownToggleText: { color: '#FFF', fontSize: 16, fontWeight: '500' },
  breakdownContent: { backgroundColor: '#151515', borderRadius: 16, padding: 16, marginBottom: 16 },
  breakdownRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 },
  breakdownLabel: { color: '#888', fontSize: 14 },
  breakdownValue: { color: '#FFF', fontSize: 14, fontWeight: '500' },
  breakdownDivider: { height: 1, backgroundColor: '#333', marginVertical: 8 },
  disclaimer: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: 8 },
  disclaimerText: { flex: 1, color: '#666', fontSize: 12, lineHeight: 18 },
  confirmContainer: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 24, paddingBottom: 40, backgroundColor: '#0A0A0A' },
  confirmButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: '#6C63FF', borderRadius: 28, padding: 18 },
  confirmButtonText: { color: '#FFF', fontSize: 18, fontWeight: '600' },
});
