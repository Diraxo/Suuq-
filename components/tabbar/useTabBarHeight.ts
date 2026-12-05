import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tabBarOccupiedHeight } from './geometry';

/**
 * Space the floating tab bar takes from the bottom screen edge, for list/scroll bottom padding.
 * Computed from the safe-area insets (public API) with the same formula FloatingTabBar lays itself out with,
 * so it does not depend on react-navigation internals bundled inside expo-router.
 */
export function useTabBarHeight(): number {
  return tabBarOccupiedHeight(useSafeAreaInsets().bottom);
}
