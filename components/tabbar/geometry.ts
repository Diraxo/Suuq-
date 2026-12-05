// Shared measurements for the floating tab bar. Screens never read these directly: they use
// useTabBarHeight() (same formula as FloatingTabBar) so lists pad past the bar.
export const BAR_HEIGHT = 64;
export const BAR_SIDE_MARGIN = 16;
export const BAR_RADIUS = BAR_HEIGHT / 2;
export const SELL_SIZE = 52;
export const SELL_RAISE = 14;

/** Gap between the bar and the bottom screen edge: hugs the home indicator without floating too high. */
export function barBottomGap(insetBottom: number): number {
  return Math.max(insetBottom - 6, 12);
}

/** Height the bar occupies from the bottom screen edge (plus a little breathing room), reported as the tab bar height. */
export function tabBarOccupiedHeight(insetBottom: number): number {
  return BAR_HEIGHT + barBottomGap(insetBottom) + 8;
}
