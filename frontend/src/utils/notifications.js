import { LocalNotifications } from '@capacitor/local-notifications';

const NOTIFICATIONS_STORAGE_KEY = 'tvs_training_notifications';

// Retrieve stored notifications
export const getStoredNotifications = () => {
  try {
    const raw = localStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

// Save notifications to storage
export const saveNotifications = (notifications) => {
  try {
    localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(notifications));
  } catch (err) {
    console.error('Failed to save notifications', err);
  }
};

// Check if running inside Capacitor native environment
export const isNativeApp = () => {
  return typeof window !== 'undefined' && !!(window.Capacitor?.isNativePlatform());
};

// Request Notification Permissions
export const requestNotificationPermission = async () => {
  try {
    if (isNativeApp()) {
      const status = await LocalNotifications.requestPermissions();
      return status.display === 'granted';
    } else if (typeof window !== 'undefined' && 'Notification' in window) {
      const permission = await Notification.requestPermission();
      return permission === 'granted';
    }
  } catch (err) {
    console.warn('Notification permission request error:', err);
  }
  return false;
};

// Send a Notification (Native LocalNotification with fallback to Web / In-App Notification Center)
export const sendNotification = async ({
  title,
  body,
  type = 'INFO', // 'GEOFENCE' | 'ATTENDANCE' | 'GOAL' | 'LEAVE' | 'INFO'
  extra = {}
}) => {
  const id = Date.now() % 100000;
  const newNotif = {
    id,
    title,
    body,
    type,
    timestamp: new Date().toISOString(),
    isRead: false,
    ...extra
  };

  // 1. Add to local storage
  const current = getStoredNotifications();
  saveNotifications([newNotif, ...current]);

  // Dispatch custom event for real-time header bell update
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('tvs-notification-received', { detail: newNotif }));
  }

  // 2. Trigger native Android notification via Capacitor
  try {
    if (isNativeApp()) {
      await LocalNotifications.schedule({
        notifications: [
          {
            title,
            body,
            id,
            schedule: { at: new Date(Date.now() + 100) }, // immediate
            sound: undefined,
            smallIcon: 'ic_launcher',
            actionTypeId: '',
            extra: { ...extra, type }
          }
        ]
      });
      return newNotif;
    }
  } catch (err) {
    console.warn('Native notification failed, falling back:', err);
  }

  // 3. Fallback to Web Notification API if permitted in browser
  try {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      new Notification(title, {
        body,
        icon: '/favicon.ico'
      });
    }
  } catch (err) {
    console.warn('Web notification failed:', err);
  }

  return newNotif;
};
