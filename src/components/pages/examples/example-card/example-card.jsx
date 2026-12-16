import Image from 'next/image';
import PropTypes from 'prop-types';

import Link from 'components/shared/link/link';
import { EXAMPLE_SERVICES, examplePageHref } from 'constants/examples';
import { cn } from 'utils/cn';

const ExampleCard = ({ example, eager = false }) => (
  <li className="flex">
    <Link
      className={cn(
        'group flex w-full flex-col border border-gray-new-20 bg-[#080808] text-white transition-colors duration-200 hover:border-gray-new-30 hover:bg-gray-new-8',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38A57D]'
      )}
      to={examplePageHref(example.slug)}
    >
      <div className="relative aspect-[16/10] overflow-hidden border-b border-gray-new-20 bg-black-pure">
        <Image
          className="object-cover object-top"
          src={example.image}
          alt=""
          sizes="(max-width: 767px) 100vw, (max-width: 1279px) 50vw, 400px"
          priority={eager}
          fill
        />
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className="font-mono text-xs leading-none tracking-tight text-gray-new-50 uppercase">
          {example.name}
        </p>
        <h3 className="mt-3 text-lg leading-snug font-medium tracking-extra-tight text-balance">
          {example.title}
        </h3>
        <p className="mt-2 text-[0.9375rem] leading-snug tracking-extra-tight text-gray-new-60">
          {example.tagline}
        </p>
        <ul className="mt-auto flex flex-wrap gap-1.5 pt-5" aria-label="Neon services">
          {example.services.map((service) => (
            <li
              key={service}
              className="border border-gray-new-20 px-1.5 py-1 font-mono text-[11px] leading-none tracking-tight text-gray-new-70 uppercase"
            >
              {EXAMPLE_SERVICES[service].shortLabel}
            </li>
          ))}
        </ul>
      </div>
    </Link>
  </li>
);

export const examplePropType = PropTypes.shape({
  slug: PropTypes.string.isRequired,
  name: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  tagline: PropTypes.string.isRequired,
  description: PropTypes.string.isRequired,
  about: PropTypes.string,
  howItWorks: PropTypes.arrayOf(PropTypes.string),
  services: PropTypes.arrayOf(PropTypes.string).isRequired,
  liveUrl: PropTypes.string,
  repoUrl: PropTypes.string,
  image: PropTypes.string.isRequired,
  related: PropTypes.arrayOf(PropTypes.string),
});

ExampleCard.propTypes = {
  example: examplePropType.isRequired,
  eager: PropTypes.bool,
};

export default ExampleCard;
