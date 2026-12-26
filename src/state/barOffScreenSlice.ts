import { createSlice, PayloadAction, Reducer } from '@reduxjs/toolkit';
import type { CSSProperties } from 'react';
import type { ActiveShape } from '../util/types';
import type { BarShapeProps } from '../cartesian/Bar';
import type { Props as CellProps } from '../component/Cell';
import type { GraphicalItemId } from './graphicalItemsSlice';
import { castDraft } from './castDraft';

/**
 * Options of a bar that can draw outside of its rectangle. BarStack passes them to the zoom off-screen
 * check together with the bar rectangle, so that it keeps the clip path of every bar that is still drawn.
 *
 * They are stored separately from the graphical item settings so that changing an option, such as a
 * color in `style`, does not replace the settings and restart the bar animation.
 */
export type BarOffScreenOptions = {
  /**
   * The `shape` option when it is not the default rectangle.
   */
  shape?: ActiveShape<BarShapeProps, SVGPathElement>;
  /**
   * The `activeBar` option when it is set.
   */
  activeBar?: ActiveShape<BarShapeProps, SVGPathElement>;
  /**
   * SVG `transform` of the bar.
   */
  transform?: string;
  /**
   * SVG `style` of the bar.
   */
  style?: CSSProperties;
  /**
   * Props of the `Cell` children, by data index.
   */
  cellProps?: ReadonlyArray<CellProps>;
};

/**
 * Off-screen options of every bar in the chart, by graphical item id. Only bars inside a `BarStack`
 * report them; a chart without one keeps this empty.
 */
export type BarOffScreenState = Record<GraphicalItemId, BarOffScreenOptions>;

const initialState: BarOffScreenState = {};

const barOffScreenSlice = createSlice({
  name: 'barOffScreen',
  initialState,
  reducers: {
    setBarOffScreenOptions: (state, action: PayloadAction<{ id: GraphicalItemId; options: BarOffScreenOptions }>) => {
      state[action.payload.id] = castDraft(action.payload.options);
    },
    removeBarOffScreenOptions: (state, action: PayloadAction<GraphicalItemId>) => {
      delete state[action.payload];
    },
  },
});

export const { setBarOffScreenOptions, removeBarOffScreenOptions } = barOffScreenSlice.actions;

export const barOffScreenReducer: Reducer<BarOffScreenState> = barOffScreenSlice.reducer;
