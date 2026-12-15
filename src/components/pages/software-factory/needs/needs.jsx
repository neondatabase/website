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
import { cn } from 'utils/cn';

// Keys are the `icon` values of `needs.groups[].items` in content/data/software-factory.yaml.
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

const linkClassName =
  'gap-2 text-base leading-none tracking-extra-tight hover:text-white! [&:hover>svg]:text-white! [&>svg]:text-gray-new-60! [&>svg]:transition-all!';

// The heading across the full width. Under it, four columns, one per group of
// requirements: a mono label over a rule, then the requirements, each with a link to the
// feature's docs. The columns share rows (subgrid), so the second requirement starts at
// the same height in every column and the links of a row line up at its bottom.
const Needs = ({ label, title, highlightedTitle, groups }) => (
  <section className="needs mt-40 safe-paddings xl:mt-32 lg:mt-24 md:mt-20" id="database">
    <Container size="1344">
      <SectionLabel theme="white">{label}</SectionLabel>
      <h2 className="mt-5 max-w-256 text-[3rem] leading-dense font-normal tracking-tighter text-balance text-white xl:text-[2.5rem] lg:text-4xl md:mt-4 md:text-[1.75rem]">
        {title} <span className="text-gray-new-50">{highlightedTitle}</span>
      </h2>
      <div className="mt-16 grid grid-cols-4 gap-x-8 xl:mt-14 xl:gap-x-6 lg:grid-cols-2 md:mt-10 sm:grid-cols-1">
        {groups.map(({ title: groupTitle, items }) => (
          <section
            className="row-span-3 grid grid-rows-subgrid sm:[&:not(:first-child)]:mt-14 lg:[&:nth-child(n+3)]:mt-12"
            key={groupTitle}
          >
            <h3 className="mb-7 border-b border-gray-new-20 pb-3 font-mono text-xs leading-none font-medium tracking-tight text-gray-new-50 uppercase">
              {groupTitle}
            </h3>
            <ul className="row-span-2 grid grid-rows-subgrid">
              {items.map(({ need, icon, feature, description, url }) => (
                <li
                  className="flex flex-col items-start not-last:pb-10 md:not-last:pb-8"
                  key={need}
                >
                  <h4 className="flex items-start gap-x-2 text-base leading-snug font-medium tracking-extra-tight text-white">
                    {/* As tall as one line of the title, so the icon stays by the first
                        line when the title wraps. */}
                    <span
                      className="flex h-[1.375em] w-4 shrink-0 items-center justify-center"
                      aria-hidden="true"
                    >
                      <Image {...ICONS[icon]} alt="" />
                    </span>
                    {need}
                  </h4>
                  <p className="mt-2 mb-4 text-base leading-normal tracking-extra-tight text-pretty text-gray-new-50">
                    {description}
                  </p>
                  <Link className={cn(linkClassName, 'mt-auto')} theme="white" to={url} withArrow>
                    {feature}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Container>
  </section>
);

Needs.propTypes = {
  label: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  highlightedTitle: PropTypes.string.isRequired,
  groups: PropTypes.arrayOf(
    PropTypes.shape({
      title: PropTypes.string.isRequired,
      items: PropTypes.arrayOf(
        PropTypes.shape({
          need: PropTypes.string.isRequired,
          icon: PropTypes.oneOf(Object.keys(ICONS)).isRequired,
          feature: PropTypes.string.isRequired,
          description: PropTypes.string.isRequired,
          url: PropTypes.string.isRequired,
        })
      ).isRequired,
    })
  ).isRequired,
};

export default Needs;
