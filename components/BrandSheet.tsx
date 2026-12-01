import { ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/Text';
import { useTheme } from '@/theme/ThemeContext';

/** Quiet secondary action under the primary button (a full-width, easy-to-hit text button). */
export function SheetTextButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => ({ height: 46, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Text variant="bodyMedium" color="secondary">
        {label}
      </Text>
    </Pressable>
  );
}

type Props = {
  visible: boolean;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  message?: string | null;
  /** Shown in place of the icon (e.g. a spinner while working). */
  hero?: ReactNode;
  /** Extra content between the message and the actions. */
  children?: ReactNode;
  /** The buttons. */
  actions?: ReactNode;
  /** When false the sheet cannot be swiped/tapped/back-pressed away: the user must use an action. */
  dismissible?: boolean;
  onDismiss?: () => void;
  dismissLabel?: string;
};

// The app's branded bottom sheet for permission and "pick a place" prompts. A real modal layer, so it is
// always in front of the feed (never a card the user has to scroll up to find). Themed for light and dark.
export function BrandSheet({ visible, icon, title, message, hero, children, actions, dismissible = true, onDismiss, dismissLabel }: Props) {
  const { colors, spacing, radius, shadow } = useTheme();
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(visible);
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setMounted(true);
      Animated.timing(progress, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    } else {
      Animated.timing(progress, { toValue: 0, duration: 180, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
  }, [visible, progress]);

  // Gentle float on the icon (a few pixels up and down, slow ease) so the sheet feels alive.
  const float = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!mounted) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(float, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(float, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [mounted, float]);

  if (!mounted) return null;
  const floatY = float.interpolate({ inputRange: [0, 1], outputRange: [2, -5] });

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [420, 0] });
  const close = dismissible ? onDismiss : undefined;

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={close ?? (() => {})}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay, opacity: progress }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={close} disabled={!close} accessibilityRole="button" accessibilityLabel={dismissLabel} />
        </Animated.View>

        <Animated.View
          style={[
            {
              backgroundColor: colors.surfaceElevated,
              borderTopLeftRadius: radius.xl,
              borderTopRightRadius: radius.xl,
              borderWidth: Platform.OS === 'web' ? 0 : StyleSheet.hairlineWidth,
              borderBottomWidth: 0,
              borderColor: colors.border,
              paddingTop: spacing.sm,
              paddingHorizontal: spacing.lg,
              paddingBottom: Math.max(insets.bottom, spacing.md) + spacing.sm,
              transform: [{ translateY }],
            },
            shadow.md,
          ]}
        >
          {dismissible ? (
            <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: spacing.md }} />
          ) : (
            <View style={{ height: spacing.md }} />
          )}

          {dismissible && onDismiss && (
            <Pressable
              onPress={onDismiss}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={dismissLabel}
              style={{ position: 'absolute', top: spacing.md, right: spacing.md, width: 32, height: 32, borderRadius: 16, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}
            >
              <Ionicons name="close" size={18} color={colors.textMuted} />
            </Pressable>
          )}

          <View style={{ alignItems: 'center' }}>
            {/* Layered halo: soft outer ring, tinted inner ring, solid brand disc. */}
            <View style={{ width: 104, height: 104, borderRadius: 52, backgroundColor: colors.primary + '14', alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: colors.primary + '26', alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
                  {hero ?? (
                    <Animated.View style={{ transform: [{ translateY: floatY }] }}>
                      <Ionicons name={icon} size={28} color={colors.primaryText} />
                    </Animated.View>
                  )}
                </View>
              </View>
            </View>

            <Text variant="h2" align="center" style={{ marginTop: spacing.md }}>
              {title}
            </Text>
            {!!message && (
              <Text variant="body" color="secondary" align="center" style={{ marginTop: spacing.xs, maxWidth: 420 }}>
                {message}
              </Text>
            )}
            {children}
          </View>

          {actions && <View style={{ marginTop: spacing.lg, gap: spacing.xs }}>{actions}</View>}
        </Animated.View>
      </View>
    </Modal>
  );
}
