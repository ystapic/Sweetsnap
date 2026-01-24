import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface MetricRowProps {
  icon?: string;
  iconColor?: string;
  label: string;
  value: string | number;
  unit?: string;
  trend?: 'up' | 'down' | 'stable';
  trendColor?: string;
  style?: ViewStyle;
  size?: 'small' | 'medium' | 'large';
}

export const MetricRow: React.FC<MetricRowProps> = ({
  icon,
  iconColor = '#6C63FF',
  label,
  value,
  unit,
  trend,
  trendColor,
  style,
  size = 'medium',
}) => {
  const getTrendIcon = () => {
    switch (trend) {
      case 'up': return 'arrow-up';
      case 'down': return 'arrow-down';
      default: return 'remove';
    }
  };

  const getTrendColor = () => {
    if (trendColor) return trendColor;
    switch (trend) {
      case 'up': return '#F44336';
      case 'down': return '#4CAF50';
      default: return '#888';
    }
  };

  return (
    <View style={[styles.container, style]}>
      {icon && (
        <View style={[styles.iconContainer, { backgroundColor: `${iconColor}20` }]}>
          <Ionicons name={icon as any} size={size === 'large' ? 22 : 18} color={iconColor} />
        </View>
      )}
      <View style={styles.content}>
        <Text style={[styles.label, size === 'large' && styles.labelLarge]}>{label}</Text>
        <View style={styles.valueRow}>
          <Text style={[styles.value, size === 'large' && styles.valueLarge]}>{value}</Text>
          {unit && <Text style={styles.unit}>{unit}</Text>}
          {trend && (
            <View style={[styles.trendBadge, { backgroundColor: `${getTrendColor()}20` }]}>
              <Ionicons name={getTrendIcon() as any} size={12} color={getTrendColor()} />
            </View>
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
  },
  label: {
    fontSize: 12,
    color: '#888',
    fontWeight: '500',
    marginBottom: 2,
  },
  labelLarge: {
    fontSize: 14,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  value: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFF',
  },
  valueLarge: {
    fontSize: 24,
  },
  unit: {
    fontSize: 12,
    color: '#888',
  },
  trendBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
});

export default MetricRow;
