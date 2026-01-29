#!/bin/bash
cd apps/promo-videos

echo "Rendering HighStakesThriller..."
npx remotion render src/index.ts HighStakesThriller --output out/HighStakesThriller.mp4

echo "Rendering PureSkill..."
npx remotion render src/index.ts PureSkill --output out/PureSkill.mp4

echo "Rendering SocialFlex..."
npx remotion render src/index.ts SocialFlex --output out/SocialFlex.mp4

echo "Rendering BrutalistPromo..."
npx remotion render src/index.ts BrutalistPromo --output out/BrutalistPromo.mp4

echo "Rendering TournamentHype..."
npx remotion render src/index.ts TournamentHype --output out/TournamentHype.mp4

echo "All videos rendered to apps/promo-videos/out/"