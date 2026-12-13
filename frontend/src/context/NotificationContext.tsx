import React, { createContext, useContext, useEffect, useState } from 'react';
import { API_BASE_URL, apiRequest } from '../lib/api';
import { useAuth } from './AuthContext';

export interface AppNotification {
  id: number;
  category: string;
  title: string;
  message: string;
  link: string;
  is_read: boolean;
  is_demo: boolean;
  created_at: string;
}

interface NotificationContextValue {
  notifications: AppNotification[];
  unreadCount: number;
  refreshNotifications: () => Promise<void>;
  markAsRead: (id: number) => Promise<void>;
  markAllRead: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue>({
  notifications: [],
  unreadCount: 0,
  refreshNotifications: async () => {},
  markAsRead: async () => {},
  markAllRead: async () => {},
});

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshNotifications = async () => {
    if (!user) return;
    try {
      const data = await apiRequest<{ unread_count: number; items: AppNotification[] }>('/api/notifications');
      setNotifications(data.items);
      setUnreadCount(data.unread_count);
    } catch {
      // ignore transient errors
    }
  };

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    refreshNotifications();

    const token = localStorage.getItem('agrisphere_token');
    if (!token) return;
    const wsBase = API_BASE_URL.replace(/^http/, 'ws');
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(`${wsBase}/ws/notifications?token=${encodeURIComponent(token)}`);
      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'notification' && msg.data) {
            setNotifications((prev) => [msg.data, ...prev]);
            setUnreadCount((c) => c + 1);
          }
        } catch {
          // ignore
        }
      };
    } catch {
      // ignore WS failures
    }
    return () => {
      ws?.close();
    };
  }, [user?.id]);

  const markAsRead = async (id: number) => {
    await apiRequest(`/api/notifications/${id}/read`, { method: 'PUT' });
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  const markAllRead = async () => {
    await apiRequest('/api/notifications/read-all', { method: 'PUT' });
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
  };

  return (
    <NotificationContext.Provider value={{ notifications, unreadCount, refreshNotifications, markAsRead, markAllRead }}>
      {children}
    </NotificationContext.Provider>
  );
}

export const useNotifications = () => useContext(NotificationContext);
