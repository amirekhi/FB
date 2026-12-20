/**
 * Default options for @dnd-kit PointerSensor.
 * Without activationConstraint, pointerdown engages drag listeners immediately and can cause
 * many Chrome "[Violation] 'pointerdown' handler took <N>ms" warnings on large pages.
 *
 * @see https://docs.dndkit.com/api-documentation/sensors/pointer
 */
export const DND_POINTER_SENSOR_OPTIONS = {
  activationConstraint: { distance: 8 },
} as const;
