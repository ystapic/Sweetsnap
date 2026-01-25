import React, { useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Image,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useUser } from '../../src/context/UserContext';
import { useAuth } from '../../src/context/AuthContext';
import { useAppState } from '../../src/context/AppStateContext';
import { COLORS, RADIUS, SPACING } from '../../src/components/ui';

const { width } = Dimensions.get('window');

// ========================================
// BADGE COMPONENT
// ========================================
const Badge = ({ icon, color, earned, name }: { icon: string; color: string; earned: boolean; name: string }) => (
  <View style={[styles.badge, !earned && styles.badgeLocked]}>
    <View style={[styles.badgeIcon, { backgroundColor: earned ? `${color}25` : COLORS.surfaceElevated }]}>
      <Ionicons name={icon as any} size={24} color={earned ? color : COLORS.textMuted} />
    </View>
    <Text style={[styles.badgeName, !earned && styles.badgeNameLocked]}>{name}</Text>
  </View>
);

// ========================================
// MENU ITEM COMPONENT
// ========================================
const MenuItem = ({ 
  icon, 
  iconColor, 
  title, 
  subtitle, 
  onPress, 
  showArrow = true,
  badge
}: { 
  icon: string; 
  iconColor: string; 
  title: string; 
  subtitle?: string; 
  onPress: () => void;
  showArrow?: boolean;
  badge?: string;
}) => (
  <TouchableOpacity style={styles.menuItem} onPress={onPress} activeOpacity={0.7}>
    <View style={[styles.menuIcon, { backgroundColor: `${iconColor}15` }]}>
      <Ionicons name={icon as any} size={22} color={iconColor} />
    </View>
    <View style={styles.menuContent}>
      <Text style={styles.menuTitle}>{title}</Text>
      {subtitle && <Text style={styles.menuSubtitle}>{subtitle}</Text>}
    </View>
    {badge && (
      <View style={styles.menuBadge}>
        <Text style={styles.menuBadgeText}>{badge}</Text>
      </View>
    )}
    {showArrow && <Ionicons name="chevron-forward" size={20} color={COLORS.textMuted} />}
  </TouchableOpacity>
);

