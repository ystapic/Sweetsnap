import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

export interface UserProfile {
  id?: string;
  name?: string;
  email?: string;
  diabetes_type?: string;
  insulin_to_carb_ratio: number;
  correction_factor: number;
  target_glucose: number;
  max_bolus: number;
  active_insulin_duration: number;
  insulin_type: string;
  glp1_enabled?: boolean;
  insulin_pump?: boolean;
}

interface UserContextType {
  profile: UserProfile | null;
  isLoading: boolean;
  isOnboarded: boolean;
  saveProfile: (profile: UserProfile) => Promise<void>;
  loadProfile: () => Promise<void>;
  setOnboarded: (value: boolean) => Promise<void>;
}

const defaultProfile: UserProfile = {
  insulin_to_carb_ratio: 10,
  correction_factor: 50,
  target_glucose: 100,
  max_bolus: 15,
  active_insulin_duration: 4,
  insulin_type: 'humalog',
};

const UserContext = createContext<UserContextType | undefined>(undefined);

export function UserProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isOnboarded, setIsOnboardedState] = useState(false);

  const loadProfile = async () => {
    try {
      setIsLoading(true);
      const onboarded = await AsyncStorage.getItem('isOnboarded');
      setIsOnboardedState(onboarded === 'true');

      // Try to load from API
      const response = await axios.get(`${API_URL}/api/profile`);
      if (response.data) {
        setProfile(response.data);
      } else {
        // Try local storage
        const localProfile = await AsyncStorage.getItem('userProfile');
        if (localProfile) {
          setProfile(JSON.parse(localProfile));
        }
      }
    } catch (error) {
      console.log('Error loading profile:', error);
      // Try local storage fallback
      try {
        const localProfile = await AsyncStorage.getItem('userProfile');
        if (localProfile) {
          setProfile(JSON.parse(localProfile));
        }
      } catch (e) {
        console.log('Local storage fallback failed:', e);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const saveProfile = async (newProfile: UserProfile) => {
    try {
      // Save to API
      const response = await axios.post(`${API_URL}/api/profile`, newProfile);
      setProfile(response.data);
      
      // Also save locally
      await AsyncStorage.setItem('userProfile', JSON.stringify(response.data));
    } catch (error) {
      console.log('Error saving profile to API:', error);
      // Save locally as fallback
      await AsyncStorage.setItem('userProfile', JSON.stringify(newProfile));
      setProfile(newProfile);
    }
  };

  const setOnboarded = async (value: boolean) => {
    await AsyncStorage.setItem('isOnboarded', value.toString());
    setIsOnboardedState(value);
  };

  useEffect(() => {
    loadProfile();
  }, []);

  return (
    <UserContext.Provider
      value={{
        profile,
        isLoading,
        isOnboarded,
        saveProfile,
        loadProfile,
        setOnboarded,
      }}
    >
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  const context = useContext(UserContext);
  if (context === undefined) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return context;
}
