"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import type { CallBackProps, Step, Styles } from "react-joyride";

// Dynamically import Joyride to avoid SSR issues
const Joyride = dynamic(() => import("react-joyride"), { ssr: false });

const TOUR_STORAGE_KEY = "product_tour_completed";

// Custom styles for the tour tooltips with glassmorphism
const tourStyles: Partial<Styles> = {
    options: {
        arrowColor: "rgba(30, 30, 30, 0.95)",
        backgroundColor: "rgba(30, 30, 30, 0.95)",
        overlayColor: "rgba(0, 0, 0, 0.7)",
        primaryColor: "#10b981",
        textColor: "#ffffff",
        zIndex: 10000,
    },
    tooltip: {
        borderRadius: "16px",
        padding: "20px",
        boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.1)",
        backdropFilter: "blur(16px)",
    },
    tooltipContainer: {
        textAlign: "left" as const,
    },
    tooltipTitle: {
        fontSize: "18px",
        fontWeight: 700,
        marginBottom: "8px",
        color: "#ffffff",
    },
    tooltipContent: {
        fontSize: "14px",
        lineHeight: 1.6,
        color: "rgba(255, 255, 255, 0.8)",
    },
    buttonNext: {
        backgroundColor: "#10b981",
        borderRadius: "10px",
        color: "#ffffff",
        fontSize: "14px",
        fontWeight: 600,
        padding: "10px 20px",
        transition: "all 0.2s ease",
    },
    buttonBack: {
        color: "rgba(255, 255, 255, 0.7)",
        fontSize: "14px",
        fontWeight: 500,
        marginRight: "8px",
    },
    buttonSkip: {
        color: "rgba(255, 255, 255, 0.5)",
        fontSize: "13px",
    },
    buttonClose: {
        color: "rgba(255, 255, 255, 0.5)",
    },
    spotlight: {
        borderRadius: "12px",
    },
    beacon: {
        display: "none",
    },
};

// Dynamic steps based on current view
const getTourSteps = (currentView: string): Step[] => {
    const baseSteps = [
        {
            target: "#tour-navigation",
            title: "🧭 Navigation",
            content: (
                <div>
                    <p className="mb-2">Navigate between different sections of the app:</p>
                    <ul className="list-disc pl-4 space-y-1 text-sm opacity-90">
                        <li><strong>Play</strong> – Create or join PvP matches</li>
                        <li><strong>Tournaments</strong> – Compete for prizes</li>
                        <li><strong>Practice</strong> – Train against AI</li>
                        <li><strong>Live Game</strong> – Watch ongoing matches</li>
                        <li><strong>Account</strong> – Manage wallet & stats</li>
                    </ul>
                </div>
            ),
            placement: "bottom" as const,
            disableBeacon: true,
        },
        {
            target: "#tour-pvp-match",
            title: "⚔️ Create PvP Match",
            content: (
                <div>
                    <p className="mb-2">Challenge other players for USDC stakes:</p>
                    <ul className="list-disc pl-4 space-y-1 text-sm opacity-90">
                        <li>Choose between <strong>Checkers</strong> or <strong>Chess</strong></li>
                        <li>Select game rules (American, International, etc.)</li>
                        <li>Set your stake amount</li>
                        <li>Pick <strong>Quick Match</strong> or create a <strong>Private Game</strong> with invite code</li>
                    </ul>
                </div>
            ),
            placement: "top" as const,
            disableBeacon: true,
        }
    ];

    // Add view-specific steps
    const viewSpecificSteps: Step[] = [];

    if (currentView === "tournaments") {
        viewSpecificSteps.push({
            target: "#tour-tournaments",
            title: "🏆 Tournaments",
            content: (
                <div>
                    <p className="mb-2">Compete in organized tournaments:</p>
                    <ul className="list-disc pl-4 space-y-1 text-sm opacity-90">
                        <li><strong>Create</strong> your own tournament with custom settings</li>
                        <li><strong>Register</strong> for upcoming tournaments</li>
                        <li>View <strong>brackets</strong> and <strong>standings</strong></li>
                        <li>Watch <strong>live games</strong> and cheer for players</li>
                    </ul>
                </div>
            ),
            placement: "top" as const,
            disableBeacon: true,
        });
    }

    if (currentView === "account") {
        viewSpecificSteps.push({
            target: "#tour-account",
            title: "👤 Account Settings",
            content: (
                <div>
                    <p className="mb-2">Manage your profile and funds:</p>
                    <ul className="list-disc pl-4 space-y-1 text-sm opacity-90">
                        <li><strong>Performance Stats</strong> – Win rate, streaks, achievements</li>
                        <li><strong>Deposit</strong> – Add USDC to play</li>
                        <li><strong>Withdraw</strong> – Cash out winnings</li>
                        <li><strong>Export Private Key</strong> – Backup your social login wallet</li>
                    </ul>
                </div>
            ),
            placement: "top" as const,
            disableBeacon: true,
        });
    }

    // Always include music toggle (it's always visible)
    viewSpecificSteps.push({
        target: "#tour-music-toggle",
        title: "🎵 Ambient Music",
        content: (
            <div>
                <p>Toggle background music on or off using this button.</p>
                <p className="mt-2 text-sm opacity-75">
                    The app starts silent – click the speaker icon anytime to enable relaxing ambient sounds while you play.
                </p>
            </div>
        ),
        placement: "bottom" as const,
        disableBeacon: true,
    });

    return [...baseSteps, ...viewSpecificSteps];
};

