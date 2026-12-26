import type { CSSProperties } from 'react';
import { MinPointSize } from '../../util/BarUtils';
import { ActiveShape } from '../../util/types';
import type { BarShapeProps } from '../../cartesian/Bar';
import type { Props as CellProps } from '../../component/Cell';
import { MaybeStackedGraphicalItem } from './StackedGraphicalItem';
import { BaseCartesianGraphicalItemSettings } from '../graphicalItemsSlice';

/**
 * Options of a bar that can draw outside of its rectangle. BarStack passes them to the zoom off-screen
 * check together with the bar rectangle, so that it keeps the clip path of every bar that is still drawn.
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

export type BarSettings = BaseCartesianGraphicalItemSettings &
  MaybeStackedGraphicalItem & {
    type: 'bar';
    maxBarSize: number | undefined;
    minPointSize: MinPointSize;
    /**
     * When true, zero-dimension bars are not filtered out because the custom shape may still render something visible.
     */
    hasCustomShape: boolean;
    /**
     * Width of the stroke around each bar rectangle.
     * BarStack expands its clip path by half of the largest stroke width in the stack.
     */
    strokeWidth: number | string | undefined;
    /**
     * Options that can make this bar draw outside of its rectangle, for the zoom off-screen check of
     * BarStack. Undefined when this bar renders only inside its rectangles.
     */
    offScreen?: BarOffScreenOptions;
  };
