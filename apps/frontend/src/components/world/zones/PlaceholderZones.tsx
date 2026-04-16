"use client";

import { ZoneContainer } from "../World";
import { LobbyZone } from "./LobbyZone";
import { TournamentZone as TournamentZoneComponent } from "./TournamentZone";
import { LiveZone as LiveZoneComponent } from "./LiveZone";
import { PracticeZone as PracticeZoneComponent } from "./PracticeZone";
import { ProfileZone as ProfileZoneComponent } from "./ProfileZone";

interface ZoneProps {
  zoneId: string;
}

export function LobbyZoneWrapper({ zoneId }: ZoneProps) {
  return (
    <ZoneContainer zoneId={zoneId} className="w-full h-full overflow-hidden">
      <LobbyZone />
    </ZoneContainer>
  );
}

export function TournamentZone({ zoneId }: ZoneProps) {
  return (
    <ZoneContainer zoneId={zoneId} className="w-full h-full overflow-auto">
      <TournamentZoneComponent zoneId={zoneId} />
    </ZoneContainer>
  );
}

export function LiveZone({ zoneId }: ZoneProps) {
  return (
    <ZoneContainer zoneId={zoneId} className="w-full h-full overflow-auto">
      <LiveZoneComponent zoneId={zoneId} />
    </ZoneContainer>
  );
}

export function PracticeZone({ zoneId }: ZoneProps) {
  return (
    <ZoneContainer zoneId={zoneId} className="w-full h-full overflow-auto">
      <PracticeZoneComponent zoneId={zoneId} />
    </ZoneContainer>
  );
}

export function ProfileZone({ zoneId }: ZoneProps) {
  return (
    <ZoneContainer zoneId={zoneId} className="w-full h-full overflow-auto">
      <ProfileZoneComponent zoneId={zoneId} />
    </ZoneContainer>
  );
}
