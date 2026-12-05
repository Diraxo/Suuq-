import { useCallback, useEffect, useRef, useState, type ComponentProps } from 'react';
import { Keyboard, LayoutChangeEvent, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  interpolateColor,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { CommonActions } from 'expo-router/react-navigation';
import { useTranslation } from 'react-i18next';
import { useChatUnreadStore } from '@/store/chatUnread';
import { useTheme } from '@/theme/ThemeContext';
import { GlassTabBarBackground } from '@/components/GlassTabBarBackground';
import { BAR_HEIGHT, BAR_RADIUS, BAR_SIDE_MARGIN, SELL_RAISE, SELL_SIZE, barBottomGap } from './geometry';

// Floating glass capsule tab bar. It only replaces the visuals: tab names, listeners (auth guards, Home refresh),
// and tabBarHideOnKeyboard still come from the Tabs config in app/(tabs)/_layout.tsx; screens pad by useTabBarHeight().
// The route named `centerRoute` renders as the raised Sell button.

const SPRING = { damping: 24, stiffness: 340, mass: 0.7, reduceMotion: ReduceMotion.System };
const FADE = { duration: 180, reduceMotion: ReduceMotion.System };
const PRESS = { duration: 90, reduceMotion: ReduceMotion.System };
const INDICATOR_INSET = 6;
const INDICATOR_HEIGHT = 48;

// Public Tabs API type, so we don't import expo-router's internal react-navigation copy.
type BottomTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

type Props = BottomTabBarProps & {
  /** Route that renders as the raised center action instead of a normal tab. */
  centerRoute?: string;
  /** Optional per-route overlay (e.g. the unread badge), placed over the icon. */
  badges?: Record<string, React.ReactNode>;
};

function tap(heavier: boolean) {
  Haptics.impactAsync(heavier ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

function useKeyboardShown() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setShown(true));
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setShown(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return shown;
}

export function FloatingTabBar({ state, descriptors, navigation, centerRoute, badges }: Props) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const unread = useChatUnreadStore((s) => s.count);
  const keyboardShown = useKeyboardShown();

  const focusedOptions = descriptors[state.routes[state.index].key].options;
  const hidden = keyboardShown && !!focusedOptions.tabBarHideOnKeyboard;

  const gap = barBottomGap(insets.bottom);

  // Slide the whole bar away while the keyboard is up on screens that ask for it (Search).
  const away = useSharedValue(0);
  useEffect(() => {
    away.value = withTiming(hidden ? 1 : 0, { duration: 200, reduceMotion: ReduceMotion.System });
  }, [hidden, away]);
  const slideStyle = useAnimatedStyle(() => ({
    opacity: 1 - away.value,
    transform: [{ translateY: away.value * (BAR_HEIGHT + gap + SELL_RAISE + 24) }],
  }));

  // Active indicator: a pill that springs to the focused slot. First layout snaps into place (no fly-in).
  const [barWidth, setBarWidth] = useState(0);
  // Routes hidden with `href: null` get display:none from expo-router; they must not take a slot.
  const visible = state.routes
    .map((route, routeIndex) => ({ route, routeIndex }))
    .filter(({ route }) => (descriptors[route.key].options.tabBarItemStyle as { display?: string } | undefined)?.display !== 'none');
  const count = visible.length;
  const slotIndex = Math.max(0, visible.findIndex(({ routeIndex }) => routeIndex === state.index));
  const slotW = barWidth > 0 ? barWidth / count : 0;
  const indicatorX = useSharedValue(0);
  const indicatorOn = useSharedValue(0);
  const placed = useRef(false);
  const focusedIsCenter = state.routes[state.index].name === centerRoute;
  useEffect(() => {
    if (slotW === 0) return;
    const x = slotIndex * slotW + INDICATOR_INSET;
    if (!placed.current) {
      placed.current = true;
      indicatorX.value = x;
    } else {
      indicatorX.value = withSpring(x, SPRING);
    }
    indicatorOn.value = withTiming(focusedIsCenter ? 0 : 1, FADE);
  }, [slotIndex, slotW, focusedIsCenter, indicatorX, indicatorOn]);
  const indicatorStyle = useAnimatedStyle(() => ({
    opacity: indicatorOn.value,
    transform: [{ translateX: indicatorX.value }],
  }));

  const onBarLayout = useCallback((e: LayoutChangeEvent) => setBarWidth(e.nativeEvent.layout.width), []);

  const activeFill = isDark ? 'rgba(124, 130, 240, 0.22)' : 'rgba(79, 70, 229, 0.12)';
  const shadowStyle =
    Platform.OS === 'ios'
      ? { shadowColor: '#0F172A', shadowOffset: { width: 0, height: 8 }, shadowOpacity: isDark ? 0.45 : 0.16, shadowRadius: 20 }
      : { elevation: 10, shadowColor: '#0F172A' };

  return (
    <Animated.View
      pointerEvents={hidden ? 'none' : 'box-none'}
      style={[styles.wrap, { paddingBottom: gap, paddingHorizontal: BAR_SIDE_MARGIN }, slideStyle]}
    >
      {/* The stage is as tall as the raised Sell button so every touch target lies inside its parent's bounds (Android won't hit-test outside). */}
      <View style={styles.stage} pointerEvents="box-none">
        <View
          onLayout={onBarLayout}
          pointerEvents="none"
          style={[styles.capsule, shadowStyle, { backgroundColor: isDark ? 'rgba(15,23,42,0.5)' : 'rgba(255,255,255,0.5)' }]}
        >
          <View style={styles.clip}>
            <GlassTabBarBackground />
          </View>
        </View>
        {slotW > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.indicator,
              { width: slotW - INDICATOR_INSET * 2, backgroundColor: activeFill },
              indicatorStyle,
            ]}
          />
        )}
        <View style={styles.row} accessibilityRole="tablist">
          {visible.map(({ route, routeIndex }) => {
            const { options } = descriptors[route.key];
            const focused = state.index === routeIndex;
            const label = typeof options.tabBarLabel === 'string' ? options.tabBarLabel : options.title ?? route.name;
            const isCenter = route.name === centerRoute;

            const onPress = () => {
              tap(isCenter);
              const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) {
                navigation.dispatch({ ...CommonActions.navigate({ name: route.name, params: route.params, merge: true }), target: state.key });
              }
            };
            const onLongPress = () => navigation.emit({ type: 'tabLongPress', target: route.key });

            const common = {
              label,
              focused,
              onPress,
              onLongPress,
              accessibilityLabel: options.tabBarAccessibilityLabel ?? label,
              testID: options.tabBarButtonTestID,
            };
            const a11yLabel = route.name === 'chats' && unread > 0 ? t('nav.chatsUnread', { count: unread }) : common.accessibilityLabel;
            if (isCenter) {
              return <SellItem key={route.key} {...common} />;
            }
            const renderIcon = options.tabBarIcon;
            return (
              <TabItem
                key={route.key}
                {...common}
                accessibilityLabel={a11yLabel}
                inactiveIcon={renderIcon?.({ focused: false, color: colors.textMuted, size: 24 })}
                activeIcon={renderIcon?.({ focused: true, color: colors.primary, size: 24 })}
                badge={badges?.[route.name]}
              />
            );
          })}
        </View>
      </View>
    </Animated.View>
  );
}

