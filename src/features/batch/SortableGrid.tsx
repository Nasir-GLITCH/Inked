/* eslint-disable react-hooks/immutability --
   The drag bookkeeping (armed flag, long-press timer, touch origin) is deliberately mutable
   state that must not trigger renders, and PanResponder callbacks read it later. The React
   Compiler rules cannot model that, so the object is mutated only inside event handlers. */
import { useEffect, useState, type ReactNode } from 'react';
import {
  Animated,
  PanResponder,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';

import {
  gridHeight,
  gridMetrics,
  indexAtPoint,
  slotPosition,
  type GridMetrics,
} from './gridGeometry';

/** How long a card must be held before it can be dragged. */
const LONG_PRESS_MS = 300;
/** Finger movement that cancels a pending long press, so scrolling still works. */
const SCROLL_SLOP = 8;
const SLOT_ANIMATION_MS = 180;

export type SortableGridProps<T extends { id: string }> = {
  items: readonly T[];
  renderItem: (item: T, index: number) => ReactNode;
  /** Card height for a given card width. */
  cardHeightFor: (cardWidth: number) => number;
  gap: number;
  /** Called once when a card is dropped on another slot. */
  onMove: (from: number, to: number) => void;
  /** Lets the parent turn scrolling off while a card is being dragged. */
  onDragStateChange?: (dragging: boolean) => void;
};

/**
 * A two-column grid whose cards are reordered by holding one and dragging it onto another
 * slot. Built on React Native's own PanResponder and Animated so it needs no native module.
 * Screen-reader users reorder from each card's menu instead (see BatchQueueScreen).
 */
export function SortableGrid<T extends { id: string }>({
  items,
  renderItem,
  cardHeightFor,
  gap,
  onMove,
  onDragStateChange,
}: SortableGridProps<T>) {
  const [width, setWidth] = useState(0);

  function onLayout(event: LayoutChangeEvent) {
    setWidth(event.nativeEvent.layout.width);
  }

  const metrics = gridMetrics(width, gap, cardHeightFor);

  return (
    <View onLayout={onLayout} style={{ height: width > 0 ? gridHeight(items.length, metrics) : 0 }}>
      {width > 0
        ? items.map((item, index) => (
            <SortableCard
              key={item.id}
              index={index}
              count={items.length}
              metrics={metrics}
              onMove={onMove}
              onDragStateChange={onDragStateChange}>
              {renderItem(item, index)}
            </SortableCard>
          ))
        : null}
    </View>
  );
}

/** Mutable drag bookkeeping that must not trigger renders; kept in one object. */
type DragControl = {
  armed: boolean;
  timer: ReturnType<typeof setTimeout> | null;
  touchStart: { x: number; y: number };
  latest: {
    index: number;
    count: number;
    metrics: GridMetrics;
    slot: { x: number; y: number };
    onMove: (from: number, to: number) => void;
    onDragStateChange?: (dragging: boolean) => void;
  };
};

type SortableCardProps = {
  index: number;
  count: number;
  metrics: GridMetrics;
  onMove: (from: number, to: number) => void;
  onDragStateChange?: (dragging: boolean) => void;
  children: ReactNode;
};

function SortableCard({
  index,
  count,
  metrics,
  onMove,
  onDragStateChange,
  children,
}: SortableCardProps) {
  const slot = slotPosition(index, metrics);
  const [position] = useState(() => new Animated.ValueXY(slot));
  const [drag] = useState(() => new Animated.ValueXY({ x: 0, y: 0 }));
  const [dragging, setDragging] = useState(false);

  // The responder is created once, so it reads the latest props through this object.
  const [ctl] = useState<DragControl>(() => ({
    armed: false,
    timer: null,
    touchStart: { x: 0, y: 0 },
    latest: { index, count, metrics, slot, onMove, onDragStateChange },
  }));
  useEffect(() => {
    ctl.latest = { index, count, metrics, slot, onMove, onDragStateChange };
  });

  // Glide to a new slot when the card's index (or the grid size) changes.
  useEffect(() => {
    Animated.timing(position, {
      toValue: slot,
      duration: SLOT_ANIMATION_MS,
      useNativeDriver: false,
    }).start();
  }, [position, slot.x, slot.y]); // eslint-disable-line react-hooks/exhaustive-deps -- slot is derived from x and y

  useEffect(
    () => () => {
      if (ctl.timer) clearTimeout(ctl.timer);
    },
    [ctl],
  );

  function cancelPendingPress() {
    if (ctl.timer) clearTimeout(ctl.timer);
    ctl.timer = null;
  }

  function endDrag(dx: number, dy: number) {
    const current = ctl.latest;
    ctl.armed = false;
    setDragging(false);
    current.onDragStateChange?.(false);

    const centre = {
      x: current.slot.x + dx + current.metrics.cardWidth / 2,
      y: current.slot.y + dy + current.metrics.cardHeight / 2,
    };
    const target = indexAtPoint(centre, current.count, current.metrics);

    // Keep the card where the finger left it, then let it glide into its final slot.
    position.setValue({ x: current.slot.x + dx, y: current.slot.y + dy });
    drag.setValue({ x: 0, y: 0 });
    if (target === current.index) {
      Animated.timing(position, {
        toValue: current.slot,
        duration: SLOT_ANIMATION_MS,
        useNativeDriver: false,
      }).start();
    } else {
      current.onMove(current.index, target);
    }
  }

  // endDrag only uses stable values and the latest-props ref, so the first render's copy is fine.
  const [panResponder] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: () => ctl.armed,
      onMoveShouldSetPanResponder: () => ctl.armed,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: Animated.event([null, { dx: drag.x, dy: drag.y }], {
        useNativeDriver: false,
      }),
      onPanResponderRelease: (_event, gesture) => endDrag(gesture.dx, gesture.dy),
      onPanResponderTerminate: (_event, gesture) => endDrag(gesture.dx, gesture.dy),
    }),
  );

  function onTouchStart(event: GestureResponderEvent) {
    ctl.touchStart = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY };
    cancelPendingPress();
    ctl.timer = setTimeout(() => {
      ctl.armed = true;
      setDragging(true);
      ctl.latest.onDragStateChange?.(true);
    }, LONG_PRESS_MS);
  }

  function onTouchMove(event: GestureResponderEvent) {
    if (ctl.armed || !ctl.timer) return;
    const moved = Math.hypot(
      event.nativeEvent.pageX - ctl.touchStart.x,
      event.nativeEvent.pageY - ctl.touchStart.y,
    );
    if (moved > SCROLL_SLOP) cancelPendingPress();
  }

  function onTouchEnd() {
    cancelPendingPress();
    // Held but released without moving: nothing to move, just leave drag mode.
    if (ctl.armed) {
      ctl.armed = false;
      setDragging(false);
      ctl.latest.onDragStateChange?.(false);
    }
  }

  return (
    <Animated.View
      {...panResponder.panHandlers}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
      style={[
        styles.card,
        {
          width: metrics.cardWidth,
          height: metrics.cardHeight,
          left: position.x,
          top: position.y,
          zIndex: dragging ? 10 : 0,
          elevation: dragging ? 8 : 0,
          transform: [
            { translateX: drag.x },
            { translateY: drag.y },
            { scale: dragging ? 1.04 : 1 },
          ],
        },
      ]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { position: 'absolute' },
});
