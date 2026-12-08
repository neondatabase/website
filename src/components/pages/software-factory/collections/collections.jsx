import Image from 'next/image';
import PropTypes from 'prop-types';

import Container from 'components/shared/container';
import Link from 'components/shared/link';
import SectionLabel from 'components/shared/section-label';
import ArrowRightIcon from 'icons/arrow-right.inline.svg';
import bgNoise from 'images/pages/home/backed-by/bg-noise.jpg';
import { cn } from 'utils/cn';

const formatDate = (date) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });

// The whole card is one link: the title carries the link text, and its ::after
// stretches the click area over the card.
const cardLinkClassName =
  'after:absolute after:inset-0 rounded-sm focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-green-52';

const itemPropTypes = {
  type: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  description: PropTypes.string.isRequired,
  url: PropTypes.string.isRequired,
  date: PropTypes.string,
  author: PropTypes.string,
  image: PropTypes.string,
  linkLabel: PropTypes.string,
};

// Type and date the way the blog index shows category and date.
const PostMeta = ({ className, type, date }) => (
  <p
    className={cn('flex gap-2 font-mono text-[13px] leading-none tracking-extra-tight', className)}
  >
    <span className="font-medium text-blue-70 uppercase">{type}</span>
    {date && (
      <time
        className="relative block shrink-0 pl-4 text-gray-new-50 uppercase before:absolute before:top-1/3 before:left-[3px] before:inline-block before:size-[3px] before:rounded-full before:bg-gray-new-30"
        dateTime={date}
      >
        {formatDate(date)}
      </time>
    )}
  </p>
);

PostMeta.propTypes = {
  className: PropTypes.string,
  type: PropTypes.string.isRequired,
  date: PropTypes.string,
};

// Same layout as a post on the blog index: meta on top, title and excerpt at the
// bottom, cover on the right.
const PostItem = ({ type, title, description, url, date, image }) => (
  <article className="group relative flex min-w-0 flex-row-reverse gap-5 border-t border-gray-new-20 py-8 last:border-b md:flex-col md:py-6">
    {image && (
      <div className="relative aspect-40/21 w-1/2 min-w-0 flex-none self-start overflow-hidden bg-[#181818] md:w-full md:flex-none md:basis-auto">
        <Image
          className="object-cover"
          src={image}
          alt=""
          fill
          sizes="(max-width: 767px) 100vw, 672px"
        />
      </div>
    )}
    <div className="mr-auto flex max-w-[684px] min-w-0 flex-1 flex-col pr-10 xl:pr-6 lg:pr-0 md:w-full md:max-w-none md:basis-auto">
      <PostMeta className="mb-8" type={type} date={date} />
      <h3 className="mt-auto text-[2rem] leading-tight font-normal tracking-tighter text-balance text-white transition-colors duration-200 group-hover:text-gray-new-80 xl:text-[28px] lg:text-2xl md:text-[20px] sm:text-lg">
        <Link className={cardLinkClassName} to={url}>
          {title}
        </Link>
      </h3>
      <p className="mt-3 line-clamp-3 text-lg leading-snug font-light tracking-extra-tight text-gray-new-70 xl:text-base md:mt-2 sm:text-[15px]">
        {description}
      </p>
    </div>
  </article>
);

PostItem.propTypes = itemPropTypes;

// An item without a cover, in the same list: a compact row with the link on the right.
// The description starts where the cover of a post above it starts.
const LineItem = ({ type, title, description, url, date, linkLabel = 'Read' }) => (
  <article className="group relative flex items-center gap-5 border-t border-gray-new-20 py-8 last:border-b lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-x-8 lg:gap-y-3 md:py-6">
    <div className="flex min-w-0 flex-1 flex-col gap-y-4 lg:contents">
      <PostMeta className="lg:col-span-full" type={type} date={date} />
      <h3 className="text-[28px] leading-snug font-normal tracking-tighter text-white transition-colors duration-200 group-hover:text-gray-new-80 xl:text-2xl md:text-[20px] sm:text-lg">
        <Link className={cardLinkClassName} to={url}>
          {title}
        </Link>
      </h3>
    </div>
    <div className="flex w-1/2 flex-none items-center justify-between gap-x-8 lg:contents">
      <p className="max-w-88 text-base leading-snug font-light tracking-extra-tight text-pretty text-gray-new-70 lg:hidden">
        {description}
      </p>
      <span
        className="flex shrink-0 items-center gap-x-2 text-base leading-none font-medium tracking-extra-tight text-white md:text-sm"
        aria-hidden
      >
        {linkLabel}
        <ArrowRightIcon className="size-3.5 transition-transform duration-200 group-hover:translate-x-[3px]" />
      </span>
    </div>
  </article>
);

LineItem.propTypes = itemPropTypes;

