import clsx from 'clsx';
import Image from 'next/image';
import PropTypes from 'prop-types';

import HeroAnimation from 'components/pages/use-cases/hero-animation';
import Button from 'components/shared/button';
import Container from 'components/shared/container';
import SectionLabel from 'components/shared/section-label';

// Width of the illustration panel in the design, used to turn pixel paddings into percentages
const PANEL_WIDTH = 656;
// Default top and bottom padding of the panel, in design pixels; a page can override it
const PANEL_PADDING_Y = 32;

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
    titleLines,
  } = hero;

  const illustration = animation ? (
    <HeroAnimation name={animation} alt={alt} />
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
            {titleLines
              ? titleLines.map((line, index) => (
                  <span className="block xl:inline" key={line}>
                    {index > 0 && ' '}
                    {line}
                  </span>
                ))
              : title}
          </h1>
          {subtitle && (
            <p className="mt-6 max-w-[530px] text-xl leading-normal tracking-extra-tight text-pretty text-gray-new-70 lg:text-lg md:mt-4 sm:text-base">
              {subtitle}
            </p>
          )}
          <Button
            className={clsx('mt-8 text-black-pure lg:h-11 md:mt-6', !animation && 'gap-2')}
            theme="white-filled"
            size="new"
            to={buttonUrl}
            tagName={buttonTagName}
            withArrow={!animation}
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
    buttonText: PropTypes.string.isRequired,
    buttonUrl: PropTypes.string.isRequired,
    buttonTagName: PropTypes.string,
    image: PropTypes.string.isRequired,
    alt: PropTypes.string.isRequired,
    imageWidth: PropTypes.number,
    imageHeight: PropTypes.number,
    panel: PropTypes.bool,
    panelPaddingY: PropTypes.number,
    minHeight: PropTypes.number,
    // Name of an animated illustration that replaces the image
    animation: PropTypes.string,
    // The title split into lines, for a heading with fixed line breaks on desktop
    titleLines: PropTypes.arrayOf(PropTypes.string),
  }).isRequired,
};

export default IllustratedHero;
