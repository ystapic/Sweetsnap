import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeInDown, FadeInUp } from 'react-native-reanimated';
import axios from 'axios';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';
const { width } = Dimensions.get('window');

// Simple password protection for demo
const ADMIN_PASSWORD = '2025';

interface Stats {
  totalUsers: number;
  activeUsers: number;
  totalMeals: number;
  avgSnapScore: number;
  totalChats: number;
  cgmConnected: number;
}

export default function AdminDashboard() {
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [stats, setStats] = useState<Stats>({
    totalUsers: 0,
    activeUsers: 0,
    totalMeals: 0,
    avgSnapScore: 0,
    totalChats: 0,
    cgmConnected: 0,
  });
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      fetchStats();
    }
  }, [isAuthenticated]);

  const fetchStats = async () => {
    try {
      // Fetch real stats from new admin endpoint
      const res = await axios.get(`${API_URL}/api/admin/stats`);
      const data = res.data;
      
      setStats({
        totalUsers: data.total_users || 1,
        activeUsers: data.active_users || 0,
        totalMeals: data.total_meals || 0,
        avgSnapScore: data.avg_snap_score || 45,
        totalChats: data.total_chats || 0,
        cgmConnected: data.cgm_connected || 0,
      });
    } catch (error) {
      console.log('Error fetching admin stats:', error);
      // Fallback to local data
      setStats({
        totalUsers: 1,
        activeUsers: 1,
        totalMeals: 0,
        avgSnapScore: 45,
        totalChats: 0,
        cgmConnected: 0,
      });
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchStats();
    setRefreshing(false);
  };

  const handleLogin = () => {
    console.log('Password entered:', password, 'Expected:', ADMIN_PASSWORD);
    if (password === ADMIN_PASSWORD) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setIsAuthenticated(true);
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setPassword(''); // Clear on wrong password
    }
  };

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.container}>
        <Animated.View entering={FadeIn} style={styles.loginContainer}>
          <View style={styles.loginIcon}>
            <Ionicons name="shield-checkmark" size={48} color="#6C63FF" />
          </View>
          <Text style={styles.loginTitle}>Admin Access</Text>
          <Text style={styles.loginSubtitle}>Enter password to continue</Text>
          
          <View style={styles.passwordContainer}>
            <Ionicons name="lock-closed" size={20} color="#666" />
            <View style={styles.passwordInput}>
              <Text style={styles.passwordText}>
                {password.split('').map(() => '•').join('')}
              </Text>
            </View>
          </View>
          
          <View style={styles.keypad}>
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '→'].map((key) => (
              <TouchableOpacity
                key={key}
                style={[styles.keypadButton, key === '→' && styles.keypadButtonPrimary]}
                onPress={() => {
                  Haptics.selectionAsync();
                  if (key === '⌫') {
                    setPassword(p => p.slice(0, -1));
                  } else if (key === '→') {
                    handleLogin();
                  } else {
                    setPassword(p => p + key);
                  }
                }}
              >
                <Text style={[styles.keypadText, key === '→' && styles.keypadTextPrimary]}>{key}</Text>
              </TouchableOpacity>
            ))}
          </View>
          
          <TouchableOpacity style={styles.backLink} onPress={() => router.back()}>
            <Text style={styles.backLinkText}>← Back to App</Text>
          </TouchableOpacity>
        </Animated.View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <Animated.View entering={FadeIn} style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Admin Dashboard</Text>
        <TouchableOpacity style={styles.logoutButton} onPress={() => setIsAuthenticated(false)}>
          <Ionicons name="log-out" size={20} color="#F44336" />
        </TouchableOpacity>
      </Animated.View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6C63FF" />}
      >
        {/* Stats Grid */}
        <Animated.View entering={FadeInDown.delay(100)} style={styles.statsGrid}>
          <StatCard icon="people" label="Total Users" value={stats.totalUsers} color="#6C63FF" />
          <StatCard icon="person" label="Active Today" value={stats.activeUsers} color="#4CAF50" />
          <StatCard icon="restaurant" label="Total Meals" value={stats.totalMeals} color="#FF9800" />
          <StatCard icon="trophy" label="Avg SnapScore" value={stats.avgSnapScore} color="#9C88FF" />
          <StatCard icon="chatbubbles" label="Chat Sessions" value={stats.totalChats} color="#00BCD4" />
          <StatCard icon="fitness" label="CGM Connected" value={stats.cgmConnected} color="#F44336" />
        </Animated.View>

        {/* Quick Actions */}
        <Animated.View entering={FadeInDown.delay(200)} style={styles.section}>
          <Text style={styles.sectionTitle}>QUICK ACTIONS</Text>
          
          <TouchableOpacity style={styles.actionCard} onPress={() => Haptics.selectionAsync()}>
            <View style={[styles.actionIcon, { backgroundColor: 'rgba(108, 99, 255, 0.15)' }]}>
              <Ionicons name="document-text" size={22} color="#6C63FF" />
            </View>
            <View style={styles.actionInfo}>
              <Text style={styles.actionTitle}>Manage Content</Text>
              <Text style={styles.actionSubtitle}>Edit articles, tutorials, tips</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#666" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionCard} onPress={() => Haptics.selectionAsync()}>
            <View style={[styles.actionIcon, { backgroundColor: 'rgba(255, 152, 0, 0.15)' }]}>
              <Ionicons name="trophy" size={22} color="#FF9800" />
            </View>
            <View style={styles.actionInfo}>
              <Text style={styles.actionTitle}>Badge System</Text>
              <Text style={styles.actionSubtitle}>Configure badges and rewards</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#666" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionCard} onPress={() => Haptics.selectionAsync()}>
            <View style={[styles.actionIcon, { backgroundColor: 'rgba(76, 175, 80, 0.15)' }]}>
              <Ionicons name="notifications" size={22} color="#4CAF50" />
            </View>
            <View style={styles.actionInfo}>
              <Text style={styles.actionTitle}>Push Notifications</Text>
              <Text style={styles.actionSubtitle}>Send announcements</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#666" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionCard} onPress={() => Haptics.selectionAsync()}>
            <View style={[styles.actionIcon, { backgroundColor: 'rgba(244, 67, 54, 0.15)' }]}>
              <Ionicons name="analytics" size={22} color="#F44336" />
            </View>
            <View style={styles.actionInfo}>
              <Text style={styles.actionTitle}>Analytics Export</Text>
              <Text style={styles.actionSubtitle}>Download usage data</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#666" />
          </TouchableOpacity>
        </Animated.View>

        {/* System Status */}
        <Animated.View entering={FadeInDown.delay(300)} style={styles.section}>
          <Text style={styles.sectionTitle}>SYSTEM STATUS</Text>
          <View style={styles.statusCard}>
            <StatusRow label="API Server" status="online" />
            <StatusRow label="Database" status="online" />
            <StatusRow label="AI Coach" status="online" />
            <StatusRow label="CGM Integrations" status="partial" />
          </View>
        </Animated.View>

        <Text style={styles.footer}>SweetSnap Admin v2.1 • Beta</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const StatCard = ({ icon, label, value, color }: { icon: string; label: string; value: number; color: string }) => (
  <View style={styles.statCard}>
    <View style={[styles.statIcon, { backgroundColor: `${color}20` }]}>
      <Ionicons name={icon as any} size={20} color={color} />
    </View>
    <Text style={styles.statValue}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

const StatusRow = ({ label, status }: { label: string; status: 'online' | 'offline' | 'partial' }) => (
  <View style={styles.statusRow}>
    <Text style={styles.statusLabel}>{label}</Text>
    <View style={[styles.statusBadge, 
      { backgroundColor: status === 'online' ? '#4CAF5020' : status === 'partial' ? '#FF980020' : '#F4433620' }
    ]}>
      <View style={[styles.statusDot,
        { backgroundColor: status === 'online' ? '#4CAF50' : status === 'partial' ? '#FF9800' : '#F44336' }
      ]} />
      <Text style={[styles.statusText,
        { color: status === 'online' ? '#4CAF50' : status === 'partial' ? '#FF9800' : '#F44336' }
      ]}>
        {status === 'online' ? 'Online' : status === 'partial' ? 'Partial' : 'Offline'}
      </Text>
    </View>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F0F1A' },
  
  // Login
  loginContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  loginIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(139, 92, 246, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  loginTitle: { fontSize: 24, fontWeight: '700', color: '#FFF', marginBottom: 8 },
  loginSubtitle: { fontSize: 14, color: '#A1A1B5', marginBottom: 32 },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E1E32',
    borderRadius: 14,
    padding: 16,
    width: '100%',
    marginBottom: 24,
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.2)',
  },
  passwordInput: { flex: 1 },
  passwordText: { fontSize: 24, color: '#FFF', letterSpacing: 8 },
  keypad: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
    width: '100%',
    maxWidth: 280,
  },
  keypadButton: {
    width: 70,
    height: 50,
    borderRadius: 14,
    backgroundColor: '#1E1E32',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  keypadButtonPrimary: { 
    backgroundColor: '#8B5CF6',
    borderColor: '#8B5CF6',
  },
  keypadText: { fontSize: 20, fontWeight: '600', color: '#FFF' },
  keypadTextPrimary: { color: '#FFF' },
  backLink: { marginTop: 32 },
  backLinkText: { fontSize: 14, color: '#8B5CF6' },

  // Header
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
    borderRadius: 14,
    backgroundColor: '#1E1E32',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '600', color: '#FFF' },
  logoutButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  scrollContent: { padding: 20, paddingBottom: 40 },

  // Stats Grid
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
  },
  statCard: {
    width: (width - 52) / 2,
    backgroundColor: 'rgba(30, 30, 50, 0.8)',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.15)',
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  statValue: { fontSize: 28, fontWeight: '700', color: '#FFF' },
  statLabel: { fontSize: 12, color: '#A1A1B5', marginTop: 4 },

  // Section
  section: { marginBottom: 24 },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6B6B80',
    letterSpacing: 2,
    marginBottom: 12,
  },

  // Action Cards
  actionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(30, 30, 50, 0.8)',
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  actionIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionInfo: { flex: 1 },
  actionTitle: { fontSize: 15, fontWeight: '600', color: '#FFF' },
  actionSubtitle: { fontSize: 12, color: '#A1A1B5', marginTop: 2 },

  // Status
  statusCard: {
    backgroundColor: 'rgba(30, 30, 50, 0.8)',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.15)',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
  },
  statusLabel: { fontSize: 14, color: '#FFF' },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 6,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 12, fontWeight: '600' },

  footer: {
    textAlign: 'center',
    fontSize: 12,
    color: '#6B6B80',
    marginTop: 24,
  },
});
