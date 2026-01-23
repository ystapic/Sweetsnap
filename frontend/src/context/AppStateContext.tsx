import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import axios from 'axios';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

// ========================
// STATE TYPES
// ========================

export type DailyState = 'stable' | 'watch' | 'high_variability' | 'learning';
export type TimeOfDay = 'morning' | 'afternoon' | 'evening';
export type ConfidenceLevel = 'low' | 'medium' | 'high';

export interface UserProgress {
  streak: number;
  longestStreak: number;
  learningMilestones: string[];
  adherenceScore: number; // 0-100
  totalMealsLogged: number;
  daysActive: number;
  badges: Badge[];
}

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  earned: boolean;
  earnedAt?: string;
  progress?: string;
}

export interface DailyStats {
  carbs: number;
  insulin: number;
  meals: number;
  carbsYesterday: number;
  insulinYesterday: number;
  mealsYesterday: number;
}

export interface LastMeal {
  foods: string[];
  carbs: number;
  time: string;
  impact?: 'low' | 'moderate' | 'high';
}

export interface LastSuggestion {
  min: number;
  max: number;
  explanation: string;
  confidence: ConfidenceLevel;
}

export interface CGMData {
  value: number;
  trend: 'rising' | 'falling' | 'stable';
  source: 'apple_health' | 'mock' | 'none';
}

export interface AppState {
  // Core states
  dailyState: DailyState;
  timeOfDay: TimeOfDay;
  confidenceLevel: ConfidenceLevel;
  userProgress: UserProgress;
  
  // Daily data
  dailyStats: DailyStats;
  lastMeal: LastMeal | null;
  lastSuggestion: LastSuggestion | null;
  cgm: CGMData | null;
  
  // UI states
  isEvening: boolean;
  isLoading: boolean;
  
  // Derived
  statusMessage: string;
  actionSuggestion: string;
  trendComparison: 'better' | 'same' | 'worse' | 'unknown';
}

interface AppStateContextType {
  state: AppState;
  refreshState: () => Promise<void>;
  isLoading: boolean;
}

// ========================
// DEFAULT STATE
// ========================

const defaultProgress: UserProgress = {
  streak: 0,
  longestStreak: 0,
  learningMilestones: [],
  adherenceScore: 0,
  totalMealsLogged: 0,
  daysActive: 0,
  badges: [],
};

const defaultState: AppState = {
  dailyState: 'learning',
  timeOfDay: 'morning',
  confidenceLevel: 'medium',
  userProgress: defaultProgress,
  dailyStats: { carbs: 0, insulin: 0, meals: 0, carbsYesterday: 0, insulinYesterday: 0, mealsYesterday: 0 },
  lastMeal: null,
  lastSuggestion: null,
  cgm: null,
  isEvening: false,
  isLoading: true,
  statusMessage: "Let's start building your baseline",
  actionSuggestion: 'Snap your first meal to begin',
  trendComparison: 'unknown',
};

// ========================
// CONTEXT
// ========================

const AppStateContext = createContext<AppStateContextType>({
  state: defaultState,
  refreshState: async () => {},
  isLoading: true,
});

export const useAppState = () => useContext(AppStateContext);

// ========================
// STATE CALCULATION HELPERS
// ========================

