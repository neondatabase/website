import Image from 'next/image';
import PropTypes from 'prop-types';

import Container from 'components/shared/container';
import ProgramForm from 'components/shared/program-form';
import SectionLabel from 'components/shared/section-label';
import formPattern from 'images/pages/contact-sales/form-pattern.png';

import ProjectMarquee from './project-marquee';

const Hero = ({ title, subtitle }) => (
  <section className="hero relative overflow-hidden pt-43.5 safe-paddings xl:pt-36 lg:pt-28 md:pt-24">
    <Container
      className="grid grid-cols-[minmax(0,7fr)_minmax(0,6fr)] grid-rows-[1fr_auto] items-start gap-x-24 xl:grid-cols-2 xl:gap-x-12 lg:grid-cols-1 lg:grid-rows-none lg:gap-y-12"
      size="1344"
    >
      <div className="flex min-w-0 flex-col items-start">
        <SectionLabel theme="white">For maintainers</SectionLabel>
        <h1 className="mt-5 text-6xl leading-dense tracking-tighter text-balance xl:text-5xl lg:max-w-2xl md:mt-4 md:text-4xl">
          {title}
        </h1>
        <p className="mt-6 max-w-142 text-lg leading-normal tracking-extra-tight text-pretty text-gray-new-70 xl:text-base lg:max-w-xl md:mt-5">
          {subtitle} We sponsor SDKs, Postgres clients, web frameworks, programming languages, and
          open source apps that run on Neon.
        </p>
      </div>
      <ProjectMarquee className="col-start-1 row-start-2 pt-14 lg:col-auto lg:row-auto lg:pt-0" />
      <div className="col-start-2 row-span-2 row-start-1 min-w-0 lg:col-auto lg:row-auto">
        <ProgramForm
          className="isolate my-0 overflow-hidden px-8 pt-7 pb-14 xl:px-6 md:px-5 md:pt-6 md:pb-20 sm:px-5 sm:pb-20"
          type="openSource"
        >
          <Image
            className="pointer-events-none absolute right-0 bottom-0 -z-10 h-57 w-144 max-w-none [mask-image:linear-gradient(to_right,transparent,black)] md:h-auto md:w-88"
            src={formPattern}
            alt=""
            width={576}
            height={228}
            priority
          />
        </ProgramForm>
      </div>
    </Container>
  </section>
);

Hero.propTypes = {
  title: PropTypes.string.isRequired,
  subtitle: PropTypes.string.isRequired,
};

export default Hero;
