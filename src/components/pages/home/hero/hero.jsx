import BuildYourBackend from 'components/pages/home/build-your-backend';
import Container from 'components/shared/container';
import Link from 'components/shared/link';
import Logos from 'components/shared/logos';
import SectionLabel from 'components/shared/section-label';
import lakebaseUnderline from 'images/pages/home/hero/lakebase-underline.svg';

import CopyPromptPill from './copy-prompt-pill';

const logos = [
  'replit',
  'outfront',
  'doordash',
  'bcg',
  'pepsi',
  'retool',
  'meta',
  'bitso',
  'framer',
];

const LAKEBASE_UNDERLINE_STYLE = {
  backgroundColor: 'currentColor',
  maskImage: `url(${lakebaseUnderline.src})`,
  maskRepeat: 'no-repeat',
  maskSize: '100% 100%',
  WebkitMaskImage: `url(${lakebaseUnderline.src})`,
  WebkitMaskRepeat: 'no-repeat',
  WebkitMaskSize: '100% 100%',
};

const Hero = () => (
  <section className="hero mt-16 safe-paddings lg:mt-14">
    <Container className="pt-24 pb-2 lg:pt-20 md:px-5! md:pt-15" size="1600">
      <Link href="#built-by">
        <SectionLabel theme="white" icon="databricks">
          NEON IS PART OF THE DATABRICKS PLATFORM
        </SectionLabel>
      </Link>

      <h1 className="mt-5 max-w-288 text-[4rem] leading-dense tracking-tighter text-balance 2xl:text-[3.5rem] xl:max-w-244 xl:text-[3.25rem]/dense lg:max-w-200 lg:text-[2.5rem]/dense md:mt-4 md:text-[2.625rem]/dense sm:text-[2rem]/dense">
        The backend for apps and agents, built to scale on{' '}
        <Link className="group relative inline-block text-inherit" to="#architecture" smoothScroll>
          Lakebase
          <span
            className="absolute bottom-px left-0 h-0.5 w-full opacity-40 transition-opacity duration-150 group-hover:opacity-80 group-focus-visible:opacity-80 motion-reduce:transition-none"
            style={LAKEBASE_UNDERLINE_STYLE}
            aria-hidden="true"
          />
        </Link>{' '}
        Postgres.
      </h1>

      <CopyPromptPill className="mt-8 lg:mt-7" />

      <div className="mt-28 3xl:mt-20 md:mt-15" id="build-your-backend">
        <BuildYourBackend />
      </div>

      <div className="relative mt-11 border-t border-gray-new-20 pt-10 select-none lg:mt-10 md:mt-9 sm:mt-8 sm:pt-8">
        <Logos className="max-w-full p-0!" logos={logos} size="md" />
      </div>
    </Container>
  </section>
);

export default Hero;
