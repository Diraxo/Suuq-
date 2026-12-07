import React, { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Easing, Image, LayoutChangeEvent, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme/ThemeContext';

const { width: SCREEN_W } = Dimensions.get('window');

// One light sweep per second and a half, shared by every block so the whole screen shimmers in step.
function useSweep() {
  const sweep = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(sweep, { toValue: 1, duration: 1500, easing: Easing.inOut(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [sweep]);
  return sweep;
}

function Block({ sweep, width = '100%', height, radius, style, children }: { sweep: Animated.Value; width?: number | `${number}%`; height: number; radius: number; style?: ViewStyle; children?: React.ReactNode }) {
  const { colors, isDark } = useTheme();
  const [w, setW] = useState(SCREEN_W);
  const shine = isDark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.65)';
  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}
      style={[{ width, height, borderRadius: radius, backgroundColor: colors.skeleton, overflow: 'hidden' }, style]}
    >
      <Animated.View
        pointerEvents="none"
        style={{ ...absoluteFill, width: w * 0.6, transform: [{ translateX: sweep.interpolate({ inputRange: [0, 1], outputRange: [-w * 0.6, w] }) }] }}
      >
        <LinearGradient colors={['transparent', shine, 'transparent']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ flex: 1 }} />
      </Animated.View>
      {children}
    </View>
  );
}

const absoluteFill = { position: 'absolute' as const, top: 0, bottom: 0, left: 0 };

/**
 * The loading screen of a listing: the same shapes as the real page (photo, price, title, thumbnails, tags, seller card),
 * a soft light sweep over every shape, and the SUUQEEYE mark breathing in the middle of the photo.
 */
export function ListingSkeleton() {
  const { t } = useTranslation();
  const { spacing, radius, colors } = useTheme();
  const sweep = useSweep();
  const breathe = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(breathe, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [breathe]);

  return (
    <View accessibilityRole="progressbar" accessibilityLabel={t('common.loading')} style={{ gap: spacing.md }}>
      <Block sweep={sweep} height={SCREEN_W} radius={0}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View
            style={{
              opacity: breathe.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }),
              transform: [{ scale: breathe.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.04] }) }],
              shadowColor: colors.primary,
              shadowOpacity: 0.35,
              shadowRadius: 18,
              shadowOffset: { width: 0, height: 6 },
              elevation: 6,
              borderRadius: 18,
            }}
          >
            <Image source={require('@/assets/images/fursad-icon.png')} style={{ width: 68, height: 68, borderRadius: 18 }} />
          </Animated.View>
        </View>
      </Block>

      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: spacing.sm }}>
        {[0, 1, 2, 3, 4].map((i) => (
          <Block key={i} sweep={sweep} width={56} height={56} radius={radius.sm} />
        ))}
      </View>

      <View style={{ paddingHorizontal: spacing.md, gap: spacing.sm }}>
        <Block sweep={sweep} width="42%" height={30} radius={8} />
        <Block sweep={sweep} width="86%" height={20} radius={6} />
        <Block sweep={sweep} width="58%" height={14} radius={6} />
        <View style={{ flexDirection: 'row', gap: 8, marginTop: spacing.xs }}>
          <Block sweep={sweep} width={84} height={28} radius={14} />
          <Block sweep={sweep} width={104} height={28} radius={14} />
          <Block sweep={sweep} width={72} height={28} radius={14} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: spacing.sm }}>
          <Block sweep={sweep} width={48} height={48} radius={24} />
          <View style={{ flex: 1, gap: 8 }}>
            <Block sweep={sweep} width="45%" height={16} radius={6} />
            <Block sweep={sweep} width="30%" height={12} radius={6} />
          </View>
        </View>
        <Block sweep={sweep} height={14} radius={6} style={{ marginTop: spacing.sm }} />
        <Block sweep={sweep} width="92%" height={14} radius={6} />
        <Block sweep={sweep} width="70%" height={14} radius={6} />
      </View>
    </View>
  );
}
