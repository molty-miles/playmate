"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { PerformanceStats } from "./account/PerformanceStats";
import { PlayHistory } from "./account/PlayHistory";
import { WalletManagement } from "./account/WalletManagement";
import { Settings } from "./account/Settings";
import {
    BarChart3,
    History,
    Wallet,
    Settings as SettingsIcon,
    ChevronDown
} from "lucide-react";

type AccountSection = "performance" | "history" | "wallet" | "settings";

interface SectionConfig {
    id: AccountSection;
    label: string;
    icon: typeof BarChart3;
    description: string;
}

const SECTIONS: SectionConfig[] = [
    { id: "performance", label: "Performance Stats", icon: BarChart3, description: "Win/loss ratio, achievements, and streaks" },
    { id: "history", label: "History", icon: History, description: "Past games and wallet transactions" },
    { id: "wallet", label: "Wallet", icon: Wallet, description: "Balance, deposits, and withdrawals" },
    { id: "settings", label: "Settings", icon: SettingsIcon, description: "Preferences and account options" },
];

export function AccountPage() {
    const [expandedSections, setExpandedSections] = useState<Set<AccountSection>>(
        new Set(["performance", "wallet"])
    );

    const toggleSection = (section: AccountSection) => {
        setExpandedSections(prev => {
            const next = new Set(prev);
            if (next.has(section)) {
                next.delete(section);
            } else {
                next.add(section);
            }
            return next;
        });
    };

    const renderSectionContent = (section: AccountSection) => {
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
    };

    return (
        <div id="tour-account" className="mx-auto w-full space-y-4 px-2">
            {/* Collapsible Sections */}
            {SECTIONS.map((section) => {
                const isExpanded = expandedSections.has(section.id);
                const Icon = section.icon;

                return (
                    <div key={section.id} className="border-2 border-neo-black bg-neo-white shadow-neo-sm transition-all hover:shadow-neo">
                        {/* Section Header - Always visible */}
                        <button
                            onClick={() => toggleSection(section.id)}
                            className="w-full flex items-center justify-between p-4 hover:bg-neo-platinum transition-colors"
                        >
                            <div className="flex items-center gap-4">
                                <div className="flex h-12 w-12 items-center justify-center border-2 border-neo-black bg-neo-black text-neo-white">
                                    <Icon className="w-6 h-6" />
                                </div>
                                <div className="text-left">
                                    <p className="font-mono text-base font-bold uppercase tracking-wider text-neo-black">
                                        {section.label}
                                    </p>
                                    <p className="font-mono text-xs text-gray-600">
                                        {section.description}
                                    </p>
                                </div>
                            </div>
                            <ChevronDown
                                className={cn(
                                    "w-6 h-6 border-2 border-neo-black transition-transform bg-neo-white text-neo-black p-0.5",
                                    isExpanded && "rotate-180 bg-neo-black text-neo-white"
                                )}
                            />
                        </button>

                        {/* Section Content - Collapsible */}
                        <div className={cn(
                            "overflow-hidden transition-all duration-300",
                            isExpanded ? "max-h-[2000px] opacity-100" : "max-h-0 opacity-0"
                        )}>
                            <div className="p-4 border-t-2 border-neo-black bg-neo-white">
                                {renderSectionContent(section.id)}
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
