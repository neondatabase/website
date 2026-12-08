import Image from 'next/image';
import PropTypes from 'prop-types';

import Container from 'components/shared/container';
import Link from 'components/shared/link';
import SectionLabel from 'components/shared/section-label';
import readOnlyIcon from 'icons/home/hero/lock.svg';
import aiGatewayIcon from 'icons/software-factory/needs/ai-gateway.svg';
import apiIcon from 'icons/software-factory/needs/api.svg';
import branchIcon from 'icons/software-factory/needs/branch.svg';
import expirationIcon from 'icons/software-factory/needs/expiration.svg';
import restoreIcon from 'icons/software-factory/needs/restore.svg';
import scaleToZeroIcon from 'icons/software-factory/needs/scale-to-zero.svg';
import schemaDiffIcon from 'icons/software-factory/needs/schema-diff.svg';

// Keys are the `icon` values of `needs.items` in content/data/software-factory.yaml.
const ICONS = {
  aiGateway: { src: aiGatewayIcon, width: 16, height: 16 },
  api: { src: apiIcon, width: 16, height: 16 },
  branch: { src: branchIcon, width: 16, height: 16 },
  expiration: { src: expirationIcon, width: 16, height: 16 },
  readOnly: { src: readOnlyIcon, width: 16, height: 16 },
  restore: { src: restoreIcon, width: 16, height: 16 },
  scaleToZero: { src: scaleToZeroIcon, width: 16, height: 16 },
  schemaDiff: { src: schemaDiffIcon, width: 16, height: 16 },
};

// The page closes with this callout: the heading and a link to read more about Neon in
// the first column, the requirements in the other two, each with a link to the
// feature's docs.
const Needs = ({ label, title, highlightedTitle, link, items }) => (
  <section className="needs mt-40 safe-paddings xl:mt-32 lg:mt-24 md:mt-20" id="database">
    <Container
      className="grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-x-24 xl:gap-x-12 lg:grid-cols-1 lg:gap-y-12 md:gap-y-10"
      size="1344"
    >
      <div className="flex flex-col items-start">
        <SectionLabel theme="white">{label}</SectionLabel>
        <h2 className="mt-5 text-[2.75rem] leading-dense font-normal tracking-tighter text-balance text-white xl:text-4xl lg:max-w-3xl lg:text-3xl md:mt-4 md:text-[1.75rem]">
          {title} <span className="text-gray-new-50">{highlightedTitle}</span>
        </h2>
        <Link
          className="mt-10 text-base leading-none font-medium tracking-extra-tight xl:mt-8 md:mt-6"
          theme="white"
          to={link.url}
          withArrow
        >
          {link.label}
        </Link>
      </div>
      <ul className="grid grid-cols-2 gap-x-16 gap-y-11 xl:gap-x-10 xl:gap-y-9 sm:grid-cols-1 sm:gap-y-7">
        {items.map(({ need, icon, feature, description, url }) => (
          <li className="flex flex-col items-start" key={need}>
            <h3 className="flex items-start gap-x-2 text-base leading-snug font-medium tracking-extra-tight text-white">
              {/* As tall as one line of the title, so the icon stays by the first line
                  when the title wraps. */}
              <span
                className="flex h-[1.375em] w-4 shrink-0 items-center justify-center"
                aria-hidden="true"
              >
                <Image {...ICONS[icon]} alt="" />
              </span>
              {need}
            </h3>
            <p className="mt-2 mb-4 text-base leading-normal tracking-extra-tight text-pretty text-gray-new-50">
              {description}
            </p>
            <Link
              className="mt-auto text-[0.9375rem] leading-none font-medium tracking-extra-tight"
              theme="white"
              to={url}
              withArrow
            >
              {feature}
            </Link>
          </li>
        ))}
      </ul>
    </Container>
  </section>
);

Needs.propTypes = {
  label: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  highlightedTitle: PropTypes.string.isRequired,
  link: PropTypes.shape({
    label: PropTypes.string.isRequired,
    url: PropTypes.string.isRequired,
  }).isRequired,
  items: PropTypes.arrayOf(
    PropTypes.shape({
      need: PropTypes.string.isRequired,
      icon: PropTypes.oneOf(Object.keys(ICONS)).isRequired,
      feature: PropTypes.string.isRequired,
      description: PropTypes.string.isRequired,
      url: PropTypes.string.isRequired,
    })
  ).isRequired,
};

export default Needs;
