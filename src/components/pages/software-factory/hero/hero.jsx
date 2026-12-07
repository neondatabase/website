import PropTypes from 'prop-types';

import Button from 'components/shared/button';
import Container from 'components/shared/container';
import SectionLabel from 'components/shared/section-label';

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

const Hero = ({
  label,
  title,
  definition,
  description,
  highlights = [],
  primaryAction,
  secondaryAction,
}) => {
  const actions = (
    <>
      <Button
        className="h-11 px-7 text-base font-medium tracking-extra-tight xl:h-10 xl:px-6 md:text-sm"
        theme="white-filled"
        to={primaryAction.url}
        tagName="Software Factory Hero"
      >
        {primaryAction.label}
      </Button>
      <Button
        className="h-11 px-7 text-base font-medium tracking-extra-tight xl:h-10 xl:px-6 md:text-sm"
        theme="outlined"
        to={secondaryAction.url}
        tagName="Software Factory Hero"
      >
        {secondaryAction.label}
      </Button>
    </>
  );

  return (
    <section className="hero pt-45.5 safe-paddings xl:pt-36 lg:pt-32 md:pt-24">
      <Container
        className="flex items-center justify-between gap-x-16 xl:gap-x-10 lg:flex-col lg:items-start"
        size="1344"
      >
        <div className="w-[46%] shrink-0 lg:w-full">
          <SectionLabel theme="white">{label}</SectionLabel>
          <h1 className="mt-5 max-w-144 text-[4.5rem] leading-none font-normal tracking-tighter text-white xl:text-[3.5rem] lg:max-w-none lg:text-[2.75rem] md:mt-4 md:text-[2rem] md:leading-dense">
            {title}
          </h1>
          <div className="mt-10 flex flex-wrap items-center gap-4 xl:mt-9 lg:hidden">{actions}</div>
        </div>
        <div className="w-full max-w-120 text-xl leading-snug tracking-extra-tight text-gray-new-60 xl:text-lg lg:mt-7 lg:max-w-176 md:mt-5 md:text-base">
          {/* The definition is the answer assistants quote, so it stays plain text in one <p>. */}
          <p>{highlightText(definition, highlights)}</p>
          <p className="mt-7 xl:mt-6 md:mt-4">{highlightText(description, highlights)}</p>
        </div>
        <div className="mt-8 hidden flex-wrap items-center gap-4 lg:flex md:mt-6 md:gap-3">
          {actions}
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
  description: PropTypes.string.isRequired,
  highlights: PropTypes.arrayOf(PropTypes.string),
  primaryAction: actionPropType.isRequired,
  secondaryAction: actionPropType.isRequired,
};

export default Hero;
