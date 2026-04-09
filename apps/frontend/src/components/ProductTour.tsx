"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import type { CallBackProps, Step, Styles } from "react-joyride";

// Dynamically import Joyride to avoid SSR issues
const Joyride = dynamic(() => import("react-joyride"), { ssr: false });

const TOUR_STORAGE_KEY = "product_tour_v2_completed";

// Neo-brutalist tour styles — hard borders, no blur, mono font
const tourStyles: Partial<Styles> = {
    options: {
        arrowColor: "var(--neo-white, #f9f6f0)",
        backgroundColor: "var(--neo-white, #f9f6f0)",
        overlayColor: "rgba(0, 0, 0, 0.55)",
        primaryColor: "var(--neo-black, #1a1814)",
        textColor: "var(--neo-black, #1a1814)",
        zIndex: 10000,
    },
    tooltip: {
        borderRadius: "0px",
        padding: "0px",
        border: "2px solid var(--neo-black, #1a1814)",
        boxShadow: "4px 4px 0px 0px var(--neo-black, #1a1814)",
        fontFamily: "'Space Mono', monospace",
        overflow: "hidden",
    },
    tooltipContainer: {
        textAlign: "left" as const,
        padding: "0px",
    },
    tooltipTitle: {
        fontSize: "13px",
        fontWeight: 700,
        letterSpacing: "0.1em",
        textTransform: "uppercase" as const,
        padding: "12px 16px",
        borderBottom: "2px solid var(--neo-black, #1a1814)",
        backgroundColor: "var(--neo-black, #1a1814)",
        color: "var(--neo-white, #f9f6f0)",
        margin: "0",
    },
    tooltipContent: {
        fontSize: "13px",
        lineHeight: 1.6,
        color: "var(--neo-black, #1a1814)",
        padding: "14px 16px",
        margin: "0",
    },
    buttonNext: {
        backgroundColor: "var(--neo-black, #1a1814)",
        borderRadius: "0px",
        color: "var(--neo-white, #f9f6f0)",
        fontSize: "12px",
        fontWeight: 700,
        letterSpacing: "0.08em",
        textTransform: "uppercase" as const,
        padding: "8px 16px",
        border: "2px solid var(--neo-black, #1a1814)",
        fontFamily: "'Space Mono', monospace",
    },
    buttonBack: {
        color: "var(--neo-black, #1a1814)",
        fontSize: "12px",
        fontWeight: 700,
        marginRight: "8px",
        fontFamily: "'Space Mono', monospace",
        letterSpacing: "0.05em",
        textTransform: "uppercase" as const,
        background: "transparent",
        border: "none",
    },
    buttonSkip: {
        color: "oklch(0.5 0 0)",
        fontSize: "11px",
        fontFamily: "'Space Mono', monospace",
        letterSpacing: "0.05em",
        textTransform: "uppercase" as const,
        background: "transparent",
        border: "none",
    },
    buttonClose: {
        color: "var(--neo-white, #f9f6f0)",
        top: "8px",
        right: "8px",
    },
    spotlight: {
        borderRadius: "0px",
        border: "2px solid var(--neo-black, #1a1814)",
    },
    beacon: {
        display: "none",
    },
    tooltipFooter: {
        padding: "10px 16px",
        borderTop: "2px solid var(--neo-black, #1a1814)",
        margin: "0",
        gap: "8px",
    },
};

// Focused 3-step onboarding for new players — rules, stakes, matchmaking
const LOBBY_STEPS: Step[] = [
    {
        target: "#tour-game-rules",
        title: "Choose Your Rules",
        content: (
            <div style={{ fontFamily: "'Space Mono', monospace", fontSize: "13px" }}>
                <p style={{ marginBottom: "8px" }}>Each ruleset changes how pieces move and capture:</p>
                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <div><strong>🌍 International</strong> — mandatory captures, kings fly across the board</div>
                    <div><strong>🇺🇸 American</strong> — most familiar, kings move one square at a time</div>
                    <div><strong>🇧🇷 Brazilian</strong> — International rules on an 8×8 board</div>
                </div>
                <p style={{ marginTop: "8px", opacity: 0.65, fontSize: "12px" }}>Your opponent must accept the same rules — only matching stakes are paired.</p>
            </div>
        ),
        placement: "bottom" as const,
        disableBeacon: true,
    },
    {
        target: "#tour-stake",
        title: "How Stakes Work",
        content: (
            <div style={{ fontFamily: "'Space Mono', monospace", fontSize: "13px" }}>
                <p style={{ marginBottom: "8px" }}>Both players lock the same amount. Winner takes all.</p>
                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <div>• Stakes are held in a <strong>smart contract</strong> — not by Playmate</div>
                    <div>• Payout releases automatically when the game ends</div>
                    <div>• A <strong>0.5% fee</strong> is deducted from the prize pool</div>
                </div>
                <p style={{ marginTop: "8px", opacity: 0.65, fontSize: "12px" }}>$10 stake → winner receives $19.90</p>
            </div>
        ),
        placement: "bottom" as const,
        disableBeacon: true,
    },
    {
        target: "#tour-matchmaking",
        title: "Finding a Match",
        content: (
            <div style={{ fontFamily: "'Space Mono', monospace", fontSize: "13px" }}>
                <p style={{ marginBottom: "8px" }}>Two ways to start a game:</p>
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <div>
                        <strong>Auto</strong> — queues you against the next available player with matching stake and rules. Usually seconds.
                    </div>
                    <div>
                        <strong>Invite</strong> — generates a private code. Share it with a friend; they enter it to join your exact game.
                    </div>
                </div>
            </div>
        ),
        placement: "top" as const,
        disableBeacon: true,
    },
];

// Condensed navigation step shown on non-play views
const NAV_STEP: Step = {
    target: "#tour-navigation",
    title: "Navigation",
    content: (
        <div style={{ fontFamily: "'Space Mono', monospace", fontSize: "13px" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <div><strong>Play</strong> — PvP matches with USDC stakes</div>
                <div><strong>Tournaments</strong> — compete for prize pools</div>
                <div><strong>Practice</strong> — sharpen skills against AI</div>
                <div><strong>Account</strong> — wallet, history, settings</div>
            </div>
        </div>
    ),
    placement: "bottom" as const,
    disableBeacon: true,
};

const getTourSteps = (currentView: string): Step[] => {
    if (currentView === "play") return LOBBY_STEPS;
    return [NAV_STEP];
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

    useEffect(() => {
        setTourSteps(getTourSteps(currentView));
        setStepIndex(0);
    }, [currentView]);

    useEffect(() => {
        if (!isMounted) return;
        const tourCompleted = localStorage.getItem(TOUR_STORAGE_KEY);
        if (tourCompleted === "true") return;

        if (currentView === "play") {
            const timer = setTimeout(() => setRunTour(true), 800);
            return () => clearTimeout(timer);
        }
    }, [isMounted, currentView]);

    const handleJoyrideCallback = (data: CallBackProps) => {
        const { status, action, index, type } = data;

        if (type === "step:after") {
            setStepIndex(index + 1);
        }

        if (status === "finished" || status === "skipped" || action === "close") {
            setRunTour(false);
            localStorage.setItem(TOUR_STORAGE_KEY, "true");
        }

        if (type === "error") {
            setStepIndex(index + 1);
        }
    };

    if (!isMounted) return null;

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
                last: "Got It",
                next: "Next →",
                skip: "Skip",
            }}
            floaterProps={{
                disableAnimation: false,
            }}
        />
    );
}
