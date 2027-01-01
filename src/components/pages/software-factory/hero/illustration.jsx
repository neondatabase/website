'use client';

import dynamic from 'next/dynamic';

const AnimatedFactory = dynamic(() => import('./animated-factory'), { ssr: false });

// The text inside the animation is decorative, so this label is its only description.
const DESCRIPTION =
  'A Slack request moves into the software factory. The orchestrator plans the change, branches production, builds, and verifies with CI, then sends out a pull request that an engineer approves.';

const Illustration = () => (
  <div className="w-full overflow-hidden" role="img" aria-label={DESCRIPTION}>
    {/* One scene at every size, scaled down as a whole, as in the /lakebase hero. */}
    <div className="relative aspect-[672/251] w-full overflow-hidden bg-[#131415] sm:w-[110%] sm:max-w-none sm:translate-x-[-3.6%]">
      <AnimatedFactory />
    </div>
  </div>
);

export default Illustration;
