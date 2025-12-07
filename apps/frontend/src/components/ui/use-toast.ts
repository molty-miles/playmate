import { useState, useCallback } from "react";

interface Toast {
    id: string;
    title?: string;
    description?: string;
    variant?: "default" | "destructive";
}

interface ToastOptions {
    title?: string;
    description?: string;
    variant?: "default" | "destructive";
}

// Simple toast state - in a real app, this would be a global state manager
let toastListeners: Set<(toasts: Toast[]) => void> = new Set();
let toasts: Toast[] = [];

function addToast(toast: Toast) {
    toasts = [...toasts, toast];
    toastListeners.forEach((listener) => listener(toasts));

    // Auto-remove after 5 seconds
    setTimeout(() => {
        removeToast(toast.id);
    }, 5000);
}

function removeToast(id: string) {
    toasts = toasts.filter((t) => t.id !== id);
    toastListeners.forEach((listener) => listener(toasts));
}

export function useToast() {
    const [, setLocalToasts] = useState<Toast[]>([]);

    const toast = useCallback((options: ToastOptions) => {
        const id = Math.random().toString(36).substring(2, 9);
        const newToast: Toast = {
            id,
            ...options,
        };

        addToast(newToast);

        // For now, also log to console since we don't have a toast UI component
        if (options.variant === "destructive") {
            console.error(`[Toast] ${options.title}: ${options.description}`);
        } else {
            console.log(`[Toast] ${options.title}: ${options.description}`);
        }

        return {
            id,
            dismiss: () => removeToast(id),
        };
    }, []);

    return { toast };
}

export { type Toast, type ToastOptions };
