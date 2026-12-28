import Image from 'next/image';
import PropTypes from 'prop-types';

import Container from 'components/shared/container';
import Link from 'components/shared/link';
import SectionLabel from 'components/shared/section-label';
import ArrowRightIcon from 'icons/arrow-right.inline.svg';
import { cn } from 'utils/cn';

import BlogSlider from './blog-slider';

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
const PostMeta = ({ className, type, date, typeClassName = 'text-blue-70' }) => (
  <p
    className={cn('flex gap-2 font-mono text-[13px] leading-none tracking-extra-tight', className)}
  >
    <span className={cn('font-medium uppercase', typeClassName)}>{type}</span>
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
  typeClassName: PropTypes.string,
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
// A one-line row, like a job list: title, description in the middle column, and the
// link on the right, with lines between rows. No type or date.
const LineItem = ({ title, description, url, linkLabel = 'Read' }) => (
  <article className="group relative grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-x-10 border-b border-gray-new-20 py-6 last:border-b-0 lg:gap-x-8 md:grid-cols-1 md:gap-y-2 md:py-5">
    <h3 className="text-[1.375rem] leading-snug font-medium tracking-extra-tight text-white transition-colors duration-200 group-hover:text-gray-new-80 xl:text-xl md:text-lg">
      <Link className={cardLinkClassName} to={url}>
        {title}
      </Link>
    </h3>
    <p className="max-w-104 text-base leading-snug tracking-extra-tight text-pretty text-gray-new-60 md:text-[0.9375rem]">
      {description}
    </p>
    <span
      className="flex shrink-0 items-center gap-x-2 text-base leading-none tracking-extra-tight text-white md:mt-2"
      aria-hidden
    >
      {linkLabel}
      <ArrowRightIcon className="size-3.5 text-gray-new-60 transition-all duration-200 group-hover:translate-x-[3px] group-hover:text-white" />
    </span>
  </article>
);

LineItem.propTypes = itemPropTypes;

// Cards in the size and type scale of the cards in the homepage's agent platform
// section: type label on top, title and description at the bottom. They sit on
// the light band, in the card colors of the light section on /lakebase.
const cardClassName =
  'flex min-h-80 w-full flex-col px-8 pt-8 pb-7 xl:min-h-72 lg:px-7 lg:pt-7 lg:pb-6 md:min-h-60 md:px-5 md:pt-5 md:pb-5';
const cardTypeClassName =
  'border px-1.5 py-1 font-mono text-[11px] leading-none font-medium tracking-tight uppercase';
const cardTitleClassName =
  'mt-auto text-[1.75rem] leading-tight font-normal tracking-extra-tight text-balance xl:text-[1.375rem] md:text-2xl/tight sm:text-[1.375rem]/tight';
const cardDescriptionClassName =
  'mt-3 max-w-xl text-base leading-snug tracking-tight text-pretty md:text-[0.9375rem]';

const CardItem = ({ type, title, description, url }) => (
  <li className="flex">
    <Link
      className={cn(
        cardClassName,
        'bg-[#CDDFD7] text-black-pure transition-colors duration-200 hover:bg-[#BFD4CB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black-pure'
      )}
      to={url}
    >
      <span
        className={cn(cardTypeClassName, 'mb-10 self-start border-gray-new-50 text-gray-new-30')}
      >
        {type}
      </span>
      <h3 className={cardTitleClassName}>{title}</h3>
      <p className={cn(cardDescriptionClassName, 'text-gray-new-30')}>{description}</p>
    </Link>
  </li>
);

CardItem.propTypes = itemPropTypes;

// A compact card on black for a post: date and type on top, the title, and the author
// at the bottom. No cover and no excerpt.
const CompactCardItem = ({ type, title, url, date, author }) => (
  <li className="flex">
    <Link
      className="group flex min-h-60 w-full flex-col border border-gray-new-20 p-8 transition-colors duration-200 hover:border-gray-new-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-52 xl:min-h-52 lg:p-7 md:min-h-0 md:p-5"
      to={url}
    >
      <p className="flex flex-wrap gap-x-2.5 text-[0.9375rem] leading-none tracking-extra-tight">
        {date && (
          <time className="text-white" dateTime={date}>
            {formatDate(date)}
          </time>
        )}
        <span className="text-gray-new-50">{type}</span>
      </p>
      <h3 className="mt-6 mb-10 text-2xl leading-snug font-normal tracking-tighter text-balance text-white transition-colors duration-200 group-hover:text-gray-new-80 xl:text-xl md:mt-5 md:mb-8">
        {title}
      </h3>
      {author && (
        <p className="mt-auto text-[0.9375rem] leading-none tracking-extra-tight text-gray-new-70">
          {author}
        </p>
      )}
    </Link>
  </li>
);

CompactCardItem.propTypes = itemPropTypes;

// A post the way the blog grid shows it (BlogPostCard): cover on top, type and date in
// mono, then the title and a three-line excerpt. No border and no dividers.
const CoverCardItem = ({ type, title, description, url, date, image }) => (
  <li className="flex min-w-0 snap-start">
    <article className="group relative flex w-full flex-col gap-5">
      {image && (
        <span className="relative block aspect-40/21 w-full overflow-hidden bg-[#181818]">
          <Image
            className="object-cover transition-transform duration-200 group-hover:scale-110"
            src={image}
            alt=""
            fill
            sizes="(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 440px"
          />
        </span>
      )}
      <div className="flex flex-col">
        <PostMeta className="mb-4 md:mb-3" type={type} date={date} typeClassName="text-green-45" />
        <h3 className="text-[28px] leading-snug font-normal tracking-tighter text-white transition-colors duration-200 group-hover:text-gray-new-80 xl:text-2xl md:text-[20px] sm:text-lg">
          <Link className={cardLinkClassName} to={url} isExternal={!url.startsWith('/')}>
            {title}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-3 text-lg leading-snug font-light tracking-extra-tight text-gray-new-70 lg:text-base sm:text-[15px]">
          {description}
        </p>
      </div>
    </article>
  </li>
);

CoverCardItem.propTypes = itemPropTypes;

// A placeholder at the end of a card grid for what isn't published yet. Not a link.
const ComingSoonCard = ({ title, description }) => (
  <li
    className={cn(
      cardClassName,
      'border border-dashed border-gray-new-50 text-black-pure opacity-50'
    )}
  >
    <span className={cn(cardTypeClassName, 'mb-10 self-start border-gray-new-50 text-gray-new-30')}>
      Coming soon
    </span>
    <h3 className={cardTitleClassName}>{title}</h3>
    <p className={cn(cardDescriptionClassName, 'text-gray-new-30')}>{description}</p>
  </li>
);

ComingSoonCard.propTypes = {
  title: PropTypes.string.isRequired,
  description: PropTypes.string.isRequired,
};

// A collection with `theme: light` is the page's light section, in the colors of the
// light section on /lakebase. The others stay on black.
const Collection = ({
  id,
  label,
  title,
  description,
  layout,
  theme,
  hideHeader = false,
  items,
  comingSoon,
}) => {
  const isLight = theme === 'light';
  const header = hideHeader ? null : (
    <>
      <SectionLabel theme={isLight ? 'black' : 'white'}>{label}</SectionLabel>
      <h2
        className={cn(
          'mt-5 max-w-272 text-5xl leading-dense font-normal tracking-tighter text-balance xl:text-4xl lg:text-[2.25rem] md:mt-4 md:text-[1.75rem]',
          isLight ? 'text-black-pure' : 'text-white'
        )}
      >
        {title}{' '}
        <span className={isLight ? 'text-gray-new-40' : 'text-gray-new-50'}>{description}</span>
      </h2>
    </>
  );

  return (
    <section
      className={cn(
        'collection scroll-mt-24 safe-paddings',
        hideHeader ? 'mt-14 lg:mt-12 md:mt-10' : 'mt-40 xl:mt-32 lg:mt-24 md:mt-20',
        isLight &&
          'scroll-mt-15 bg-[#E4F1EB] py-40 text-black-pure xl:py-32 lg:scroll-mt-14 lg:py-24 md:py-20 sm:py-16'
      )}
      id={id}
    >
      {layout === 'covers' ? (
        <BlogSlider header={header} label={label}>
          {items.map((item) => (
            <CoverCardItem {...item} key={item.url} />
          ))}
        </BlogSlider>
      ) : (
        <Container className="z-10" size="1344">
          {header}
          {layout === 'cards' ? (
            <ul className="mt-14 grid grid-cols-3 gap-4 lg:mt-12 lg:grid-cols-2 md:mt-10 md:grid-cols-1">
              {items.map((item) => {
                if (isLight) return <CardItem {...item} key={item.url} />;
                return <CompactCardItem {...item} key={item.url} />;
              })}
              {comingSoon && <ComingSoonCard {...comingSoon} />}
            </ul>
          ) : (
            <div className="mt-14 border-t border-gray-new-20 lg:mt-12 md:mt-10">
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
      )}
    </section>
  );
};

const collectionPropTypes = {
  id: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  title: PropTypes.string,
  description: PropTypes.string,
  layout: PropTypes.oneOf(['cards', 'covers']),
  theme: PropTypes.oneOf(['light']),
  // Continues the collection above it, so it has no label or title of its own.
  hideHeader: PropTypes.bool,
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
