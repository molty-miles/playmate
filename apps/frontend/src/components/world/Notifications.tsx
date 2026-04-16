"use client";

import { useEffect, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, CheckCircle, AlertCircle, Info, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

export type NotificationType = "success" | "error" | "info" | "warning";

export interface NotificationData {
  id: string;
  type: NotificationType;
  title: string;
  message?: string;
  duration?: number;
}

interface NotificationItemProps {
  notification: NotificationData;
  onDismiss: (id: string) => void;
}

const ICONS: Record<NotificationType, React.ReactNode> = {
  success: <CheckCircle className="w-5 h-5 text-[var(--success)]" />,
  error: <AlertCircle className="w-5 h-5 text-[var(--error)]" />,
  info: <Info className="w-5 h-5 text-[var(--info)]" />,
  warning: <AlertTriangle className="w-5 h-5 text-[var(--warning)]" />,
};

const COLORS: Record<NotificationType, string> = {
  success: "border-[var(--success)] bg-[var(--success)]/10",
  error: "border-[var(--error)] bg-[var(--error)]/10",
  info: "border-[var(--info)] bg-[var(--info)]/10",
  warning: "border-[var(--warning)] bg-[var(--warning)]/10",
};

function NotificationItem({ notification, onDismiss }: NotificationItemProps) {
  useEffect(() => {
    if (notification.duration !== 0) {
      const timer = setTimeout(() => {
        onDismiss(notification.id);
      }, notification.duration || 5000);

      return () => clearTimeout(timer);
    }
  }, [notification.id, notification.duration, onDismiss]);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: 100, scale: 0.95 }}
      transition={{ duration: 0.2 }}
      className={cn(
        "border-2 border-neo-black bg-neo-white shadow-[4px_4px_0px_0px_var(--neo-black)] p-4 min-w-[300px] max-w-[400px]",
        COLORS[notification.type]
      )}
    >
      <div className="flex items-start gap-3">
        {ICONS[notification.type]}
        <div className="flex-1 min-w-0">
          <p className="font-mono text-sm font-bold uppercase text-neo-black">
            {notification.title}
          </p>
          {notification.message && (
            <p className="mt-1 font-sans text-xs text-neo-black/70">
              {notification.message}
            </p>
          )}
        </div>
        <button
          onClick={() => onDismiss(notification.id)}
          className="p-1 hover:bg-neo-black/10 transition-colors"
        >
          <X className="w-4 h-4 text-neo-black/50" />
        </button>
      </div>
    </motion.div>
  );
}

let notifications: NotificationData[] = [];
let listeners: ((notifications: NotificationData[]) => void)[] = [];

export function showNotification(notification: Omit<NotificationData, "id">) {
  const id = `notification-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  notifications = [...notifications, { ...notification, id }];
  listeners.forEach((listener) => listener(notifications));
}

export function dismissNotification(id: string) {
  notifications = notifications.filter((n) => n.id !== id);
  listeners.forEach((listener) => listener(notifications));
}

export function clearAllNotifications() {
  notifications = [];
  listeners.forEach((listener) => listener(notifications));
}

export function Notifications() {
  const [items, setItems] = useState<NotificationData[]>([]);

  useEffect(() => {
    let isMounted = true;
    const listener = (newItems: NotificationData[]) => {
      if (isMounted) setItems([...newItems]);
    };
    listeners.push(listener);
    return () => {
      isMounted = false;
      listeners = listeners.filter((l) => l !== listener);
    };
  }, []);

  const handleDismiss = useCallback((id: string) => {
    dismissNotification(id);
  }, []);

  return (
    <div className="fixed top-4 right-4 z-[10000] flex flex-col gap-2 pointer-events-none">
      <AnimatePresence mode="popLayout">
        {items.map((notification) => (
          <div key={notification.id} className="pointer-events-auto">
            <NotificationItem
              notification={notification}
              onDismiss={handleDismiss}
            />
          </div>
        ))}
      </AnimatePresence>
    </div>
  );
}
