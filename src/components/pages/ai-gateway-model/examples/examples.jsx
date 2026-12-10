import PropTypes from 'prop-types';

import CodeBlock from 'components/shared/code-block';
import Container from 'components/shared/container';
import Link from 'components/shared/link';
import SectionLabel from 'components/shared/section-label';

import CodeTabs from './code-tabs';

const Examples = ({ content, examples, modelName, docsUrl }) => {
  if (examples.length === 0) return null;

  const tabs = examples.map(({ key, label }) => ({ key, label }));

  return (
    <section
      className="examples mt-40 safe-paddings xl:mt-32 lg:mt-24 md:mt-20"
      aria-labelledby="ai-gateway-model-examples-heading"
    >
      <Container size="1344">
        <SectionLabel className="mb-5" theme="white">
          {content.label}
        </SectionLabel>
        <h2
          className="max-w-272 text-[3.25rem] leading-none tracking-tighter text-pretty xl:text-5xl lg:text-4xl md:text-[2rem]"
          id="ai-gateway-model-examples-heading"
        >
          {content.title}
        </h2>
        <div className="mt-16 grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] items-start gap-x-32 xl:gap-x-12 lg:mt-12 lg:grid-cols-1 lg:gap-y-10 md:mt-10">
          <div className="flex flex-col gap-y-6 py-2 lg:py-0">
            <p className="text-[1.125rem] leading-normal tracking-extra-tight text-pretty text-gray-new-60 md:text-base">
              {content.description}
            </p>
            <ul className="flex flex-col gap-y-3 text-[1.0625rem] leading-normal tracking-extra-tight text-gray-new-60 md:text-base">
              {examples.map(({ key, label, install }) => (
                <li className="flex flex-wrap items-baseline gap-x-3" key={key}>
                  <span className="w-24 shrink-0 text-white">{label}</span>
                  {install ? (
                    <code className="font-mono text-[0.9375rem] text-gray-new-80">{install}</code>
                  ) : (
                    <span className="text-gray-new-50">no install</span>
                  )}
                </li>
              ))}
            </ul>
            <p className="text-[1.0625rem] leading-normal tracking-extra-tight text-pretty text-gray-new-60 md:text-base">
              <Link
                className="text-white underline decoration-gray-new-40 underline-offset-3 transition-colors duration-200 hover:text-gray-new-80"
                to={docsUrl}
              >
                {content.docsLinkText}
              </Link>
            </p>
          </div>
          <CodeTabs tabs={tabs} groupLabel={`${modelName} code examples`}>
            {examples.map(({ key, lang, code }) => (
              <CodeBlock
                className="highlighted-code border-0 [&_code]:text-base [&_code]:leading-normal [&_code]:tracking-tighter md:[&_code]:text-sm [&_code_.line]:mx-5 md:[&_code_.line]:mx-4 [&>pre]:py-6"
                copyButtonClassName="visible opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-45"
                key={key}
              >
                <code className={`language-${lang}`}>{code}</code>
              </CodeBlock>
            ))}
          </CodeTabs>
        </div>
      </Container>
    </section>
  );
};

Examples.propTypes = {
  content: PropTypes.shape({
    label: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired,
    description: PropTypes.string.isRequired,
    docsLinkText: PropTypes.string.isRequired,
  }).isRequired,
  examples: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      lang: PropTypes.string.isRequired,
      install: PropTypes.string,
      code: PropTypes.string.isRequired,
    })
  ).isRequired,
  modelName: PropTypes.string.isRequired,
  docsUrl: PropTypes.string.isRequired,
};

export default Examples;
