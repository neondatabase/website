import Image from 'next/image';
import PropTypes from 'prop-types';

import { examplePropType } from 'components/pages/examples/example-card';
import Button from 'components/shared/button';
import Container from 'components/shared/container';
import Link from 'components/shared/link';
import { EXAMPLE_SERVICES, EXAMPLES_PATHNAME, examplePageHref } from 'constants/examples';
import ArrowBackIcon from 'icons/arrow-back.inline.svg';

const DETAIL_LABEL_CLASS_NAME =
  'font-mono text-xs leading-none font-medium tracking-tight text-gray-new-50 uppercase';

const BUTTON_CLASS_NAME = 'h-10 px-6 text-[15px] font-medium tracking-extra-tight';

const Section = ({ title, children }) => (
  <section className="mt-14 md:mt-10">
    <h2 className="text-[28px] leading-tight tracking-tighter md:text-2xl">{title}</h2>
    <div className="mt-4 text-base leading-normal tracking-extra-tight text-gray-new-80">
      {children}
    </div>
  </section>
);

Section.propTypes = {
  title: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired,
};

const DetailRow = ({ label, children }) => (
  <div className="flex flex-col gap-2.5 border-t border-gray-new-20 py-4 last:pb-0">
    <dt className={DETAIL_LABEL_CLASS_NAME}>{label}</dt>
    <dd className="text-[15px] leading-snug tracking-extra-tight text-white">{children}</dd>
  </div>
);

DetailRow.propTypes = {
  label: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired,
};

const ExampleSidebar = ({ example }) => (
  <div className="sticky top-24 flex flex-col gap-6 lg:static">
    {(example.liveUrl || example.repoUrl) && (
      <div className="flex flex-wrap gap-3 border border-gray-new-20 bg-[#080808] p-5">
        {example.liveUrl && (
          <Button
            className={BUTTON_CLASS_NAME}
            theme="white-filled"
            to={example.liveUrl}
            target="_blank"
            rel="noopener noreferrer"
            tagName={`Example ${example.slug} Live Demo`}
          >
            Open live demo
          </Button>
        )}
        {example.repoUrl && (
          <Button
            className={BUTTON_CLASS_NAME}
            theme="outlined-new"
            to={example.repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            tagName={`Example ${example.slug} Source`}
          >
            View code on GitHub
          </Button>
        )}
      </div>
    )}
    <dl>
      <DetailRow label="Neon services">
        <ul className="flex flex-col gap-2">
          {example.services.map((id) => {
            const service = EXAMPLE_SERVICES[id];
            return (
              <li key={id} className="flex items-baseline justify-between gap-4">
                {service.page ? (
                  <Link to={service.page} theme="green">
                    {service.label}
                  </Link>
                ) : (
                  <span>{service.label}</span>
                )}
                <Link className="text-sm" to={service.docs} theme="gray-70">
                  Docs<span className="sr-only"> for {service.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </DetailRow>
    </dl>
  </div>
);

ExampleSidebar.propTypes = {
  example: examplePropType.isRequired,
};

const PagerLink = ({ label, title, href, isNext }) => (
  <Link
    className={`group flex min-w-0 items-center justify-between gap-6 border border-gray-new-20 py-4 transition-colors duration-200 hover:border-gray-new-40 ${
      isNext
        ? 'col-start-1 pr-4 pl-5'
        : 'col-start-2 flex-row-reverse pr-5 pl-4 text-right sm:col-start-1'
    }`}
    to={href}
  >
    <span className={`flex min-w-0 flex-col ${isNext ? '' : 'items-end'}`}>
      <span className="text-xs leading-normal text-gray-new-50">{label}</span>
      <span className="w-full truncate text-base leading-normal text-white">{title}</span>
    </span>
    <ArrowBackIcon
      className={`shrink-0 text-gray-new-60 ${isNext ? 'rotate-180' : ''}`}
      aria-hidden
    />
  </Link>
);

PagerLink.propTypes = {
  label: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  href: PropTypes.string.isRequired,
  isNext: PropTypes.bool,
};

const ExampleDetail = ({ example, related = [], previous = null, next = null }) => (
  <Container
    className="grid w-full grid-cols-12 gap-x-8 pt-[88px] pb-[120px] xl:pt-16 xl:pb-24 lg:flex lg:flex-col lg:gap-y-10 lg:pt-11 lg:pb-20 md:pt-8 md:pb-[72px]"
    size="1280"
  >
    <header className="col-span-8 row-start-1 max-w-[704px]">
      <Link
        className="mb-8 flex w-fit items-center gap-1 text-sm leading-none tracking-extra-tight text-gray-new-50 transition-colors duration-200 hover:text-white"
        to={EXAMPLES_PATHNAME}
      >
        <ArrowBackIcon />
        Example apps
      </Link>
      <p className={`${DETAIL_LABEL_CLASS_NAME} mb-4`}>{example.name}</p>
      <h1 className="text-5xl leading-dense font-normal tracking-tighter text-balance lg:text-[36px] md:text-[32px]">
        {example.title}
      </h1>
      <p className="mt-5 text-lg leading-normal tracking-extra-tight text-gray-new-60 md:text-base">
        {example.tagline}
      </p>
    </header>

    <aside className="col-span-4 col-start-9 row-span-2 row-start-1 lg:w-full lg:max-w-[704px]">
      <ExampleSidebar example={example} />
    </aside>

    <article className="col-span-8 row-start-2 max-w-[704px]">
      <div className="relative mt-10 aspect-[16/10] overflow-hidden border border-gray-new-20 bg-black-pure lg:mt-0">
        <Image
          className="object-contain"
          src={example.image}
          alt={`Screenshot of ${example.name}`}
          sizes="(max-width: 767px) 100vw, 704px"
          priority
          fill
        />
      </div>

      <Section title="What it does">
        <p>{example.about}</p>
      </Section>

      <Section title="How it's built">
        <ul className="list-disc space-y-2 pl-5">
          {example.howItWorks.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Section>

      {related.length > 0 && (
        <Section title="Related examples">
          <ul className="space-y-2">
            {related.map((item) => (
              <li key={item.slug}>
                <Link to={examplePageHref(item.slug)} theme="green">
                  {item.title}
                </Link>
                <span className="text-gray-new-60"> ({item.name})</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <nav
        className="mt-14 grid grid-cols-2 gap-6 border-t border-gray-new-20 pt-8 md:mt-10 sm:grid-cols-1 sm:gap-4"
        aria-label="Other examples"
      >
        {next && (
          <PagerLink label="Next" title={next.title} href={examplePageHref(next.slug)} isNext />
        )}
        <PagerLink
          label="Previous"
          title={previous ? previous.title : 'All examples'}
          href={previous ? examplePageHref(previous.slug) : EXAMPLES_PATHNAME}
        />
      </nav>
    </article>
  </Container>
);

ExampleDetail.propTypes = {
  example: examplePropType.isRequired,
  related: PropTypes.arrayOf(examplePropType),
  previous: examplePropType,
  next: examplePropType,
};

export default ExampleDetail;
