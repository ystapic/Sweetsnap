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
  access_token?: string;
  refresh_token?: string;
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isDemoMode: boolean;
  hasProfile: boolean;
  login: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  signupWithEmail: (email: string, password: string, name: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  continueAsGuest: () => Promise<void>;
  setDemoMode: (value: boolean) => Promise<void>;
  updateUser: (userData: Partial<User>) => Promise<void>;
  refreshUser: () => Promise<void>;
  checkProfile: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDemoMode, setIsDemoModeState] = useState(false);
  const [hasProfile, setHasProfile] = useState(false);

  useEffect(() => {
    checkExistingSession();
  }, []);

  const checkExistingSession = async () => {
    try {
      setIsLoading(true);

      // Check demo mode
      const demoMode = await AsyncStorage.getItem('isDemoMode');
      if (demoMode === 'true') {
        setIsDemoModeState(true);
        setUser({
          user_id: 'demo_user',
          email: 'demo@sweetsnap.app',
          name: 'Demo User',
        });
        await checkProfileExists();
        setIsLoading(false);
        return;
      }

      // Check for Supabase session
      const savedUser = await AsyncStorage.getItem('supabase_user');
      if (savedUser) {
        const userData = JSON.parse(savedUser);
        setUser(userData);
        await checkProfileExists(userData.user_id);
        setIsLoading(false);
        return;
      }

      // Check for Emergent session token (legacy)
      const sessionToken = await AsyncStorage.getItem('session_token');
      if (sessionToken) {
        try {
          const response = await axios.get(`${API_URL}/api/auth/me`, {
            headers: { Authorization: `Bearer ${sessionToken}` },
          });
          if (response.data) {
            setUser(response.data);
            await checkProfileExists();
          }
        } catch {
          await AsyncStorage.removeItem('session_token');
        }
      }
    } catch (error) {
      console.log('Session check failed:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const checkProfileExists = async (userId?: string): Promise<boolean> => {
    try {
      const url = userId 
        ? `${API_URL}/api/profile?user_id=${userId}`
        : `${API_URL}/api/profile`;
      const response = await axios.get(url);
      const profile = response.data;
      const exists = !!(profile && profile.insulin_to_carb_ratio);
      setHasProfile(exists);
      return exists;
    } catch {
      setHasProfile(false);
      return false;
    }
  };

  const checkProfile = checkProfileExists;

  // ========================
  // Supabase Email/Password Auth
  // ========================

  const signupWithEmail = async (email: string, password: string, name: string) => {
    try {
      const response = await axios.post(`${API_URL}/api/auth/signup`, {
        email, password, name
      });
      
      if (response.data?.success) {
        // Auto-login after signup
        return await loginWithEmail(email, password);
      }
      return { success: false, error: response.data?.error || 'Signup failed' };
    } catch (error: any) {
      const msg = error.response?.data?.detail || error.message || 'Signup failed';
      return { success: false, error: msg };
    }
  };

  const loginWithEmail = async (email: string, password: string) => {
    try {
      const response = await axios.post(`${API_URL}/api/auth/login`, {
        email, password
      });
      
      if (response.data?.success) {
        const userData: User = {
          user_id: response.data.user_id,
          email: response.data.email,
          name: email.split('@')[0],
          access_token: response.data.access_token,
          refresh_token: response.data.refresh_token,
        };
        
        setUser(userData);
        setIsDemoModeState(false);
        await AsyncStorage.setItem('supabase_user', JSON.stringify(userData));
        await AsyncStorage.setItem('isDemoMode', 'false');
        await checkProfileExists(userData.user_id);
        
        return { success: true };
      }
      return { success: false, error: response.data?.error || 'Login failed' };
    } catch (error: any) {
      const msg = error.response?.data?.detail || error.message || 'Login failed';
      return { success: false, error: msg };
    }
  };

  // ========================
  // Google Sign-In (Emergent OAuth - legacy)
  // ========================

  const processSessionId = async (sessionId: string) => {
    try {
      const response = await axios.post(`${API_URL}/api/auth/session`, {
        session_id: sessionId,
      });
      
      const { session_token, ...userData } = response.data;
      await AsyncStorage.setItem('session_token', session_token);
      
      // Also save as supabase_user format for consistency
      const user: User = {
        user_id: userData.user_id || userData.id || 'google_user',
        email: userData.email || '',
        name: userData.name || userData.full_name || '',
        picture: userData.picture,
      };
      setUser(user);
      await AsyncStorage.setItem('supabase_user', JSON.stringify(user));
      setIsDemoModeState(false);
      await AsyncStorage.setItem('isDemoMode', 'false');
      await checkProfileExists();
      
      return true;
    } catch (error) {
      console.error('Session processing failed:', error);
      return false;
    }
  };

  const login = async () => {
    try {
      const redirectUrl = Platform.OS === 'web'
        ? `${window.location.origin}/auth-callback`
        : Linking.createURL('/auth-callback');

      const authUrl = `${EMERGENT_AUTH_URL}/?redirect=${encodeURIComponent(redirectUrl)}`;

      if (Platform.OS === 'web') {
        window.location.href = authUrl;
      } else {
        const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUrl);
        if (result.type === 'success' && result.url) {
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

  // ========================
  // Other Auth Methods
  // ========================

  const logout = async () => {
    try {
      const sessionToken = await AsyncStorage.getItem('session_token');
      if (sessionToken) {
        await axios.post(`${API_URL}/api/auth/logout`, {}, {
          headers: { Authorization: `Bearer ${sessionToken}` },
        }).catch(() => {});
      }
    } catch {} 
    finally {
      await AsyncStorage.removeItem('session_token');
      await AsyncStorage.removeItem('supabase_user');
      await AsyncStorage.removeItem('isDemoMode');
      setUser(null);
      setIsDemoModeState(false);
      setHasProfile(false);
    }
  };

  const continueAsGuest = async () => {
    await AsyncStorage.setItem('isDemoMode', 'true');
    setIsDemoModeState(true);
    setUser({
      user_id: 'demo_user',
      email: 'demo@sweetsnap.app',
      name: 'Demo User',
    });
  };

  const setDemoMode = async (value: boolean) => {
    await AsyncStorage.setItem('isDemoMode', value.toString());
    setIsDemoModeState(value);
    if (value) {
      setUser({ user_id: 'demo_user', email: 'demo@sweetsnap.app', name: 'Demo User' });
    } else {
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
      const updatedUser = { ...user, ...response.data };
      setUser(updatedUser);
      await AsyncStorage.setItem('supabase_user', JSON.stringify(updatedUser));
    } catch (error) {
      console.error('Update user failed:', error);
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
        hasProfile,
        login,
        loginWithEmail,
        signupWithEmail,
        logout,
        continueAsGuest,
        setDemoMode,
        updateUser,
        refreshUser,
        checkProfile,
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
