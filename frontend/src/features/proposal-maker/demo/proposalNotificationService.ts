import type {
  NotificationCategory,
  Phase4DemoState,
} from './proposalPhase4DemoStore';

export function getUnreadNotificationCount(state: Phase4DemoState): number {
  return state.notifications.filter((n) => !n.read && !n.dismissed).length;
}

export function markNotificationReadOp(
  state: Phase4DemoState,
  notificationId: string
): Phase4DemoState {
  return {
    ...state,
    notifications: state.notifications.map((n) =>
      n.id === notificationId ? { ...n, read: true } : n
    ),
  };
}

export function markAllNotificationsReadOp(
  state: Phase4DemoState
): Phase4DemoState {
  return {
    ...state,
    notifications: state.notifications.map((n) => ({ ...n, read: true })),
  };
}

export function dismissNotificationOp(
  state: Phase4DemoState,
  notificationId: string
): Phase4DemoState {
  return {
    ...state,
    notifications: state.notifications.map((n) =>
      n.id === notificationId ? { ...n, dismissed: true, read: true } : n
    ),
  };
}

export function filterNotifications(
  state: Phase4DemoState,
  category: NotificationCategory | 'all'
) {
  return state.notifications.filter(
    (n) => !n.dismissed && (category === 'all' || n.category === category)
  );
}
