'use client';

import dynamic from 'next/dynamic';
import PropTypes from 'prop-types';

const AnimatedDiagram = dynamic(() => import('./animated-diagram'), { ssr: false });

const Illustration = ({ description }) => (
  <div className="w-full overflow-hidden" role="img" aria-label={description}>
    <div className="relative aspect-[672/251] w-full overflow-hidden bg-[#151617] sm:w-[110%] sm:max-w-none sm:translate-x-[-3.6%]">
      <AnimatedDiagram />
    </div>
  </div>
);

Illustration.propTypes = {
  description: PropTypes.string.isRequired,
};

export default Illustration;
