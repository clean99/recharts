import { createSelector } from 'reselect';
import type { RechartsRootState } from '../store';
import type { NormalizedStackId } from '../../util/ChartUtils';
import type { BarSettings } from '../types/BarSettings';
import type { BarRectangleItem } from '../../cartesian/Bar';
import type { IsOffScreen, OffScreenBox } from '../../animation/zoomAnimationRegistry';
import { selectChartLayout } from '../../context/chartLayoutContext';
import { selectUnfilteredCartesianItems } from './axisSelectors';
import type { CartesianGraphicalItemSettings } from '../graphicalItemsSlice';
import { selectBarRectangles } from './barSelectors';

const pickStackId = (state: RechartsRootState, stackId: NormalizedStackId): NormalizedStackId => stackId;

const pickIsPanorama = (state: RechartsRootState, stackId: NormalizedStackId, isPanorama: boolean): boolean =>
  isPanorama;

const pickIsOffScreen = (
  _state: RechartsRootState,
  _stackId: NormalizedStackId,
  _isPanorama: boolean,
  isOffScreen: IsOffScreen,
): IsOffScreen => isOffScreen;

export const selectAllBarsInStack: (
  state: RechartsRootState,
  stackId: NormalizedStackId,
  isPanorama: boolean,
) => ReadonlyArray<BarSettings> = createSelector(
  [pickStackId, selectUnfilteredCartesianItems, pickIsPanorama],
  (
    stackId: NormalizedStackId,
    allItems: ReadonlyArray<CartesianGraphicalItemSettings>,
    isPanorama: boolean,
  ): ReadonlyArray<BarSettings> => {
    return allItems
      .filter(i => i.type === 'bar')
      .filter(i => i.stackId === stackId)
      .filter(i => i.isPanorama === isPanorama)
      .filter(i => !i.hide);
  },
);

const selectAllBarIdsInStack = createSelector([selectAllBarsInStack], allBars => {
  return allBars.map(bar => bar.id);
});

export type BarStackItem = {
  x: number;
  y: number;
  width: number;
  height: number;
};

/**
 * Takes two rectangles and returns a new rectangle that encompasses both.
 * It takes the minimum x and y, and the maximum width and height.
 * It handles overlapping rectangles, and rectangles with a gap between them.
 * @param rect1
 * @param rect2
 */
export const expandRectangle = (
  rect1: BarStackItem | undefined,
  rect2: BarStackItem | undefined,
): BarStackItem | undefined => {
  const first = rect1 ?? rect2;
  if (!first) {
    return undefined;
  }
  // A lone rectangle goes through the same normalization, so that negative values do not keep a negative height
  const second = rect2 ?? first;
  const x = Math.min(first.x, first.x + first.width, second.x, second.x + second.width);
  const y = Math.min(first.y, first.y + first.height, second.y, second.y + second.height);
  const maxX = Math.max(first.x, first.x + first.width, second.x, second.x + second.width);
  const maxY = Math.max(first.y, first.y + first.height, second.y, second.y + second.height);
  const width = maxX - x;
  const height = maxY - y;
  return { x, y, width, height };
};

const combineStackRects: (
  state: RechartsRootState,
  stackId: NormalizedStackId,
  isPanorama: boolean,
) => ReadonlyArray<BarStackItem | undefined> = (state, stackId, isPanorama) => {
  const allBarIds = selectAllBarIdsInStack(state, stackId, isPanorama);
  const stackRects: Array<BarStackItem | undefined> = [];
  allBarIds.forEach(barId => {
    const rectangles = selectBarRectangles(state, barId, isPanorama, undefined);
    rectangles?.forEach(rect => {
      const rectIndex = rect.originalDataIndex;
      stackRects[rectIndex] = expandRectangle(stackRects[rectIndex], rect);
    });
  });
  return stackRects;
};

export const selectStackRects: (
  state: RechartsRootState,
  stackId: NormalizedStackId,
  isPanorama: boolean,
) => ReadonlyArray<BarStackItem | undefined> = createSelector(
  [state => state, pickStackId, pickIsPanorama],
  combineStackRects,
);

/**
 * The stack rectangles that still need a clip path while the chart is zoomed. A rectangle is kept when at
 * least one bar in the stack draws at that data index, tested with the same box, styles and shapes that Bar
 * passes to the off-screen check. `isOffScreen` is the function of the chart's zoom.
 */
