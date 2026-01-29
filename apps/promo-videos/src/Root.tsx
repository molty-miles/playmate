import { Composition } from 'remotion';
import { HighStakesThriller } from './components/HighStakesThriller';
import { PureSkill } from './components/PureSkill';
import { SocialFlex } from './components/SocialFlex';
import { BrutalistPromo } from './components/BrutalistPromo';
import { TournamentHype } from './components/TournamentHype';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="HighStakesThriller"
        component={HighStakesThriller}
        durationInFrames={660} // 22 seconds * 30fps
        fps={30}
        width={1080}
        height={1920} // Vertical format
      />
      <Composition
        id="PureSkill"
        component={PureSkill}
        durationInFrames={540} // 18 seconds * 30fps
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="SocialFlex"
        component={SocialFlex}
        durationInFrames={510} // 17 seconds * 30fps
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="BrutalistPromo"
        component={BrutalistPromo}
        durationInFrames={480} // 16 seconds * 30fps
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="TournamentHype"
        component={TournamentHype}
        durationInFrames={540} // 18 seconds * 30fps
        fps={30}
        width={1080}
        height={1920}
      />
    </>
  );
};
