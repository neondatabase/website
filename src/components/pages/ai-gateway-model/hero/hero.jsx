import PropTypes from 'prop-types';

import BackendHero from 'components/pages/backend-platform/hero';
import CodeBlock from 'components/shared/code-block';

// The hero illustration is the first verified example for the model (the AI SDK
// one), so the snippet a reader copies from the top of the page is the same one
// /models serves and the model docs test against.
const HeroCode = ({ example, modelName }) => (
  <div
    className="w-full overflow-hidden border border-gray-new-20 bg-[#151617]"
    role="group"
    aria-label={`${example.label} example calling ${modelName} through Neon AI Gateway`}
  >
    <div className="flex h-11 items-center justify-between border-b border-gray-new-20 bg-gray-new-10 px-5 text-sm leading-none tracking-extra-tight text-gray-new-60">
      <span>{example.filename}</span>
      <span>{example.label}</span>
    </div>
    <CodeBlock
      className="highlighted-code border-0 [&_code]:text-base [&_code]:leading-normal [&_code]:tracking-tighter md:[&_code]:text-sm [&_code_.line]:mx-5 md:[&_code_.line]:mx-4 [&>pre]:bg-[#151617]! [&>pre]:py-6"
      copyButtonClassName="visible opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-45"
    >
      <code className={`language-${example.lang}`}>{example.code}</code>
    </CodeBlock>
  </div>
);

HeroCode.propTypes = {
  example: PropTypes.shape({
    label: PropTypes.string.isRequired,
    lang: PropTypes.string.isRequired,
    filename: PropTypes.string,
    code: PropTypes.string.isRequired,
  }).isRequired,
  modelName: PropTypes.string.isRequired,
};

const Hero = ({ content, example, modelName }) => (
  <>
    <BackendHero
      className="hero relative pt-40"
      content={content}
      headingClassName="max-w-240 2xl:text-[4rem] xl:max-w-196 lg:max-w-172 md:max-w-136"
      headingId="ai-gateway-model-hero-heading"
      headingRowClassName="mt-5.5 gap-x-16 xl:flex-col xl:items-start xl:gap-y-8 md:mt-5"
      illustration={
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] items-start gap-x-16 xl:gap-x-10 lg:grid-cols-1 lg:gap-y-10">
          <p className="max-w-120 pt-2 text-[1.25rem] leading-normal tracking-extra-tight text-pretty text-gray-new-60 lg:max-w-none lg:text-[1.125rem] md:text-base">
            {content.description}
          </p>
          {example ? <HeroCode example={example} modelName={modelName} /> : null}
        </div>
      }
      illustrationClassName="mt-13 lg:mt-10"
      logosClassName="relative"
      testIdPrefix="ai-gateway-model"
    />
  </>
);

Hero.propTypes = {
  content: PropTypes.shape({
    label: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired,
    titleLines: PropTypes.arrayOf(PropTypes.string),
    description: PropTypes.string.isRequired,
    primaryAction: PropTypes.object.isRequired,
    secondaryAction: PropTypes.object.isRequired,
  }).isRequired,
  example: PropTypes.object,
  modelName: PropTypes.string.isRequired,
};

export default Hero;
