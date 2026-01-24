import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';
import axios from 'axios';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';
const EMERGENT_AUTH_URL = 'https://auth.emergentagent.com';

export interface User {
  user_id: string;
  email: string;
  name: string;
  picture?: string;
  username?: string;
  full_name?: string;
  date_of_birth?: string;
  gender?: string;
  country?: string;
  created_at?: string;
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isDemoMode: boolean;
  login: () => Promise<void>;
  logout: () => Promise<void>;
  continueAsGuest: () => Promise<void>;
  setDemoMode: (value: boolean) => Promise<void>;
  updateUser: (userData: Partial<User>) => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDemoMode, setIsDemoModeState] = useState(false);

  // Check for existing session on mount
  useEffect(() => {
    checkExistingSession();
  }, []);

  const checkExistingSession = async () => {
    try {
      setIsLoading(true);
      
      // Check if in demo mode
      const demoMode = await AsyncStorage.getItem('isDemoMode');
      if (demoMode === 'true') {
        setIsDemoModeState(true);
        // Load demo user
        setUser({
          user_id: 'demo_user',
          email: 'demo@sweetsnap.app',
          name: 'Demo User',
          username: 'demo_user',
          full_name: 'Demo User',
        });
        setIsLoading(false);
        return;
      }

      // Check for existing session token
      const sessionToken = await AsyncStorage.getItem('session_token');
      if (sessionToken) {
        // Validate session with backend
        const response = await axios.get(`${API_URL}/api/auth/me`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        });
        if (response.data) {
          setUser(response.data);
        }
      }
    } catch (error) {
      console.log('Session check failed:', error);
      await AsyncStorage.removeItem('session_token');
    } finally {
      setIsLoading(false);
    }
  };

  const processSessionId = async (sessionId: string) => {
    try {
      // Exchange session_id for session data
      const response = await axios.post(`${API_URL}/api/auth/session`, {
        session_id: sessionId,
      });
      
      const { session_token, ...userData } = response.data;
      
      // Store session token
      await AsyncStorage.setItem('session_token', session_token);
      
      // Set user data
      setUser(userData);
      setIsDemoModeState(false);
      await AsyncStorage.setItem('isDemoMode', 'false');
      
      return true;
    } catch (error) {
      console.error('Session processing failed:', error);
      return false;
    }
  };

  const login = async () => {
    try {
      // Get the redirect URL based on platform
      const redirectUrl = Platform.OS === 'web'
        ? `${window.location.origin}/auth-callback`
        : Linking.createURL('/auth-callback');

      const authUrl = `${EMERGENT_AUTH_URL}/?redirect=${encodeURIComponent(redirectUrl)}`;

      if (Platform.OS === 'web') {
        // Web: redirect directly
        window.location.href = authUrl;
      } else {
        // Mobile: use WebBrowser
        const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUrl);
        
        if (result.type === 'success' && result.url) {
          // Parse session_id from URL
          const url = new URL(result.url);
          const sessionId = url.searchParams.get('session_id') || 
            url.hash.replace('#session_id=', '');
          
          if (sessionId) {
            await processSessionId(sessionId);
          }
        }
      }
    } catch (error) {
      console.error('Login failed:', error);
      throw error;
    }
  };

  const logout = async () => {
    try {
      const sessionToken = await AsyncStorage.getItem('session_token');
      if (sessionToken) {
        await axios.post(`${API_URL}/api/auth/logout`, {}, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        });
      }
    } catch (error) {
      console.log('Logout API call failed:', error);
    } finally {
      await AsyncStorage.removeItem('session_token');
      await AsyncStorage.removeItem('isDemoMode');
      setUser(null);
      setIsDemoModeState(false);
    }
  };

  const continueAsGuest = async () => {
    // Set demo mode
    await AsyncStorage.setItem('isDemoMode', 'true');
    setIsDemoModeState(true);
    
    // Create demo user
    setUser({
      user_id: 'demo_user',
      email: 'demo@sweetsnap.app',
      name: 'Demo User',
      username: 'demo_user',
      full_name: 'Demo User',
    });
  };

  const setDemoMode = async (value: boolean) => {
    await AsyncStorage.setItem('isDemoMode', value.toString());
    setIsDemoModeState(value);
    
    if (value) {
      // Switch to demo user
      setUser({
        user_id: 'demo_user',
        email: 'demo@sweetsnap.app',
        name: 'Demo User',
        username: 'demo_user',
        full_name: 'Demo User',
      });
    } else {
      // Clear demo and check for real session
      await checkExistingSession();
    }
  };

  const updateUser = async (userData: Partial<User>) => {
    if (!user || isDemoMode) return;
    
    try {
      const sessionToken = await AsyncStorage.getItem('session_token');
      const response = await axios.put(`${API_URL}/api/auth/user`, userData, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      setUser(response.data);
    } catch (error) {
      console.error('Update user failed:', error);
      throw error;
    }
  };

  const refreshUser = async () => {
    await checkExistingSession();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        isDemoMode,
        login,
        logout,
        continueAsGuest,
        setDemoMode,
        updateUser,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
