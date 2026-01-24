import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeInDown, useSharedValue, useAnimatedStyle, withRepeat, withTiming, Easing } from 'react-native-reanimated';
import axios from 'axios';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface Integration {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  status: 'connected' | 'disconnected' | 'coming_soon';
  lastSync?: string;
  dataTypes?: string[];
}

const CGM_INTEGRATIONS: Integration[] = [
  {
    id: 'dexcom',
    name: 'Dexcom',
    description: 'G6, G7, ONE+ continuous glucose monitors',
    icon: 'pulse',
    color: '#00A0D6',
    status: 'disconnected',
    dataTypes: ['Glucose readings', 'Trends', 'Alerts'],
  },
  {
    id: 'libre',
    name: 'FreeStyle Libre',
    description: 'Libre 2, Libre 3 flash glucose monitors',
    icon: 'speedometer',
    color: '#FFB81C',
    status: 'disconnected',
    dataTypes: ['Glucose readings', 'Sensor data'],
  },
  {
    id: 'medtronic',
    name: 'Medtronic',
    description: 'Guardian Connect, 780G sensors',
    icon: 'medical',
    color: '#003DA5',
    status: 'coming_soon',
    dataTypes: ['Glucose', 'Insulin delivery'],
  },
];

const APP_INTEGRATIONS: Integration[] = [
  {
    id: 'apple_health',
    name: 'Apple Health',
    description: 'Sync glucose, carbs, and activity data',
    icon: 'heart',
    color: '#FF2D55',
    status: 'disconnected',
    dataTypes: ['Glucose', 'Carbs', 'Activity', 'Steps'],
  },
  {
    id: 'snaq',
    name: 'SNAQ',
    description: 'AI-powered meal logging and nutrition',
    icon: 'restaurant',
    color: '#4CAF50',
    status: 'coming_soon',
    dataTypes: ['Meals', 'Macros', 'Photos'],
  },
  {
    id: 'mysugr',
    name: 'mySugr',
    description: 'Diabetes logbook and tracking',
    icon: 'journal',
    color: '#00BFA5',
    status: 'coming_soon',
    dataTypes: ['BG readings', 'Insulin', 'Meals'],
  },
  {
    id: 'nightscout',
    name: 'Nightscout',
    description: 'Open-source CGM data platform',
    icon: 'cloud',
    color: '#9C88FF',
    status: 'disconnected',
    dataTypes: ['CGM readings', 'Treatments'],
  },
];

