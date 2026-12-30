import PropTypes from 'prop-types';
import { Fragment } from 'react';

import Button from 'components/shared/button';
import Container from 'components/shared/container';
import Logos from 'components/shared/logos';
import SectionLabel from 'components/shared/section-label';
import LINKS from 'constants/links';
import { cn } from 'utils/cn';

const DEFAULT_LOGOS = [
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

const Hero = ({
  className,
  content,
  dataFigmaNodeId = null,
  headingClassName = null,
  headingId,
  headingRowClassName = 'gap-x-12 xl:flex-col xl:items-start xl:gap-y-8',
  illustration,
  illustrationClassName,
  logos = DEFAULT_LOGOS,
  logosClassName,
  logosDataFigmaNodeId = null,
  logosStaticDesktop = false,
  testIdPrefix = null,
}) => {
  const titleLines = content.titleLines ?? [content.title];

  return (
    <section
      className={cn('safe-paddings xl:pt-36 lg:pt-32', className)}
      data-figma-node-id={dataFigmaNodeId}
      aria-labelledby={headingId}
    >
      <Container size="1344">
        <SectionLabel theme="white">{content.label}</SectionLabel>

        <div className={cn('mt-5 flex items-end justify-between', headingRowClassName)}>
          <h1
            className={cn(
              'text-[4.5rem] leading-dense tracking-tighter xl:text-[3.75rem] lg:text-[3rem] md:text-[2.5rem] sm:text-[2.25rem]',
              headingClassName
            )}
            id={headingId}
          >
            {titleLines.map((line, index) => (
              <Fragment key={line}>
                {index > 0 && (
                  <>
                    <br className="md:hidden" />{' '}
                  </>
                )}
                {line}
              </Fragment>
            ))}
          </h1>

          <div className="flex shrink-0 gap-x-5 sm:gap-x-3">
            <Button
              data-test={testIdPrefix ? `${testIdPrefix}-start-building` : undefined}
              theme="white-filled"
              size="new"
              to={LINKS[content.primaryAction.linkKey]}
            >
              {content.primaryAction.label}
            </Button>
            <Button
              data-test={testIdPrefix ? `${testIdPrefix}-read-docs` : undefined}
              theme="outlined"
              size="new"
              to={LINKS[content.secondaryAction.linkKey]}
            >
              {content.secondaryAction.label}
            </Button>
          </div>
        </div>

        {content.description && (
          <p className="mt-6 max-w-200 text-[1.25rem] leading-normal tracking-extra-tight text-pretty text-gray-new-60 lg:text-[1.125rem] md:mt-5">
            {content.description}
          </p>
        )}

        <div className={cn('mt-12 md:mt-10', illustrationClassName)}>{illustration}</div>

        {logos.length > 0 && (
          <div
            className={cn('mt-14 select-none lg:mt-12 md:mt-10', logosClassName)}
            data-figma-node-id={logosDataFigmaNodeId}
          >
            <Logos
              className="max-w-full p-0!"
              logos={logos}
              size="md"
              staticDesktop={logosStaticDesktop}
            />
          </div>
        )}
      </Container>
    </section>
  );
};

Hero.propTypes = {
  className: PropTypes.string.isRequired,
  content: PropTypes.shape({
    description: PropTypes.string,
    label: PropTypes.string.isRequired,
    primaryAction: PropTypes.shape({
      label: PropTypes.string.isRequired,
      linkKey: PropTypes.string.isRequired,
    }).isRequired,
    secondaryAction: PropTypes.shape({
      label: PropTypes.string.isRequired,
      linkKey: PropTypes.string.isRequired,
    }).isRequired,
    title: PropTypes.string.isRequired,
    titleLines: PropTypes.arrayOf(PropTypes.string),
  }).isRequired,
  dataFigmaNodeId: PropTypes.string,
  headingClassName: PropTypes.string,
  headingId: PropTypes.string.isRequired,
  headingRowClassName: PropTypes.string,
  illustration: PropTypes.node.isRequired,
  illustrationClassName: PropTypes.string,
  logos: PropTypes.arrayOf(PropTypes.string),
  logosClassName: PropTypes.string,
  logosDataFigmaNodeId: PropTypes.string,
  logosStaticDesktop: PropTypes.bool,
  testIdPrefix: PropTypes.string,
};

export default Hero;