type ItemProps = {
  label: string;
  focused: boolean;
  onPress: () => void;
  onLongPress: () => void;
  accessibilityLabel: string;
  testID?: string;
};

function TabItem({
  label,
  focused,
  onPress,
  onLongPress,
  accessibilityLabel,
  testID,
  inactiveIcon,
  activeIcon,
  badge,
}: ItemProps & { inactiveIcon: React.ReactNode; activeIcon: React.ReactNode; badge?: React.ReactNode }) {
  const { colors } = useTheme();
  const progress = useSharedValue(focused ? 1 : 0);
  const pressed = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(focused ? 1 : 0, FADE);
  }, [focused, progress]);

  const iconWrap = useAnimatedStyle(() => ({
    transform: [{ scale: (1 + 0.1 * progress.value) * (1 - 0.08 * pressed.value) }],
  }));
  const outlineStyle = useAnimatedStyle(() => ({ opacity: 1 - progress.value }));
  const filledStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const labelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(progress.value, [0, 1], [colors.textMuted, colors.primary]),
  }));

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => (pressed.value = withTiming(1, PRESS))}
      onPressOut={() => (pressed.value = withTiming(0, PRESS))}
      style={styles.slot}
    >
      <Animated.View style={iconWrap}>
        <View style={styles.iconBox}>
          <Animated.View style={[StyleSheet.absoluteFill, styles.center, outlineStyle]}>{inactiveIcon}</Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, styles.center, filledStyle]}>{activeIcon}</Animated.View>
          {badge}
        </View>
      </Animated.View>
      <Animated.Text numberOfLines={1} style={[styles.label, labelStyle]} allowFontScaling={false}>
        {label}
      </Animated.Text>
    </Pressable>
  );
}

function SellItem({ label, focused, onPress, onLongPress, accessibilityLabel, testID }: ItemProps) {
  const { colors } = useTheme();
  const pressed = useSharedValue(0);
  const buttonStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.1 * pressed.value }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => (pressed.value = withSpring(1, SPRING))}
      onPressOut={() => (pressed.value = withSpring(0, SPRING))}
      style={styles.sellSlot}
    >
      <Animated.View
        style={[
          styles.sellButton,
          { backgroundColor: colors.primary, shadowColor: colors.primary },
          buttonStyle,
        ]}
      >
        <Ionicons name="add" size={30} color="#FFFFFF" />
      </Animated.View>
      <Animated.Text numberOfLines={1} style={[styles.label, styles.sellLabel, { color: colors.primary }]} allowFontScaling={false}>
        {label}
      </Animated.Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  stage: { height: BAR_HEIGHT + SELL_RAISE },
  capsule: { position: 'absolute', left: 0, right: 0, bottom: 0, height: BAR_HEIGHT, borderRadius: BAR_RADIUS },
  clip: { ...StyleSheet.absoluteFill, borderRadius: BAR_RADIUS, overflow: 'hidden' },
  indicator: {
    position: 'absolute',
    left: 0,
    top: SELL_RAISE + (BAR_HEIGHT - INDICATOR_HEIGHT) / 2,
    height: INDICATOR_HEIGHT,
    borderRadius: INDICATOR_HEIGHT / 2,
  },
  row: { ...StyleSheet.absoluteFill, flexDirection: 'row', alignItems: 'flex-end' },
  slot: { flex: 1, height: BAR_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  sellSlot: { flex: 1, height: BAR_HEIGHT + SELL_RAISE, alignItems: 'center' },
  iconBox: { width: 28, height: 26, marginBottom: 3 },
  center: { alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 11, lineHeight: 13, fontWeight: '600', maxWidth: '100%' },
  sellLabel: { position: 'absolute', bottom: 12 },
  sellButton: {
    position: 'absolute',
    top: 0,
    width: SELL_SIZE,
    height: SELL_SIZE,
    borderRadius: SELL_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
  },
});
