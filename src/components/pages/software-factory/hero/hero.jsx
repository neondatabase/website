import PropTypes from 'prop-types';

import Button from 'components/shared/button';
import Container from 'components/shared/container';
import SectionLabel from 'components/shared/section-label';

import Illustration from './illustration';

const Hero = ({ label, title, definition, primaryAction, secondaryAction }) => {
  // The same buttons as the /lakebase hero (`size="new"`), stretched once they stack.
  const buttonClassName = '@max-[24rem]/hero-actions:w-full';

  // Label, title, and the definition under it on the left, the buttons on the right at
  // the bottom of the text, as in the /lakebase hero. Then the illustration across the
  // full width. The definition answers "what is a software factory" before anything else.
  return (
    <section className="hero pt-36 safe-paddings xl:pt-30 lg:pt-28">
      <Container size="1344">
        <div className="flex items-end justify-between gap-x-16 lg:flex-col lg:items-start">
          <div className="min-w-0">
            <SectionLabel theme="white">{label}</SectionLabel>
            <h1 className="mt-5 max-w-200 text-[4rem] leading-none font-normal tracking-tighter text-balance text-white xl:text-[3.5rem] lg:text-[2.75rem] md:mt-4 md:text-[2.25rem] md:leading-dense">
              {title}
            </h1>
            {/* The definition is the answer assistants quote, so it stays plain text in one <p>. */}
            <p className="mt-7 max-w-176 text-xl leading-snug tracking-extra-tight text-pretty text-gray-new-80 lg:mt-6 lg:text-lg md:mt-5 md:text-base">
              {definition}
            </p>
          </div>
          {/* Once the buttons no longer fit side by side, they stack and stretch to the full
              width. The wrapper measures the width it has only under the text (`lg`), where it
              spans the column; beside the text it is as wide as the buttons. 24rem is the two
              buttons at their small size with the 12px gap between them. */}
          <div className="shrink-0 lg:@container/hero-actions lg:mt-7 lg:w-full md:mt-6">
            <div className="flex items-center gap-5 @max-[24rem]/hero-actions:flex-col @max-[24rem]/hero-actions:items-stretch sm:gap-3">
              <Button
                className={buttonClassName}
                theme="white-filled"
                size="new"
                to={primaryAction.url}
                tagName="Software Factory Hero"
              >
                {primaryAction.label}
              </Button>
              <Button
                className={buttonClassName}
                theme="outlined"
                size="new"
                to={secondaryAction.url}
                tagName="Software Factory Hero"
              >
                {secondaryAction.label}
              </Button>
            </div>
          </div>
        </div>
        <div className="mt-12 md:mt-10">
          <Illustration />
        </div>
      </Container>
    </section>
  );
};

const actionPropType = PropTypes.shape({
  label: PropTypes.string.isRequired,
  url: PropTypes.string.isRequired,
});

Hero.propTypes = {
  label: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  definition: PropTypes.string.isRequired,
  primaryAction: actionPropType.isRequired,
  secondaryAction: actionPropType.isRequired,
};

export default Hero;
