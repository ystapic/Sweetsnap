import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn } from 'react-native-reanimated';

interface HeaderProps {
  greeting?: string;
  title: string;
  showProfile?: boolean;
  showBack?: boolean;
  onProfilePress?: () => void;
  rightIcon?: string;
  onRightPress?: () => void;
  style?: ViewStyle;
}

export const Header: React.FC<HeaderProps> = ({
  greeting,
  title,
  showProfile = true,
  showBack = false,
  onProfilePress,
  rightIcon,
  onRightPress,
  style,
}) => {
  const router = useRouter();

  const handleProfilePress = () => {
    Haptics.selectionAsync();
    if (onProfilePress) {
      onProfilePress();
    } else {
      router.push('/(tabs)/profile');
    }
  };

  const handleBackPress = () => {
    Haptics.selectionAsync();
    router.back();
  };

  return (
    <Animated.View entering={FadeIn} style={[styles.container, style]}>
      <View style={styles.leftSection}>
        {showBack && (
          <TouchableOpacity style={styles.backButton} onPress={handleBackPress}>
            <Ionicons name="arrow-back" size={24} color="#FFF" />
          </TouchableOpacity>
        )}
        <View>
          {greeting && <Text style={styles.greeting}>{greeting}</Text>}
          <Text style={styles.title}>{title}</Text>
        </View>
      </View>
      <View style={styles.rightSection}>
        {rightIcon && onRightPress && (
          <TouchableOpacity style={styles.iconButton} onPress={onRightPress}>
            <Ionicons name={rightIcon as any} size={22} color="#888" />
          </TouchableOpacity>
        )}
        {showProfile && (
          <TouchableOpacity style={styles.profileButton} onPress={handleProfilePress}>
            <View style={styles.avatarCircle}>
              <Ionicons name="person" size={18} color="#6C63FF" />
            </View>
          </TouchableOpacity>
        )}
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1A1A2E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  greeting: {
    fontSize: 12,
    color: '#888',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFF',
    letterSpacing: -0.5,
    marginTop: 2,
  },
  rightSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1A1A2E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileButton: {},
  avatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(108, 99, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#6C63FF',
  },
});

export default Header;
