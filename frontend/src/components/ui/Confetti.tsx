import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  withSequence,
  runOnJS,
  Easing,
} from 'react-native-reanimated';

const { width, height } = Dimensions.get('window');
const CONFETTI_COUNT = 50;

interface ConfettiPiece {
  x: number;
  delay: number;
  color: string;
  rotation: number;
  size: number;
}

const COLORS = ['#6C63FF', '#FF9800', '#4CAF50', '#F44336', '#9C88FF', '#00BCD4', '#FFEB3B'];

const ConfettiPieceComponent = ({ piece, onComplete }: { piece: ConfettiPiece; onComplete?: () => void }) => {
  const translateY = useSharedValue(-50);
  const translateX = useSharedValue(piece.x);
  const rotate = useSharedValue(0);
  const opacity = useSharedValue(1);
  const scale = useSharedValue(0);

  useEffect(() => {
    // Entry animation
    scale.value = withDelay(
      piece.delay,
      withTiming(1, { duration: 200, easing: Easing.out(Easing.back) })
    );

    // Fall animation
    translateY.value = withDelay(
      piece.delay,
      withTiming(height + 100, { duration: 2500 + Math.random() * 1000, easing: Easing.in(Easing.quad) })
    );

    // Horizontal drift
    translateX.value = withDelay(
      piece.delay,
      withSequence(
        withTiming(piece.x + (Math.random() - 0.5) * 100, { duration: 800 }),
        withTiming(piece.x + (Math.random() - 0.5) * 150, { duration: 800 }),
        withTiming(piece.x + (Math.random() - 0.5) * 200, { duration: 1200 })
      )
    );

    // Rotation
    rotate.value = withDelay(
      piece.delay,
      withTiming(piece.rotation + 720 * (Math.random() > 0.5 ? 1 : -1), { duration: 2500 })
    );

    // Fade out
    opacity.value = withDelay(
      piece.delay + 2000,
      withTiming(0, { duration: 500 })
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { rotate: `${rotate.value}deg` },
      { scale: scale.value },
    ],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        styles.confettiPiece,
        animatedStyle,
        {
          backgroundColor: piece.color,
          width: piece.size,
          height: piece.size * 0.6,
          borderRadius: piece.size / 4,
        },
      ]}
    />
  );
};

interface ConfettiProps {
  active: boolean;
  onComplete?: () => void;
}

export const Confetti: React.FC<ConfettiProps> = ({ active, onComplete }) => {
  const pieces = useRef<ConfettiPiece[]>([]);

  useEffect(() => {
    if (active) {
      pieces.current = Array.from({ length: CONFETTI_COUNT }, (_, i) => ({
        x: Math.random() * width,
        delay: Math.random() * 300,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        rotation: Math.random() * 360,
        size: 8 + Math.random() * 8,
      }));

      // Trigger completion callback after animation
      if (onComplete) {
        setTimeout(onComplete, 3500);
      }
    }
  }, [active]);

  if (!active) return null;

  return (
    <View style={styles.container} pointerEvents="none">
      {pieces.current.map((piece, index) => (
        <ConfettiPieceComponent key={index} piece={piece} />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1000,
  },
  confettiPiece: {
    position: 'absolute',
    top: 0,
  },
});

export default Confetti;
