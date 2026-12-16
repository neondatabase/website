import Image from 'next/image';
import PropTypes from 'prop-types';

import Button from 'components/shared/button';
import Container from 'components/shared/container';
import SectionLabel from 'components/shared/section-label';

const IllustratedHero = ({ title, subtitle, hero }) => (
  <section
    aria-labelledby="page-title"
    className="border-b border-gray-new-15 bg-black-pure text-white"
  >
    <Container
      className="grid grid-cols-2 items-center gap-x-8 py-12 xl:py-10 md:grid-cols-1 md:gap-y-6 md:pt-12 md:pb-6"
      size="1344"
    >
      <div>
        {hero.label && <SectionLabel theme="white">{hero.label}</SectionLabel>}
        <h1
          className="mt-7 text-[clamp(2.5rem,4.35vw,3.875rem)] leading-[1.06] tracking-tighter text-balance first:mt-0 md:mt-5 sm:text-[2.25rem] xs:text-[2rem]"
          id="page-title"
        >
          {title}
        </h1>
        {subtitle && (
          <p className="mt-6 max-w-[530px] text-xl leading-normal tracking-extra-tight text-pretty text-gray-new-70 lg:text-lg md:mt-4 sm:text-base">
            {subtitle}
          </p>
        )}
        <Button
          className="mt-8 gap-2 text-black-pure lg:h-11 md:mt-6"
          theme="white-filled"
          size="new"
          to={hero.buttonUrl}
          tagName={hero.buttonTagName}
          withArrow
        >
          {hero.buttonText}
        </Button>
      </div>
      <Image
        className="h-auto w-full md:mx-auto md:max-w-[480px]"
        src={hero.image}
        width={700}
        height={580}
        alt={hero.alt}
        loading="eager"
        fetchPriority="high"
        unoptimized
      />
    </Container>
  </section>
);

IllustratedHero.propTypes = {
  title: PropTypes.string.isRequired,
  subtitle: PropTypes.string,
  hero: PropTypes.shape({
    label: PropTypes.string,
    buttonText: PropTypes.string.isRequired,
    buttonUrl: PropTypes.string.isRequired,
    buttonTagName: PropTypes.string,
    image: PropTypes.string.isRequired,
    alt: PropTypes.string.isRequired,
  }).isRequired,
};

export default IllustratedHero;
