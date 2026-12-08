'use client';

import dynamic from 'next/dynamic';

const AnimatedFactory = dynamic(() => import('./animated-factory'), { ssr: false });

// The text inside the animation is decorative, so this label is its only description.
const DESCRIPTION =
  'A Slack request moves into the software factory. The orchestrator plans the change, branches production, builds, and verifies with CI, then sends out a pull request that an engineer approves.';

const Illustration = () => (
  <div className="w-full overflow-hidden" role="img" aria-label={DESCRIPTION}>
    <div className="relative aspect-[672/251] w-full overflow-hidden bg-[#131415] sm:aspect-[21/11]">
      <AnimatedFactory />
    </div>
  </div>
);

export default Illustration;
