import PropTypes from 'prop-types';

import Button from 'components/shared/button';
import Container from 'components/shared/container';
import SectionLabel from 'components/shared/section-label';

import Illustration from './illustration';

// Wraps each highlighted phrase in a white span and leaves the rest of the text as is.
const highlightText = (text, highlights) => {
  const found = highlights
    .map((phrase) => ({ phrase, index: text.indexOf(phrase) }))
    .filter(({ index }) => index !== -1)
    .sort((a, b) => a.index - b.index);

  const parts = [];
  let cursor = 0;
  found.forEach(({ phrase, index }) => {
    if (index < cursor) return;
    if (index > cursor) parts.push(text.slice(cursor, index));
    parts.push(
      <span className="text-white" key={index}>
        {phrase}
      </span>
    );
    cursor = index + phrase.length;
  });
  if (cursor < text.length) parts.push(text.slice(cursor));

  return parts;
};

const Hero = ({ label, title, definition, highlights = [], primaryAction, secondaryAction }) => {
  const buttonClassName =
    'h-11 px-7 text-base font-medium tracking-extra-tight xl:h-10 xl:px-6 md:text-sm';

  // Title on the left, the definition with the buttons under it on the right, then the
  // illustration across the full width, as in the /lakebase hero. The definition answers
  // "what is a software factory" before anything else on the page.
  return (
    <section className="hero pt-[146px] safe-paddings xl:pt-[122px] lg:pt-[98px] md:pt-24">
      <Container size="1344">
        <div className="flex items-end justify-between gap-x-16 xl:flex-col xl:items-start">
          {/* The label stays with the title, so the text on the right can't push them apart. */}
          <div>
            <SectionLabel theme="white">{label}</SectionLabel>
            <h1 className="mt-5 max-w-144 text-[4.5rem] leading-none font-normal tracking-tighter text-white xl:max-w-none xl:text-[3.5rem] lg:text-[2.75rem] md:mt-4 md:text-[2rem] md:leading-dense">
              {title}
            </h1>
          </div>
          <div className="w-full max-w-120 shrink-0 xl:mt-6 xl:max-w-176 xl:shrink md:mt-5">
            {/* The definition is the answer assistants quote, so it stays plain text in one <p>. */}
            <p className="text-base leading-snug tracking-extra-tight text-gray-new-60 xl:text-lg md:text-base">
              {highlightText(definition, highlights)}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-4 xl:mt-7 md:mt-6 md:gap-3">
              <Button
                className={buttonClassName}
                theme="white-filled"
                to={primaryAction.url}
                tagName="Software Factory Hero"
              >
                {primaryAction.label}
              </Button>
              <Button
                className={buttonClassName}
                theme="outlined"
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
  highlights: PropTypes.arrayOf(PropTypes.string),
  primaryAction: actionPropType.isRequired,
  secondaryAction: actionPropType.isRequired,
};

export default Hero;