interface ProductTourProps {
    currentView: string;
}

export function ProductTour({ currentView }: ProductTourProps) {
    const [runTour, setRunTour] = useState(false);
    const [stepIndex, setStepIndex] = useState(0);
    const [isMounted, setIsMounted] = useState(false);
    const [tourSteps, setTourSteps] = useState<Step[]>(getTourSteps(currentView));

    useEffect(() => {
        setIsMounted(true);
    }, []);

    // Update tour steps when currentView changes
    useEffect(() => {
        setTourSteps(getTourSteps(currentView));
    }, [currentView]);

    useEffect(() => {
        if (!isMounted) return;

        // Check if tour was already completed
        const tourCompleted = localStorage.getItem(TOUR_STORAGE_KEY);
        if (tourCompleted === "true") {
            return;
        }

        // Start tour on first visit when on play view
        if (currentView === "play") {
            // Small delay to ensure DOM elements are rendered
            const timer = setTimeout(() => {
                setRunTour(true);
            }, 1000);

            return () => clearTimeout(timer);
        }
    }, [isMounted, currentView]);

    const handleJoyrideCallback = (data: CallBackProps) => {
        const { status, action, index, type } = data;

        // Handle step changes with error handling
        if (type === "step:after") {
            setStepIndex(index + 1);
        }

        // Handle tour completion or skip
        if (status === "finished" || status === "skipped") {
            setRunTour(false);
            localStorage.setItem(TOUR_STORAGE_KEY, "true");
        }

        // Handle close button
        if (action === "close") {
            setRunTour(false);
            localStorage.setItem(TOUR_STORAGE_KEY, "true");
        }

        // Handle errors - continue tour if step fails
        if (type === "error") {
            console.warn("Joyride step error, continuing tour...");
            // Try to continue to next step on error
            setStepIndex(index + 1);
        }
    };

    if (!isMounted) {
        return null;
    }

    return (
        <Joyride
            steps={tourSteps}
            run={runTour}
            stepIndex={stepIndex}
            continuous
            showProgress
            showSkipButton
            hideCloseButton={false}
            scrollToFirstStep
            spotlightClicks
            disableOverlayClose
            styles={tourStyles}
            callback={handleJoyrideCallback}
            locale={{
                back: "Back",
                close: "Close",
                last: "Finish",
                next: "Next",
                skip: "Skip Tour",
            }}
            floaterProps={{
                disableAnimation: true,
            }}
        />
    );
}