export default function IntegrationsScreen() {
  const router = useRouter();
  const [cgmIntegrations, setCgmIntegrations] = useState(CGM_INTEGRATIONS);
  const [appIntegrations, setAppIntegrations] = useState(APP_INTEGRATIONS);
  const [connecting, setConnecting] = useState<string | null>(null);

  // Pulsing animation for connected status
  const pulseAnim = useSharedValue(1);
  
  useEffect(() => {
    pulseAnim.value = withRepeat(
      withTiming(1.1, { duration: 1000, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
  }, []);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseAnim.value }],
  }));

  const handleConnect = async (integration: Integration) => {
    if (integration.status === 'coming_soon') {
      Alert.alert(
        'Coming Soon',
        `${integration.name} integration will be available in a future update. We're working on it!`,
        [{ text: 'OK' }]
      );
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setConnecting(integration.id);

    try {
      // Simulate OAuth flow
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Update status
      if (CGM_INTEGRATIONS.find(i => i.id === integration.id)) {
        setCgmIntegrations(prev => prev.map(i => 
          i.id === integration.id 
            ? { ...i, status: 'connected' as const, lastSync: new Date().toISOString() }
            : i
        ));
      } else {
        setAppIntegrations(prev => prev.map(i => 
          i.id === integration.id 
            ? { ...i, status: 'connected' as const, lastSync: new Date().toISOString() }
            : i
        ));
      }

      Alert.alert(
        'Connected!',
        `Successfully connected to ${integration.name}. Your data will sync automatically.`,
        [{ text: 'Great!' }]
      );

      // Generate mock CGM data for demo
      if (integration.id === 'dexcom' || integration.id === 'libre') {
        try {
          await axios.post(`${API_URL}/api/cgm/generate-mock?hours=72`);
        } catch (e) {
          console.log('Mock data generation skipped');
        }
      }

    } catch (error) {
      Alert.alert('Connection Failed', 'Unable to connect. Please try again.');
    } finally {
      setConnecting(null);
    }
  };

  const handleDisconnect = (integration: Integration) => {
    Alert.alert(
      'Disconnect?',
      `Are you sure you want to disconnect ${integration.name}? Your historical data will be preserved.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Disconnect', 
          style: 'destructive',
          onPress: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            if (CGM_INTEGRATIONS.find(i => i.id === integration.id)) {
              setCgmIntegrations(prev => prev.map(i => 
                i.id === integration.id ? { ...i, status: 'disconnected' as const, lastSync: undefined } : i
              ));
            } else {
              setAppIntegrations(prev => prev.map(i => 
                i.id === integration.id ? { ...i, status: 'disconnected' as const, lastSync: undefined } : i
              ));
            }
          }
        }
      ]
    );
  };

  const renderIntegration = (integration: Integration, index: number) => {
    const isConnecting = connecting === integration.id;
    const isConnected = integration.status === 'connected';
    const isComingSoon = integration.status === 'coming_soon';

    return (
      <Animated.View 
        key={integration.id} 
        entering={FadeInDown.delay(100 + index * 50)}
      >
        <TouchableOpacity 
          style={[
            styles.integrationCard,
            isConnected && styles.integrationCardConnected,
            isComingSoon && styles.integrationCardComingSoon,
          ]}
          onPress={() => isConnected ? handleDisconnect(integration) : handleConnect(integration)}
          disabled={isConnecting}
          activeOpacity={0.7}
        >
          <View style={[styles.integrationIcon, { backgroundColor: `${integration.color}20` }]}>
            {isConnecting ? (
              <ActivityIndicator color={integration.color} size="small" />
            ) : (
              <Ionicons name={integration.icon as any} size={24} color={integration.color} />
            )}
          </View>

          <View style={styles.integrationInfo}>
            <View style={styles.integrationHeader}>
              <Text style={styles.integrationName}>{integration.name}</Text>
              {isComingSoon && (
                <View style={styles.comingSoonBadge}>
                  <Text style={styles.comingSoonText}>SOON</Text>
                </View>
              )}
              {isConnected && (
                <Animated.View style={[styles.connectedBadge, pulseStyle]}>
                  <Ionicons name="checkmark-circle" size={16} color="#4CAF50" />
                </Animated.View>
              )}
            </View>
            <Text style={styles.integrationDescription}>{integration.description}</Text>
            {integration.dataTypes && (
              <View style={styles.dataTypes}>
                {integration.dataTypes.slice(0, 3).map((type, i) => (
                  <View key={i} style={styles.dataTypeBadge}>
                    <Text style={styles.dataTypeText}>{type}</Text>
                  </View>
                ))}
              </View>
            )}
            {isConnected && integration.lastSync && (
              <Text style={styles.lastSync}>
                Last synced: {new Date(integration.lastSync).toLocaleTimeString()}
              </Text>
            )}
          </View>

          <Ionicons 
            name={isConnected ? 'close-circle' : isComingSoon ? 'time' : 'add-circle'} 
            size={24} 
            color={isConnected ? '#F44336' : isComingSoon ? '#666' : '#6C63FF'} 
          />
        </TouchableOpacity>
      </Animated.View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <Animated.View entering={FadeIn} style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Integrations</Text>
        <View style={styles.headerSpacer} />
      </Animated.View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Hero Section */}
        <Animated.View entering={FadeInDown} style={styles.heroSection}>
          <View style={styles.heroIcon}>
            <Ionicons name="fitness" size={32} color="#6C63FF" />
          </View>
          <Text style={styles.heroTitle}>Connect Your Devices</Text>
          <Text style={styles.heroSubtitle}>
            Sync your CGM data and favorite apps for a complete picture of your metabolic health.
          </Text>
        </Animated.View>

        {/* CGM Devices */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>CGM DEVICES</Text>
          <Text style={styles.sectionSubtitle}>Connect your continuous glucose monitor</Text>
          {cgmIntegrations.map((integration, index) => renderIntegration(integration, index))}
        </View>

        {/* Apps & Services */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>APPS & SERVICES</Text>
          <Text style={styles.sectionSubtitle}>Sync with your favorite health apps</Text>
          {appIntegrations.map((integration, index) => renderIntegration(integration, index + cgmIntegrations.length))}
        </View>

        {/* Help Section */}
        <Animated.View entering={FadeInDown.delay(600)} style={styles.helpSection}>
          <Ionicons name="help-circle" size={24} color="#888" />
          <View style={styles.helpContent}>
            <Text style={styles.helpTitle}>Need Help?</Text>
            <Text style={styles.helpText}>
              Having trouble connecting? Contact support or check our integration guides.
            </Text>
          </View>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0F' },
  
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1A1A2E',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '600', color: '#FFF' },
  headerSpacer: { width: 44 },

  scrollContent: { padding: 20, paddingBottom: 40 },

  // Hero
  heroSection: {
    alignItems: 'center',
    marginBottom: 32,
    paddingVertical: 20,
  },
  heroIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(108, 99, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  heroTitle: { fontSize: 24, fontWeight: '700', color: '#FFF', marginBottom: 8 },
  heroSubtitle: { fontSize: 14, color: '#888', textAlign: 'center', lineHeight: 20, paddingHorizontal: 20 },

  // Sections
  section: { marginBottom: 32 },
  sectionTitle: { fontSize: 12, fontWeight: '700', color: '#888', letterSpacing: 2, marginBottom: 4 },
  sectionSubtitle: { fontSize: 14, color: '#666', marginBottom: 16 },

  // Integration Card
  integrationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12121A',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#1A1A2E',
    gap: 14,
  },
  integrationCardConnected: {
    borderColor: '#4CAF5040',
    backgroundColor: 'rgba(76, 175, 80, 0.05)',
  },
  integrationCardComingSoon: {
    opacity: 0.7,
  },
  integrationIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  integrationInfo: { flex: 1 },
  integrationHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  integrationName: { fontSize: 16, fontWeight: '600', color: '#FFF' },
  integrationDescription: { fontSize: 13, color: '#888', marginTop: 2 },
  
  comingSoonBadge: {
    backgroundColor: 'rgba(156, 136, 255, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  comingSoonText: { fontSize: 9, fontWeight: '700', color: '#9C88FF', letterSpacing: 1 },
  
  connectedBadge: { marginLeft: 'auto' },
  
  dataTypes: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  dataTypeBadge: {
    backgroundColor: '#1A1A2E',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  dataTypeText: { fontSize: 10, color: '#888' },
  
  lastSync: { fontSize: 11, color: '#4CAF50', marginTop: 6 },

  // Help
  helpSection: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#12121A',
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  helpContent: { flex: 1 },
  helpTitle: { fontSize: 14, fontWeight: '600', color: '#FFF', marginBottom: 4 },
  helpText: { fontSize: 13, color: '#888', lineHeight: 18 },
});
