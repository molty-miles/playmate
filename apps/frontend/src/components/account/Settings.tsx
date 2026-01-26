"use client";

import { useState } from "react";
import { usePrivy } from "@privy-io/react-auth";
import { BrutalistButton } from "@/components/ui/neo/BrutalistButton";
import { cn } from "@/lib/utils";
import { useTheme } from "@/lib/ThemeContext";
import {
    Settings as SettingsIcon,
    Bell,
    BellOff,
    Volume2,
    VolumeX,
    Moon,
    Sun,
    LogOut,
    ChevronRight,
    User,
    Mail
} from "lucide-react";

export function Settings() {
    const { theme, toggleTheme } = useTheme();
    const { logout, authenticated, user } = usePrivy();
    const [soundEnabled, setSoundEnabled] = useState(true);
    const [notificationsEnabled, setNotificationsEnabled] = useState(true);
    const [isLoggingOut, setIsLoggingOut] = useState(false);

    const handleLogout = async () => {
        try {
            setIsLoggingOut(true);
            await logout();
            window.location.reload();
        } catch (error) {
            console.error("Logout failed:", error);
        } finally {
            setIsLoggingOut(false);
        }
    };

    const getLoginMethod = () => {
        if (!user) return null;
        if (user.google) return { icon: <Mail className="w-4 h-4" />, label: "Google" };
        if (user.twitter) return { icon: <User className="w-4 h-4" />, label: "Twitter" };
        if (user.discord) return { icon: <User className="w-4 h-4" />, label: "Discord" };
        if (user.email) return { icon: <Mail className="w-4 h-4" />, label: "Email" };
        if (user.farcaster) return { icon: <User className="w-4 h-4" />, label: "Farcaster" };
        return { icon: <User className="w-4 h-4" />, label: "Wallet" };
    };

    const loginMethod = getLoginMethod();

    return (
        <div className="border-2 border-neo-black bg-neo-white p-6 shadow-neo">
            <div className="flex items-center gap-4 mb-6">
                <div className="w-12 h-12 border-2 border-neo-black bg-gray-200 dark:bg-gray-800 flex items-center justify-center shadow-neo-sm">
                    <SettingsIcon className="w-6 h-6 text-neo-black" />
                </div>
                <div>
                    <h3 className="font-mono font-bold text-lg uppercase text-neo-black">Settings</h3>
                    <p className="font-mono text-xs text-gray-600 dark:text-gray-400">Preferences and account options</p>
                </div>
            </div>

            <div className="space-y-4">
                {/* Account Info */}
                {authenticated && loginMethod && (
                    <div className="p-4 border-2 border-neo-black bg-neo-platinum mb-6">
                        <p className="font-mono text-[10px] text-gray-500 dark:text-gray-400 uppercase font-bold mb-2">Logged in with</p>
                        <div className="flex items-center gap-2 text-neo-black">
                            {loginMethod.icon}
                            <span className="font-mono text-sm font-bold uppercase">
                                {loginMethod.label}
                            </span>
                            {user?.email?.address && (
                                <span className="font-mono text-xs text-gray-600 dark:text-gray-400">
                                    ({user.email.address})
                                </span>
                            )}
                        </div>
                    </div>
                )}

                {/* Sound Toggle */}
                <button
                    onClick={() => setSoundEnabled(!soundEnabled)}
                    className="w-full flex items-center justify-between p-4 border-2 border-neo-black bg-neo-white hover:bg-neo-platinum transition-all active:translate-y-1 active:shadow-none shadow-neo-sm"
                >
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 flex items-center justify-center border-2 border-neo-black bg-yellow-200 dark:bg-yellow-800">
                            {soundEnabled ? (
                                <Volume2 className="w-4 h-4 text-neo-black" />
                            ) : (
                                <VolumeX className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                            )}
                        </div>
                        <div className="text-left">
                            <p className="font-mono text-sm font-bold text-neo-black uppercase">Sound Effects</p>
                            <p className="font-mono text-[10px] text-gray-500 dark:text-gray-400">Game sounds and music</p>
                        </div>
                    </div>
                    <div className={cn(
                        "w-12 h-6 border-2 border-neo-black transition-colors relative",
                        soundEnabled ? "bg-green-400 dark:bg-green-600" : "bg-gray-200 dark:bg-gray-700"
                    )}>
                        <div className={cn(
                            "absolute w-4 h-4 border-2 border-neo-black bg-neo-white top-0.5 transition-transform",
                            soundEnabled ? "translate-x-6" : "translate-x-0.5"
                        )} />
                    </div>
                </button>

                {/* Notifications Toggle */}
                <button
                    onClick={() => setNotificationsEnabled(!notificationsEnabled)}
                    className="w-full flex items-center justify-between p-4 border-2 border-neo-black bg-neo-white hover:bg-neo-platinum transition-all active:translate-y-1 active:shadow-none shadow-neo-sm"
                >
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 flex items-center justify-center border-2 border-neo-black bg-blue-200 dark:bg-blue-800">
                            {notificationsEnabled ? (
                                <Bell className="w-4 h-4 text-neo-black" />
                            ) : (
                                <BellOff className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                            )}
                        </div>
                        <div className="text-left">
                            <p className="font-mono text-sm font-bold text-neo-black uppercase">Notifications</p>
                            <p className="font-mono text-[10px] text-gray-500 dark:text-gray-400">Game invites and updates</p>
                        </div>
                    </div>
                    <div className={cn(
                        "w-12 h-6 border-2 border-neo-black transition-colors relative",
                        notificationsEnabled ? "bg-green-400 dark:bg-green-600" : "bg-gray-200 dark:bg-gray-700"
                    )}>
                        <div className={cn(
                            "absolute w-4 h-4 border-2 border-neo-black bg-neo-white top-0.5 transition-transform",
                            notificationsEnabled ? "translate-x-6" : "translate-x-0.5"
                        )} />
                    </div>
                </button>

                {/* Theme Toggle */}
                <button
                    onClick={toggleTheme}
                    className="w-full flex items-center justify-between p-4 border-2 border-neo-black bg-neo-white hover:bg-neo-platinum transition-all active:translate-y-1 active:shadow-none shadow-neo-sm"
                >
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 flex items-center justify-center border-2 border-neo-black bg-purple-200 dark:bg-purple-800">
                             {theme === "dark" ? (
                                <Moon className="w-4 h-4 text-neo-black" />
                            ) : (
                                <Sun className="w-4 h-4 text-neo-black" />
                            )}
                        </div>
                        <div className="text-left">
                            <p className="font-mono text-sm font-bold text-neo-black uppercase">Appearance</p>
                            <p className="font-mono text-[10px] text-gray-500 dark:text-gray-400">
                                {theme === "dark" ? "Dark mode" : "Light mode"}
                            </p>
                        </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-neo-black" />
                </button>

                {/* Divider */}
                <div className="my-6 border-t-2 border-dashed border-neo-black" />

                {/* Logout */}
                {authenticated && (
                    <BrutalistButton
                        className="w-full justify-start gap-3 p-4 h-auto bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 border-red-900 hover:bg-red-200 dark:hover:bg-red-900/50"
                        onClick={handleLogout}
                        disabled={isLoggingOut}
                    >
                        <LogOut className="w-5 h-5" />
                        <span className="font-mono font-bold uppercase">
                            {isLoggingOut ? "LOGGING OUT..." : "LOG OUT"}
                        </span>
                    </BrutalistButton>
                )}
            </div>
        </div>
    );
}