function getTimeOfDay(): TimeOfDay {
  const hour = new Date().getHours();
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

function calculateDailyState(
  mealsToday: number,
  totalMeals: number,
  streak: number,
  glucoseVariability?: number
): DailyState {
  // Learning state for new users
  if (totalMeals < 10) {
    return 'learning';
  }
  
  // If CGM data shows high variability
  if (glucoseVariability && glucoseVariability > 50) {
    return 'high_variability';
  }
  
  // If no meals logged today but usually logs
  if (mealsToday === 0 && streak > 0) {
    return 'watch';
  }
  
  // Good consistency
  if (streak >= 3 && mealsToday >= 2) {
    return 'stable';
  }
  
  // Some activity but could be better
  if (mealsToday >= 1) {
    return 'watch';
  }
  
  return 'learning';
}

function getStatusMessage(dailyState: DailyState, timeOfDay: TimeOfDay, mealsToday: number, streak: number): string {
  const isEvening = timeOfDay === 'evening';
  
  switch (dailyState) {
    case 'stable':
      if (isEvening) return "Solid day. Evening meals need extra attention.";
      return "You're in a good rhythm. Keep it going.";
    case 'watch':
      if (mealsToday === 0) return isEvening 
        ? "No meals logged yet. Snap your dinner to stay on track."
        : "Ready when you are.";
      return "Building momentum. One more meal logged helps.";
    case 'high_variability':
      return "Your glucose has been variable. Let's work on smoothing it out.";
    case 'learning':
    default:
      if (mealsToday === 0) return "Let's start building your baseline.";
      return "Every meal logged helps me understand you better.";
  }
}

function getActionSuggestion(dailyState: DailyState, timeOfDay: TimeOfDay, mealsToday: number): string {
  const isEvening = timeOfDay === 'evening';
  
  if (mealsToday === 0) {
    return isEvening ? "Snap your dinner" : "Snap your first meal";
  }
  
  if (dailyState === 'stable' && mealsToday >= 3) {
    return isEvening ? "Consider a post-dinner walk" : "You're on track — keep logging";
  }
  
  if (dailyState === 'high_variability') {
    return "Try protein with your next meal";
  }
  
  if (isEvening) {
    return "Evening tip: lighter carbs may help overnight";
  }
  
  return "Keep logging to see patterns";
}

function getTrendComparison(today: number, yesterday: number): 'better' | 'same' | 'worse' | 'unknown' {
  if (yesterday === 0) return 'unknown';
  const diff = ((today - yesterday) / yesterday) * 100;
  if (diff < -10) return 'better';
  if (diff > 10) return 'worse';
  return 'same';
}

// ========================
// PROVIDER
// ========================

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(defaultState);
  const [isLoading, setIsLoading] = useState(true);

  const refreshState = useCallback(async () => {
    try {
      setIsLoading(true);
      
      // Fetch all required data in parallel
      const [homeRes, progressRes] = await Promise.all([
        axios.get(`${API_URL}/api/home/overview`).catch(() => ({ data: null })),
        axios.get(`${API_URL}/api/progress`).catch(() => ({ data: null })),
      ]);
      
      const homeData = homeRes.data || {};
      const progressData = progressRes.data || {};
      
      // Calculate time of day
      const timeOfDay = getTimeOfDay();
      const isEvening = timeOfDay === 'evening';
      
      // Extract data
      const mealsToday = homeData.meals_logged_today || 0;
      const totalMeals = progressData.total_meals_logged || 0;
      const streak = homeData.streak_days || progressData.streak_days || 0;
      
      // Calculate daily state
      const dailyState = calculateDailyState(mealsToday, totalMeals, streak);
      
      // Build user progress
      const userProgress: UserProgress = {
        streak: streak,
        longestStreak: progressData.longest_streak || streak,
        learningMilestones: progressData.milestones || [],
        adherenceScore: Math.min(100, Math.round((mealsToday / 3) * 100)),
        totalMealsLogged: totalMeals,
        daysActive: progressData.days_active || 0,
        badges: progressData.badges || [],
      };
      
      // Build daily stats
      const dailyStats: DailyStats = {
        carbs: homeData.total_carbs_today || 0,
        insulin: homeData.total_insulin_today || 0,
        meals: mealsToday,
        carbsYesterday: progressData.weekly_summary?.carbs_yesterday || 0,
        insulinYesterday: progressData.weekly_summary?.insulin_yesterday || 0,
        mealsYesterday: progressData.weekly_summary?.meals_yesterday || 0,
      };
      
      // Build last meal
      let lastMeal: LastMeal | null = null;
      if (homeData.last_meal) {
        lastMeal = {
          foods: homeData.last_meal.foods?.map((f: any) => f.name || f) || [],
          carbs: homeData.last_meal.carbs || 0,
          time: homeData.last_meal.time || '',
          impact: homeData.last_meal.carbs > 60 ? 'high' : homeData.last_meal.carbs > 30 ? 'moderate' : 'low',
        };
      }
      
      // Build last suggestion
      let lastSuggestion: LastSuggestion | null = null;
      if (homeData.last_insulin_suggestion) {
        lastSuggestion = {
          min: homeData.last_insulin_suggestion.min,
          max: homeData.last_insulin_suggestion.max,
          explanation: homeData.last_insulin_suggestion.explanation || '',
          confidence: 'medium',
        };
      }
      
      // Build CGM data
      let cgm: CGMData | null = null;
      if (homeData.cgm_trend) {
        cgm = {
          value: homeData.cgm_trend.value,
          trend: homeData.cgm_trend.trend || 'stable',
          source: homeData.cgm_trend.source || 'none',
        };
      }
      
      // Determine confidence level
      let confidenceLevel: ConfidenceLevel = 'medium';
      if (totalMeals < 5) confidenceLevel = 'low';
      else if (totalMeals > 50 && streak > 7) confidenceLevel = 'high';
      
      // Get messages
      const statusMessage = getStatusMessage(dailyState, timeOfDay, mealsToday, streak);
      const actionSuggestion = getActionSuggestion(dailyState, timeOfDay, mealsToday);
      const trendComparison = getTrendComparison(dailyStats.carbs, dailyStats.carbsYesterday);
      
      setState({
        dailyState,
        timeOfDay,
        confidenceLevel,
        userProgress,
        dailyStats,
        lastMeal,
        lastSuggestion,
        cgm,
        isEvening,
        isLoading: false,
        statusMessage,
        actionSuggestion,
        trendComparison,
      });
      
    } catch (error) {
      console.error('Error refreshing app state:', error);
      setState(prev => ({ ...prev, isLoading: false }));
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    refreshState();
  }, [refreshState]);

  return (
    <AppStateContext.Provider value={{ state, refreshState, isLoading }}>
      {children}
    </AppStateContext.Provider>
  );
}

// ========================
// HELPER HOOKS
// ========================

export function useTimeOfDay() {
  const { state } = useAppState();
  return state.timeOfDay;
}

export function useDailyState() {
  const { state } = useAppState();
  return state.dailyState;
}

export function useIsEvening() {
  const { state } = useAppState();
  return state.isEvening;
}

export function useUserProgress() {
  const { state } = useAppState();
  return state.userProgress;
}

// ========================
// TONE & COPY HELPERS
// ========================

export function getToneForState(dailyState: DailyState, timeOfDay: TimeOfDay): 'calm' | 'encouraging' | 'gentle' | 'alert' {
  if (dailyState === 'high_variability') return 'alert';
  if (timeOfDay === 'evening') return 'gentle';
  if (dailyState === 'stable') return 'calm';
  return 'encouraging';
}

export function getGreeting(timeOfDay: TimeOfDay): string {
  switch (timeOfDay) {
    case 'morning': return 'Good morning';
    case 'afternoon': return 'Good afternoon';
    case 'evening': return 'Good evening';
  }
}

export function getStateColor(dailyState: DailyState): string {
  switch (dailyState) {
    case 'stable': return '#4CAF50';
    case 'watch': return '#FF9800';
    case 'high_variability': return '#F44336';
    case 'learning': return '#6C63FF';
  }
}

export function getStateLabel(dailyState: DailyState): string {
  switch (dailyState) {
    case 'stable': return 'STABLE';
    case 'watch': return 'WATCH';
    case 'high_variability': return 'VARIABLE';
    case 'learning': return 'LEARNING';
  }
}
