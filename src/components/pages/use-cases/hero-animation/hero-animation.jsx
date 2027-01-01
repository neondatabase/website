'use client';

import dynamic from 'next/dynamic';
import PropTypes from 'prop-types';

// Each animation is a separate chunk, so a page loads only the one it shows.
const ANIMATIONS = {
  'full-stack-apps': { Animation: dynamic(() => import('./full-stack-apps')), framed: true },
  'branching-workflows': {
    Animation: dynamic(() => import('./branching-workflows')),
    framed: true,
  },
  'bursty-workloads': { Animation: dynamic(() => import('./bursty-workloads')), framed: true },
  'ai-agents': {
    Animation: dynamic(() => import('components/pages/template/hero-animations/ai-agents')),
  },
  platforms: {
    Animation: dynamic(() => import('components/pages/template/hero-animations/platforms')),
  },
  'agent-plan': {
    Animation: dynamic(() => import('components/pages/template/hero-animations/agent-plan')),
  },
  'large-databases': {
    Animation: dynamic(() => import('components/pages/template/hero-animations/large-databases')),
  },
};

const HeroAnimation = ({ name, alt }) => {
  const animation = ANIMATIONS[name];

  if (!animation) {
    throw new Error(`Unknown hero animation "${name}"`);
  }

  const { Animation, framed } = animation;
  if (!framed) return <Animation alt={alt} />;

  return (
    <div
      className="relative isolate aspect-[656/544] w-full overflow-hidden bg-gray-new-8 select-none md:mx-auto md:max-w-[480px]"
      role="img"
      aria-label={alt}
    >
      <Animation />
    </div>
  );
};

HeroAnimation.propTypes = {
  name: PropTypes.oneOf(Object.keys(ANIMATIONS)).isRequired,
  alt: PropTypes.string.isRequired,
};

export default HeroAnimation;
