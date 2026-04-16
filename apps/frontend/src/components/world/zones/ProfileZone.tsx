"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { PerformanceStats } from "@/components/account/PerformanceStats";
import { PlayHistory } from "@/components/account/PlayHistory";
import { WalletManagement } from "@/components/account/WalletManagement";
import { Settings } from "@/components/account/Settings";
import {
    BarChart3,
    History,
    Wallet,
    Settings as SettingsIcon,
    User
} from "lucide-react";
import { BrutalistButton } from "@/components/ui/neo/BrutalistButton";
import { cn } from "@/lib/utils";
import { ZONE_LABELS } from "@/types/zone";

type AccountSection = "performance" | "history" | "wallet" | "settings";

const SECTIONS: { id: AccountSection; label: string; icon: typeof BarChart3 }[] = [
    { id: "performance", label: "Stats", icon: BarChart3 },
    { id: "history", label: "History", icon: History },
    { id: "wallet", label: "Wallet", icon: Wallet },
    { id: "settings", label: "Settings", icon: SettingsIcon },
];

function SectionContent({ section }: { section: AccountSection }) {
    switch (section) {
        case "performance":
            return <PerformanceStats />;
        case "history":
            return <PlayHistory />;
        case "wallet":
            return <WalletManagement />;
        case "settings":
            return <Settings />;
        default:
            return null;
    }
}

export function ProfileZone({ zoneId }: { zoneId: string }) {
    const [activeTab, setActiveTab] = useState<AccountSection>("wallet");

    return (
        <div className="w-full h-full overflow-auto">
            <div className="p-4 md:p-6">
                <div className="flex items-center gap-2 mb-6">
                    <User className="w-6 h-6 text-[var(--brown-primary)]" />
                    <h2 className="text-lg font-bold uppercase tracking-wider">
                        {ZONE_LABELS.profile}
                    </h2>
                </div>

                <div className="mb-6">
                    <div className="flex gap-1 p-1 bg-neo-platinum border-2 border-neo-black">
                        {SECTIONS.map((section) => {
                            const Icon = section.icon;
                            const isActive = activeTab === section.id;

                            return (
                                <motion.button
                                    key={section.id}
                                    onClick={() => setActiveTab(section.id)}
                                    whileHover={{ scale: 1.02 }}
                                    whileTap={{ scale: 0.98 }}
                                    className={cn(
                                        "flex-1 flex items-center justify-center gap-2 py-3 px-2 font-mono text-xs font-bold uppercase transition-colors border-2",
                                        isActive
                                            ? "bg-neo-white border-neo-black text-neo-black"
                                            : "bg-transparent border-transparent text-neo-black/50 hover:text-neo-black"
                                    )}
                                >
                                    <Icon className="w-4 h-4" />
                                    <span className="hidden md:inline">{section.label}</span>
                                </motion.button>
                            );
                        })}
                    </div>
                </div>

                <AnimatePresence mode="wait">
                    <motion.div
                        key={activeTab}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.2, ease: "easeOut" }}
                        className="bg-neo-white border-2 border-neo-black p-4 md:p-6"
                    >
                        <SectionContent section={activeTab} />
                    </motion.div>
                </AnimatePresence>
            </div>
        </div>
    );
}
