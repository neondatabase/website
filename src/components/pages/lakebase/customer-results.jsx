import Container from 'components/shared/container';
import Link from 'components/shared/link';
import SectionLabel from 'components/shared/section-label';
import { lakebasePageContent } from 'constants/backend-platform-page-content';

const { results } = lakebasePageContent;

const CustomerResults = () => (
  <section
    id="lakebase-results"
    aria-labelledby="lakebase-results-heading"
    className="scroll-mt-16 pt-20 safe-paddings pb-40 text-white xl:pt-16 xl:pb-32 lg:pt-12 lg:pb-24 md:pt-10 md:pb-20"
  >
    <Container size="1344">
      <SectionLabel theme="white">{results.label}</SectionLabel>
      <h2
        className="mt-5 text-5xl leading-dense tracking-tighter text-balance xl:text-4xl md:text-[1.75rem]"
        id="lakebase-results-heading"
      >
        {results.title}
      </h2>
      <div className="mt-14 grid grid-cols-3 gap-4 lg:mt-10 md:grid-cols-1">
        {results.items.map(({ company, metric, outcome, detail, quote, author, role, url }) => (
          <article
            key={company}
            className="flex flex-col border border-gray-new-20 bg-gray-new-8 p-8 tracking-extra-tight xl:p-6 lg:p-5"
          >
            <h3 className="text-2xl font-medium tracking-tighter lg:text-xl">{company}</h3>
            <p className="mt-10 text-2xl leading-tight tracking-tighter lg:mt-6 lg:text-xl">
              <span className="mb-3 block text-[5rem] leading-none tracking-[-0.06em] text-green-45 xl:text-6xl lg:text-5xl">
                {metric}
              </span>{' '}
              {outcome}
            </p>
            <p className="mt-3 text-base leading-normal text-pretty text-gray-new-60">{detail}</p>
            <figure className="mt-8 flex flex-1 flex-col border-t border-gray-new-20 pt-6">
              <blockquote
                cite={url}
                className="mb-6 text-lg leading-normal text-pretty lg:text-base"
              >
                “{quote}”
              </blockquote>
              <figcaption className="mt-auto text-sm leading-snug text-gray-new-60">
                <span className="block text-white">{author}</span>
                {role}, {company}
              </figcaption>
            </figure>
            <Link
              className="mt-8 gap-2"
              theme="green"
              to={url}
              aria-label={`Read the ${company} case study on Databricks`}
              withArrow
            >
              Read case study
            </Link>
          </article>
        ))}
      </div>
    </Container>
  </section>
);

export default CustomerResults;
