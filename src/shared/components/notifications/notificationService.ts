import type { MoaNotification } from './notificationTypes';
import { resolveStorageKey } from '@/services/adapters';

const STORAGE_KEY = 'moa_notifications_v1';
const NOTIFICATION_EVENT = 'moa_notification_update';

export const MoaNotificationService = {
  getNotifications(): MoaNotification[] {
    if (typeof window === 'undefined') return [];
    try {
      const key = resolveStorageKey(STORAGE_KEY);
      let raw = localStorage.getItem(key);
      if (!raw && key !== STORAGE_KEY) {
        raw = localStorage.getItem(STORAGE_KEY);
        if (raw) localStorage.setItem(key, raw);
      }
      if (!raw) {
        return [];
      }
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      }
      return [];
    } catch {
      return [];
    }
  },

  getUnreadCount(): number {
    const list = this.getNotifications();
    return list.filter((n) => !n.read).length;
  },

  saveNotifications(list: MoaNotification[]): void {
    if (typeof window === 'undefined') return;
    try {
      const key = resolveStorageKey(STORAGE_KEY);
      localStorage.setItem(key, JSON.stringify(list));
      window.dispatchEvent(new CustomEvent(NOTIFICATION_EVENT));
    } catch (e) {
      console.error('[MoaNotificationService] save failed', e);
    }
  },

  markAsRead(id: string): void {
    const list = this.getNotifications();
    const updated = list.map((item) =>
      item.id === id ? { ...item, read: true } : item
    );
    this.saveNotifications(updated);
  },

  markAllAsRead(): void {
    const list = this.getNotifications();
    const updated = list.map((item) => ({ ...item, read: true }));
    this.saveNotifications(updated);
  },

  addNotification(
    item: Omit<MoaNotification, 'id' | 'createdAt' | 'read'>
  ): MoaNotification {
    const newNotif: MoaNotification = {
      ...item,
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
      read: false,
    };
    const current = this.getNotifications();
    this.saveNotifications([newNotif, ...current]);
    return newNotif;
  },

  deleteNotification(id: string): void {
    const list = this.getNotifications();
    const updated = list.filter((item) => item.id !== id);
    this.saveNotifications(updated);
  },

  clearAll(): void {
    this.saveNotifications([]);
  },

  subscribe(listener: () => void): () => void {
    if (typeof window === 'undefined') return () => {};
    window.addEventListener(NOTIFICATION_EVENT, listener);
    window.addEventListener('storage', listener);
    return () => {
      window.removeEventListener(NOTIFICATION_EVENT, listener);
      window.removeEventListener('storage', listener);
    };
  },
};