// ========================================
// MAIN "YOU" TAB
// ========================================
export default function YouTab() {
  const router = useRouter();
  const { profile } = useUser();
  const { user, isDemoMode, logout } = useAuth();
  const { state, refreshState } = useAppState();

  useFocusEffect(useCallback(() => {
    refreshState();
  }, [refreshState]));

  const handleSignOut = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    logout();
    router.replace('/login');
  };

  // Badges data
  const badges = [
    { icon: 'flash', color: '#FFD700', earned: state.userProgress.mealsLogged >= 1, name: 'First Snap' },
    { icon: 'flame', color: '#FF6B6B', earned: state.userProgress.streak >= 3, name: '3-Day Streak' },
    { icon: 'moon', color: COLORS.evening, earned: state.userProgress.mealsLogged >= 5, name: 'Night Owl' },
    { icon: 'trophy', color: '#10B981', earned: state.userProgress.streak >= 7, name: 'Week Warrior' },
    { icon: 'star', color: COLORS.primary, earned: state.userProgress.mealsLogged >= 20, name: 'Pro Logger' },
    { icon: 'heart', color: '#EC4899', earned: false, name: 'Health Hero' },
  ];

  const earnedCount = badges.filter(b => b.earned).length;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Header */}
        <Animated.View entering={FadeIn.duration(500)} style={styles.header}>
          <View style={styles.avatarContainer}>
            <View style={styles.avatarGlow} />
            <View style={styles.avatar}>
              <Ionicons name="person" size={40} color={COLORS.primary} />
            </View>
            {state.userProgress.streak > 0 && (
              <View style={styles.streakBadge}>
                <Ionicons name="flame" size={14} color="#FFF" />
                <Text style={styles.streakText}>{state.userProgress.streak}</Text>
              </View>
            )}
          </View>
          
          <Text style={styles.userName}>
            {profile?.name || user?.name || 'Guest User'}
          </Text>
          
          {isDemoMode && (
            <View style={styles.demoBadge}>
              <Ionicons name="flask" size={12} color={COLORS.warning} />
              <Text style={styles.demoText}>Demo Mode</Text>
            </View>
          )}
          
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{state.userProgress.mealsLogged}</Text>
              <Text style={styles.statLabel}>Meals</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{state.userProgress.streak}</Text>
              <Text style={styles.statLabel}>Day Streak</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{earnedCount}</Text>
              <Text style={styles.statLabel}>Badges</Text>
            </View>
          </View>
        </Animated.View>

        {/* Badges Section */}
        <Animated.View entering={FadeInDown.delay(100).duration(500)} style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Achievements</Text>
            <Text style={styles.sectionCount}>{earnedCount}/{badges.length}</Text>
          </View>
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.badgesScroll}
          >
            {badges.map((badge, idx) => (
              <Badge key={idx} {...badge} />
            ))}
          </ScrollView>
        </Animated.View>

        {/* Menu Items */}
        <Animated.View entering={FadeInDown.delay(200).duration(500)} style={styles.menuSection}>
          <MenuItem
            icon="body"
            iconColor={COLORS.primary}
            title="Your Body"
            subtitle="How your metabolism works"
            onPress={() => { Haptics.selectionAsync(); router.push('/body'); }}
            badge="NEW"
          />
          <MenuItem
            icon="medical"
            iconColor={COLORS.accent}
            title="Health Profile"
            subtitle="Insulin settings, diabetes type"
            onPress={() => { Haptics.selectionAsync(); router.push('/health-profile'); }}
          />
          <MenuItem
            icon="pulse"
            iconColor="#00BCD4"
            title="Integrations"
            subtitle="CGM, Apple Health"
            onPress={() => { Haptics.selectionAsync(); router.push('/integrations'); }}
          />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(300).duration(500)} style={styles.menuSection}>
          <MenuItem
            icon="restaurant"
            iconColor={COLORS.warning}
            title="Meal History"
            subtitle="All your logged meals"
            onPress={() => { Haptics.selectionAsync(); router.push('/meal-history'); }}
          />
          <MenuItem
            icon="heart"
            iconColor="#10B981"
            title="Healthspan"
            subtitle="Your metabolic age"
            onPress={() => { Haptics.selectionAsync(); router.push('/healthspan'); }}
          />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(400).duration(500)} style={styles.menuSection}>
          <MenuItem
            icon="settings"
            iconColor={COLORS.textMuted}
            title="Settings"
            subtitle="Account, notifications, data"
            onPress={() => { Haptics.selectionAsync(); router.push('/settings'); }}
          />
          <MenuItem
            icon="shield-checkmark"
            iconColor={COLORS.textMuted}
            title="Admin"
            subtitle="Dashboard (PIN required)"
            onPress={() => { Haptics.selectionAsync(); router.push('/admin'); }}
          />
        </Animated.View>

        {/* Sign Out */}
        <Animated.View entering={FadeInDown.delay(500).duration(500)}>
          <TouchableOpacity style={styles.signOutButton} onPress={handleSignOut}>
            <Ionicons name="log-out-outline" size={20} color={COLORS.error} />
            <Text style={styles.signOutText}>Sign Out</Text>
          </TouchableOpacity>
        </Animated.View>

        {/* App Version */}
        <Text style={styles.version}>SweetSnap v1.0.0</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

// ========================================
// STYLES
// ========================================
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    paddingBottom: 120,
  },

  // Header
  header: {
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 20,
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: 16,
  },
  avatarGlow: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: COLORS.primary,
    opacity: 0.2,
    top: -6,
    left: -6,
  },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: COLORS.primary,
  },
  streakBadge: {
    position: 'absolute',
    bottom: 0,
    right: -4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#FF6B6B',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.background,
  },
  streakText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFF',
  },
  userName: {
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  demoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.warningGlow,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    marginBottom: 16,
  },
  demoText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.warning,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBg,
    borderRadius: RADIUS.xl,
    paddingVertical: 16,
    paddingHorizontal: 24,
    marginTop: 8,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  statLabel: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 32,
    backgroundColor: COLORS.border,
  },

  // Section
  section: {
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  sectionCount: {
    fontSize: 13,
    color: COLORS.textMuted,
  },

  // Badges
  badgesScroll: {
    paddingRight: 20,
    gap: 12,
  },
  badge: {
    alignItems: 'center',
    width: 72,
  },
  badgeLocked: {
    opacity: 0.5,
  },
  badgeIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    borderWidth: 2,
    borderColor: COLORS.border,
  },
  badgeName: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  badgeNameLocked: {
    color: COLORS.textMuted,
  },

  // Menu
  menuSection: {
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBg,
    borderRadius: RADIUS.lg,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  menuIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  menuContent: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  menuSubtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  menuBadge: {
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginRight: 8,
  },
  menuBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: COLORS.primary,
    letterSpacing: 0.5,
  },

  // Sign Out
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    marginHorizontal: 20,
    marginTop: 8,
  },
  signOutText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.error,
  },

  version: {
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 20,
  },
});
