import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface BadgeProps {
  text: string;
  icon?: string;
  color?: string;
  variant?: 'filled' | 'outline' | 'subtle';
  size?: 'small' | 'medium';
  style?: ViewStyle;
}

export const Badge: React.FC<BadgeProps> = ({
  text,
  icon,
  color = '#6C63FF',
  variant = 'subtle',
  size = 'small',
  style,
}) => {
  const getBackgroundColor = () => {
    switch (variant) {
      case 'filled':
        return color;
      case 'outline':
        return 'transparent';
      default:
        return `${color}20`;
    }
  };

  const getTextColor = () => {
    switch (variant) {
      case 'filled':
        return '#FFF';
      default:
        return color;
    }
  };

  const getBorderStyle = () => {
    if (variant === 'outline') {
      return { borderWidth: 1, borderColor: color };
    }
    return {};
  };

  return (
    <View
      style={[
        styles.container,
        size === 'medium' && styles.containerMedium,
        { backgroundColor: getBackgroundColor() },
        getBorderStyle(),
        style,
      ]}
    >
      {icon && (
        <Ionicons
          name={icon as any}
          size={size === 'medium' ? 14 : 12}
          color={getTextColor()}
          style={styles.icon}
        />
      )}
      <Text
        style={[
          styles.text,
          size === 'medium' && styles.textMedium,
          { color: getTextColor() },
        ]}
      >
        {text}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  containerMedium: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
  },
  icon: {
    marginRight: 4,
  },
  text: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  textMedium: {
    fontSize: 12,
  },
});

export default Badge;
