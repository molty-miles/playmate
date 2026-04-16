"use client";

import { useEffect } from "react";
import { Viewport } from "./Viewport";
import { World } from "./World";
import { FloatingNav } from "./FloatingNav";
import { CommandBar } from "./CommandBar";
import { Notifications } from "./Notifications";
import { LobbyZoneWrapper, TournamentZone, LiveZone, PracticeZone, ProfileZone } from "./zones/PlaceholderZones";
import { useHashSync } from "@/hooks/useHashSync";

export function GameWorld() {
  useHashSync();

  return (
    <>
      <Viewport>
        <World>
          <div
            className="absolute"
            style={{
              width: "300vw",
              height: "300vh",
              left: "-100vw",
              top: "-100vh",
            }}
          >
            <div
              className="absolute"
              style={{ left: "100vw", top: "100vh" }}
            >
              <LobbyZoneWrapper zoneId="lobby" />
            </div>

            <div
              className="absolute"
              style={{ left: "100vw", top: "calc(100vh - 900px)" }}
            >
              <TournamentZone zoneId="tournaments" />
            </div>

            <div
              className="absolute"
              style={{ left: "calc(100vw + 900px)", top: "100vh" }}
            >
              <LiveZone zoneId="live" />
            </div>

            <div
              className="absolute"
              style={{ left: "calc(100vw - 900px)", top: "100vh" }}
            >
              <PracticeZone zoneId="practice" />
            </div>

            <div
              className="absolute"
              style={{ left: "100vw", top: "calc(100vh + 900px)" }}
            >
              <ProfileZone zoneId="profile" />
            </div>
          </div>
        </World>

        <FloatingNav />
      </Viewport>

      <CommandBar />
      <Notifications />
    </>
  );
}