const combineStackClipPathRects = (
  state: RechartsRootState,
  stackId: NormalizedStackId,
  isPanorama: boolean,
  isOffScreen: IsOffScreen,
): ReadonlyArray<BarStackItem | undefined> => {
  const stackRects = selectStackRects(state, stackId, isPanorama);
  if (stackRects.length === 0) {
    return stackRects;
  }
  const layout = selectChartLayout(state);
  const kept: boolean[] = [];
  selectAllBarsInStack(state, stackId, isPanorama).forEach(bar => {
    const rectangles = selectBarRectangles(state, bar.id, isPanorama, undefined);
    if (rectangles == null) {
      return;
    }
    const options = state.barOffScreen[bar.id];
    const barStyles = {
      transform: options?.transform,
      style: options?.style,
      strokeWidth: bar.strokeWidth,
    };
    rectangles.forEach(rect => {
      const index = rect.originalDataIndex;
      if (kept[index]) {
        return;
      }
      /*
       * Bar merges the Cell props into the rectangle with Object.assign and passes the result to the
       * off-screen check as it is, numeric strings and null included. Merge them the same way here;
       * Object.assign also keeps the rectangle type without a type assertion.
       */
      const cellProps = options?.cellProps?.[index];
      // eslint-disable-next-line prefer-object-spread
      const entry: BarRectangleItem = cellProps == null ? rect : Object.assign({}, rect, cellProps);
      const styles = [barStyles, entry];
      const box: OffScreenBox =
        layout === 'vertical'
          ? { y: entry.y, height: entry.height, styles }
          : { x: entry.x, width: entry.width, styles };
      if (!isOffScreen(box, options?.shape, options?.activeBar)) {
        kept[index] = true;
      }
    });
  });
  return stackRects.map((rect, index) => (kept[index] ? rect : undefined));
};

export const selectStackClipPathRects: (
  state: RechartsRootState,
  stackId: NormalizedStackId,
  isPanorama: boolean,
  isOffScreen: IsOffScreen,
) => ReadonlyArray<BarStackItem | undefined> = createSelector(
  [state => state, pickStackId, pickIsPanorama, pickIsOffScreen],
  combineStackClipPathRects,
);

/** Complete non-negative number with an optional px suffix. Other units are rejected. */
const PIXEL_STROKE_WIDTH = /^\+?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?(?:px)?$/i;

const parseStrokeWidth = (strokeWidth: number | string | undefined): number => {
  if (typeof strokeWidth === 'string') {
    const trimmed = strokeWidth.trim();
    if (!PIXEL_STROKE_WIDTH.test(trimmed)) {
      return 0;
    }
    // '1e400' matches but overflows to Infinity
    const parsed = parseFloat(trimmed);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if (strokeWidth == null || !Number.isFinite(strokeWidth) || strokeWidth < 0) {
    return 0;
  }
  return strokeWidth;
};

export const combineMaxStrokeWidthOfStack = (allBars: ReadonlyArray<Pick<BarSettings, 'strokeWidth'>>): number =>
  allBars.reduce(
    (max: number, bar: Pick<BarSettings, 'strokeWidth'>) => Math.max(max, parseStrokeWidth(bar.strokeWidth)),
    0,
  );

/**
 * Selects the largest strokeWidth of all bars in the stack.
 * The stack clip path grows by half of this value in every direction.
 */
export const selectMaxStrokeWidthOfStack: (
  state: RechartsRootState,
  stackId: NormalizedStackId,
  isPanorama: boolean,
) => number = createSelector([selectAllBarsInStack], combineMaxStrokeWidthOfStack);

/**
 * Grows the rectangle by the given amount in every direction.
 * Rectangles with negative width or height (stackOffset="sign") are normalized
 * so that the returned rectangle always has non-negative dimensions.
 */
export const inflateRectangle = (rect: BarStackItem, inflation: number): BarStackItem => {
  if (inflation === 0) {
    return rect;
  }
  return {
    x: Math.min(rect.x, rect.x + rect.width) - inflation,
    y: Math.min(rect.y, rect.y + rect.height) - inflation,
    width: Math.abs(rect.width) + 2 * inflation,
    height: Math.abs(rect.height) + 2 * inflation,
  };
};