// Cards in the size and type scale of the cards in the homepage's agent platform
// section: type label on top, title and description at the bottom. They sit on the
// light band, in the card colors of the light section on /lakebase.
const cardClassName =
  'flex min-h-80 w-full flex-col px-8 pt-8 pb-7 xl:min-h-72 lg:px-7 lg:pt-7 lg:pb-6 md:min-h-60 md:px-5 md:pt-5 md:pb-5';
const cardTypeClassName =
  'mb-10 self-start border border-gray-new-50 px-1.5 py-1 font-mono text-xs leading-none tracking-tight text-gray-new-30 uppercase';
const cardTitleClassName =
  'mt-auto text-[1.75rem] leading-tight font-normal tracking-extra-tight text-balance xl:text-[1.375rem] md:text-2xl/tight sm:text-[1.375rem]/tight';
const cardDescriptionClassName =
  'mt-3 max-w-xl text-base leading-snug tracking-tight text-pretty text-gray-new-30 md:text-[0.9375rem]';

const CardItem = ({ type, title, description, url }) => (
  <li className="flex">
    <Link
      className={cn(
        cardClassName,
        'bg-[#CDDFD7] text-black-pure transition-colors duration-200 hover:bg-[#BFD4CB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black-pure'
      )}
      to={url}
    >
      <span className={cardTypeClassName}>{type}</span>
      <h3 className={cardTitleClassName}>{title}</h3>
      <p className={cardDescriptionClassName}>{description}</p>
    </Link>
  </li>
);

CardItem.propTypes = itemPropTypes;

// A placeholder at the end of a card grid for what isn't published yet. Not a link.
const ComingSoonCard = ({ title, description }) => (
  <li
    className={cn(
      cardClassName,
      'border border-dashed border-gray-new-50 text-black-pure opacity-50'
    )}
  >
    <span className={cardTypeClassName}>Coming soon</span>
    <h3 className={cardTitleClassName}>{title}</h3>
    <p className={cardDescriptionClassName}>{description}</p>
  </li>
);

ComingSoonCard.propTypes = {
  title: PropTypes.string.isRequired,
  description: PropTypes.string.isRequired,
};

// A collection of cards is the page's light section, in the colors of the light section
// on /lakebase. A collection of rows stays on black.
const Collection = ({ id, label, title, description, layout, items, comingSoon }) => {
  const isCards = layout === 'cards';

  return (
    <section
      className={cn(
        'collection mt-40 scroll-mt-24 safe-paddings xl:mt-32 lg:mt-24 md:mt-20',
        isCards &&
          'relative scroll-mt-15 overflow-hidden bg-[#E4F1EB] py-40 text-black-pure xl:py-32 lg:scroll-mt-14 lg:py-24 md:py-20 sm:py-16'
      )}
      id={id}
    >
      {isCards && (
        <Image
          className="pointer-events-none absolute top-0 right-[-10%] h-full w-auto max-w-none 2xl:right-[-20%] md:right-[-55%]"
          src={bgNoise}
          alt=""
          width={1175}
          height={927}
          sizes="(max-width: 767px) 130vw, (max-width: 1199px) 90vw, 62vw"
          quality={100}
        />
      )}
      <Container className="z-10" size="1344">
        <SectionLabel theme={isCards ? 'black' : 'white'}>{label}</SectionLabel>
        <h2
          className={cn(
            'mt-5 max-w-272 text-5xl leading-dense font-normal tracking-tighter text-balance xl:text-4xl lg:text-[2.25rem] md:mt-4 md:text-[1.75rem]',
            isCards ? 'text-black-pure' : 'text-white'
          )}
        >
          {title}{' '}
          <span className={isCards ? 'text-gray-new-40' : 'text-gray-new-50'}>{description}</span>
        </h2>
        {isCards ? (
          <ul className="mt-14 grid grid-cols-3 gap-4 lg:mt-12 lg:grid-cols-2 md:mt-10 md:grid-cols-1">
            {items.map((item) => (
              <CardItem {...item} key={item.url} />
            ))}
            {comingSoon && <ComingSoonCard {...comingSoon} />}
          </ul>
        ) : (
          <div className="mt-14 lg:mt-12 md:mt-10">
            {items.map((item) =>
              item.image ? (
                <PostItem {...item} key={item.url} />
              ) : (
                <LineItem {...item} key={item.url} />
              )
            )}
          </div>
        )}
      </Container>
    </section>
  );
};

const collectionPropTypes = {
  id: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  description: PropTypes.string.isRequired,
  layout: PropTypes.oneOf(['cards']),
  comingSoon: PropTypes.shape(ComingSoonCard.propTypes),
  items: PropTypes.arrayOf(PropTypes.shape(itemPropTypes)).isRequired,
};

Collection.propTypes = collectionPropTypes;

const Collections = ({ items }) =>
  items
    .filter((collection) => collection.items?.length > 0)
    .map((collection) => <Collection {...collection} key={collection.id} />);

Collections.propTypes = {
  items: PropTypes.arrayOf(PropTypes.shape(collectionPropTypes)).isRequired,
};

export default Collections;
