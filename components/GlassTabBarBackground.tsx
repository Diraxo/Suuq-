import { Platform, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme } from '@/theme/ThemeContext';

// Frosted-glass surface for the floating tab bar capsule (fills its parent, which must clip to its own radius).
// iOS: real blur. Android: translucent glass tint, not an opaque fill. Real Android blur needs the screens wrapped in
// expo-blur's BlurTargetView (see FloatingTabBar notes), so it is not enabled here.
export function GlassTabBarBackground() {
  const { isDark } = useTheme();
  const tint = isDark ? 'rgba(15, 23, 42, 0.58)' : 'rgba(255, 255, 255, 0.60)';
  const androidTint = isDark ? 'rgba(15, 23, 42, 0.80)' : 'rgba(255, 255, 255, 0.82)';
  const edge = isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(15, 23, 42, 0.08)';
  const highlight = isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(255, 255, 255, 0.85)';

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {Platform.OS === 'ios' ? (
        <>
          <BlurView intensity={70} tint={isDark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: tint }]} />
        </>
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: androidTint }]} />
      )}
      {/* Soft inner highlight along the top edge gives the glass its lit rim. */}
      <View style={{ position: 'absolute', top: 0, left: 24, right: 24, height: 1, backgroundColor: highlight }} />
      <View style={[StyleSheet.absoluteFill, { borderRadius: 999, borderWidth: StyleSheet.hairlineWidth, borderColor: edge }]} />
    </View>
  );
}
