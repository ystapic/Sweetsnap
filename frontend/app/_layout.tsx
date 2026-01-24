import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { UserProvider } from '../src/context/UserContext';
import { AppStateProvider } from '../src/context/AppStateContext';
import { AuthProvider } from '../src/context/AuthContext';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <UserProvider>
            <AppStateProvider>
              <StatusBar style="light" />
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: '#0A0A0A' },
                  animation: 'fade',
                }}
              >
                <Stack.Screen name="index" />
                <Stack.Screen name="login" options={{ animation: 'fade' }} />
                <Stack.Screen name="auth-callback" options={{ animation: 'fade' }} />
                <Stack.Screen name="onboarding" />
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen name="camera" options={{ animation: 'slide_from_bottom', presentation: 'fullScreenModal' }} />
                <Stack.Screen name="analysis" options={{ animation: 'fade' }} />
                <Stack.Screen name="results" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="article" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="settings" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="edit-profile" options={{ animation: 'slide_from_bottom', presentation: 'modal' }} />
                <Stack.Screen name="integrations" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="meal-history" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="healthspan" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="admin" options={{ animation: 'slide_from_bottom', presentation: 'modal' }} />
              </Stack>
            </AppStateProvider>
          </UserProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
