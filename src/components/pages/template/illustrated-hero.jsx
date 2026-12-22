import clsx from 'clsx';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import PropTypes from 'prop-types';

import Button from 'components/shared/button';
import Container from 'components/shared/container';
import SectionLabel from 'components/shared/section-label';

// Width of the illustration panel in the design, used to turn pixel paddings into percentages
const PANEL_WIDTH = 656;
// Default top and bottom padding of the panel, in design pixels; a page can override it
const PANEL_PADDING_Y = 32;

// Animated illustrations, by the `animation` key in the page's `hero` frontmatter. Each one takes
// the place of the static image.
const HERO_ANIMATIONS = {
  'large-databases': dynamic(() => import('./hero-animations/large-databases')),
};

const toPercent = (px) => `${((px / PANEL_WIDTH) * 100).toFixed(3)}%`;

const IllustratedHero = ({ title, subtitle, hero }) => {
  const {
    label,
    buttonText,
    buttonUrl,
    buttonTagName,
    image,
    alt,
    imageWidth = 700,
    imageHeight = 580,
    panel = false,
    panelPaddingY = PANEL_PADDING_Y,
    minHeight,
    animation,
  } = hero;
  const HeroAnimation = HERO_ANIMATIONS[animation];

  const illustration = HeroAnimation ? (
    <HeroAnimation alt={alt} />
  ) : (
    <Image
      className={clsx('h-auto w-full', !panel && 'md:mx-auto md:max-w-[480px]')}
      src={image}
      width={imageWidth}
      height={imageHeight}
      alt={alt}
      loading="eager"
      fetchPriority="high"
      unoptimized
    />
  );

  return (
    <section
      aria-labelledby="page-title"
      className="border-b border-gray-new-15 bg-black-pure text-white"
    >
      <Container
        className={clsx(
          'grid grid-cols-2 items-center gap-x-8 py-12 xl:py-10 md:grid-cols-1 md:gap-y-6 md:pt-12 md:pb-6',
          // Optional fixed hero height from the page, dropped once the layout stacks on mobile
          minHeight && 'min-h-(--hero-min-height) md:min-h-0'
        )}
        // The section's 1px bottom border counts toward the hero height
        style={minHeight ? { '--hero-min-height': `${minHeight - 1}px` } : undefined}
        size="1344"
      >
        <div>
          {label && <SectionLabel theme="white">{label}</SectionLabel>}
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
            className={clsx('mt-8 text-black-pure lg:h-11 md:mt-6', !panel && 'gap-2')}
            theme="white-filled"
            size="new"
            to={buttonUrl}
            tagName={buttonTagName}
            withArrow={!panel}
          >
            {buttonText}
          </Button>
        </div>
        {panel ? (
          // The panel hugs the illustration and is centered against the text column
          <div className="md:mx-auto md:w-full md:max-w-[480px]">
            <div
              className="flex items-center justify-center bg-[#131415] bg-[repeating-linear-gradient(90deg,rgba(163,163,163,0.02)_0_1.6384px,transparent_1.6384px_6.5536px)]"
              style={{
                paddingInline: toPercent((PANEL_WIDTH - imageWidth) / 2),
                paddingBlock: toPercent(panelPaddingY),
              }}
            >
              {illustration}
            </div>
          </div>
        ) : (
          illustration
        )}
      </Container>
    </section>
  );
};

IllustratedHero.propTypes = {
  title: PropTypes.string.isRequired,
  subtitle: PropTypes.string,
  hero: PropTypes.shape({
    label: PropTypes.string,
    buttonTagName: PropTypes.string,
    buttonText: PropTypes.string.isRequired,
    buttonUrl: PropTypes.string.isRequired,
    image: PropTypes.string.isRequired,
    alt: PropTypes.string.isRequired,
    imageWidth: PropTypes.number,
    imageHeight: PropTypes.number,
    panel: PropTypes.bool,
    panelPaddingY: PropTypes.number,
    minHeight: PropTypes.number,
    animation: PropTypes.string,
  }).isRequired,
};

export default IllustratedHero;
