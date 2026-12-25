import type { Rectangle } from 'electron';

export interface WindowState {
  bounds: Rectangle;
  maximized: boolean;
}

export const minimumWindow = { width: 960, height: 640 };

function isRectangle(value: unknown): value is Rectangle {
  if (typeof value !== 'object' || value === null) return false;
  const rectangle = value as Record<string, unknown>;
  return ['x', 'y', 'width', 'height'].every((key) => Number.isFinite(rectangle[key]));
}

/** Returns null when the saved window would open too small or off every connected display. */
export function restorableState(saved: unknown, workAreas: Rectangle[]): WindowState | null {
  if (typeof saved !== 'object' || saved === null) return null;
  const { bounds, maximized } = saved as Record<string, unknown>;
  if (!isRectangle(bounds) || typeof maximized !== 'boolean') return null;
  if (bounds.width < minimumWindow.width || bounds.height < minimumWindow.height) return null;
  // The title bar has to be reachable, or the window cannot be dragged back.
  const reachable = workAreas.some((area) =>
    bounds.y >= area.y && bounds.y < area.y + area.height - 40 &&
    bounds.x + bounds.width > area.x + 120 && bounds.x < area.x + area.width - 120);
  return reachable ? { bounds, maximized } : null;
}
