import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

interface CardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  variant?: 'default' | 'elevated' | 'outlined' | 'gradient';
  delay?: number;
  animated?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  style,
  variant = 'default',
  delay = 0,
  animated = true,
}) => {
  const cardStyle = [
    styles.base,
    variant === 'elevated' && styles.elevated,
    variant === 'outlined' && styles.outlined,
    variant === 'gradient' && styles.gradient,
    style,
  ];

  if (animated) {
    return (
      <Animated.View entering={FadeInDown.delay(delay).duration(400)} style={cardStyle}>
        {children}
      </Animated.View>
    );
  }

  return <View style={cardStyle}>{children}</View>;
};

const styles = StyleSheet.create({
  base: {
    backgroundColor: '#12121A',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#1A1A2E',
  },
  elevated: {
    backgroundColor: '#1A1A2E',
    borderColor: '#2A2A4E',
    shadowColor: '#6C63FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  outlined: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: '#2A2A4E',
  },
  gradient: {
    backgroundColor: '#1A1A2E',
    borderColor: '#6C63FF33',
  },
});

export default Card;
