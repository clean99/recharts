import { memo, useLayoutEffect, useRef } from 'react';
import { useAppDispatch } from './hooks';
import { BarOffScreenOptions, removeBarOffScreenOptions, setBarOffScreenOptions } from './barOffScreenSlice';
import { GraphicalItemId } from './graphicalItemsSlice';

/**
 * Reports the options of a bar that can draw outside of its rectangle, for the off-screen check of
 * `BarStack`. They are stored apart from the graphical item settings so that changing an option does
 * not replace the settings, recompute the bar rectangles and restart the bar animation.
 */
const SetBarOffScreenOptionsImpl = ({ id, options }: { id: GraphicalItemId; options: BarOffScreenOptions }): null => {
  const dispatch = useAppDispatch();
  const prevRef = useRef<{ id: GraphicalItemId; options: BarOffScreenOptions } | null>(null);

  useLayoutEffect(() => {
    const prev = prevRef.current;
    if (prev == null) {
      dispatch(setBarOffScreenOptions({ id, options }));
    } else if (prev.id !== id) {
      dispatch(removeBarOffScreenOptions(prev.id));
      dispatch(setBarOffScreenOptions({ id, options }));
    } else if (prev.options !== options) {
      dispatch(setBarOffScreenOptions({ id, options }));
    }
    prevRef.current = { id, options };
  }, [dispatch, id, options]);

  useLayoutEffect(() => {
    return () => {
      if (prevRef.current != null) {
        dispatch(removeBarOffScreenOptions(prevRef.current.id));
        prevRef.current = null;
      }
    };
  }, [dispatch]);

  return null;
};

export const SetBarOffScreenOptions = memo(SetBarOffScreenOptionsImpl);
