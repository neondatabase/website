'use client';

import Image from 'next/image';
import { PropTypes } from 'prop-types';
import { useState, useMemo, useEffect, useCallback, useRef } from 'react';

import Button from 'components/shared/button';
import Container from 'components/shared/container';
import Link from 'components/shared/link';
import SearchClearButton from 'components/shared/search-clear-button';
import SearchIcon from 'icons/search.inline.svg';
import { cn } from 'utils/cn';
import getLinkProps from 'utils/get-link-props';

const Card = ({ title, logo, externalUrl = '', isInternal, post = null }) => {
  const linkProps = getLinkProps({ externalUrl, isInternal, post });

  return (
    <li className="-mt-px -ml-px h-[170px]">
      <Link
        className="group relative block h-full border border-gray-new-20 bg-[#080808] transition-colors duration-200 hover:bg-gray-new-8"
        {...linkProps}
      >
        <div
          className={cn('relative z-10 flex size-full flex-col', 'items-center justify-center p-6')}
        >
          {logo?.mediaItemUrl ? (
            <Image
              className={cn('w-fit', !logo.displayHeight && 'h-8')}
              style={logo.displayHeight ? { height: logo.displayHeight } : undefined}
              src={logo.mediaItemUrl}
              alt={title}
              width={logo.mediaDetails.width}
              height={logo.mediaDetails.height}
            />
          ) : (
            <span className="text-2xl font-medium tracking-tight text-white">{title}</span>
          )}
        </div>
      </Link>
    </li>
  );
};

export const CardPropTypes = {
  title: PropTypes.string.isRequired,
  logo: PropTypes.shape({
    mediaItemUrl: PropTypes.string.isRequired,
    mediaDetails: PropTypes.shape({
      width: PropTypes.number.isRequired,
      height: PropTypes.number.isRequired,
    }).isRequired,
    displayHeight: PropTypes.number,
  }),
  quote: PropTypes.string,
  author: PropTypes.shape({
    name: PropTypes.string,
    post: PropTypes.string,
  }),
  isInternal: PropTypes.oneOfType([PropTypes.bool, PropTypes.oneOf([null])]),
  externalUrl: PropTypes.string,
  post: PropTypes.shape({
    slug: PropTypes.string.isRequired,
  }),
  isFeatured: PropTypes.bool,
  borderRight: PropTypes.bool,
  borderBottom: PropTypes.bool,
};

Card.propTypes = CardPropTypes;

const getCategoryLabel = (slug) => (slug === 'all' ? 'All Stories' : null);

const Cards = ({ items, categories }) => {
  const [activeCategory, setActiveCategory] = useState({ slug: 'all' });
  const [searchQuery, setSearchQuery] = useState('');
  const mobileSearchRef = useRef(null);
  const desktopSearchRef = useRef(null);
  const categoriesRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const slugs = new Set(categories.map((c) => c.slug));

    const applyHash = () => {
      const raw = window.location.hash || '';
      const slug = raw.replace(/^#/, '').toLowerCase() || 'all';

      if (slug !== 'all' && !slugs.has(slug)) return;

      if (slug === 'all') {
        setActiveCategory({ slug: 'all' });
      } else {
        const cat = categories.find((c) => c.slug === slug);
        setActiveCategory({ slug, featuredCaseStudy: cat?.featuredCaseStudy });
      }
    };

    applyHash();
    window.addEventListener('hashchange', applyHash);
    window.addEventListener('popstate', applyHash);

    return () => {
      window.removeEventListener('hashchange', applyHash);
      window.removeEventListener('popstate', applyHash);
    };
  }, [categories]);

  const filteredByCategory = useMemo(
    () =>
      activeCategory.slug === 'all'
        ? items
        : items.filter((item) =>
            item.caseStudiesCategories.nodes.some((node) => node.slug === activeCategory.slug)
          ),
    [items, activeCategory]
  );

  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) return filteredByCategory;
    const q = searchQuery.trim().toLowerCase();
    return filteredByCategory.filter((item) => item.title?.toLowerCase().includes(q));
  }, [filteredByCategory, searchQuery]);

  const handleCategoryClick = useCallback((event, slug, featuredCaseStudy) => {
    event.preventDefault();
    setActiveCategory({ slug, featuredCaseStudy });

    if (typeof window !== 'undefined') {
      const baseUrl = window.location.pathname + window.location.search;
      const hash = slug === 'all' ? '' : `#${slug}`;
      window.history.replaceState(null, '', `${baseUrl}${hash}`);
    }
  }, []);

  const handleClearSearch = () => {
    setSearchQuery('');

    const searchInput = [mobileSearchRef.current, desktopSearchRef.current].find(
      (input) => input?.offsetWidth
    );
    searchInput?.focus();
  };

  const handleClearFilters = (event) => {
    handleClearSearch();
    handleCategoryClick(event, 'all');
    categoriesRef.current?.scrollTo({ left: 0 });
  };

  return (
    <section
      className="main mt-40 scroll-mt-20 safe-paddings xl:mt-[136px] lg:mt-[104px] md:mt-20"
      id={activeCategory.slug}
    >
      <Container className="flex flex-col lg:max-w-[1216px]! md:px-5" size="1280">
        <div className="md:flex md:items-end md:gap-6 sm:flex-col sm:items-stretch sm:gap-8">
          <h2 className="max-w-[736px] text-[48px] leading-dense font-normal tracking-tighter text-white lg:max-w-[614px] lg:text-[40px] md:max-w-none md:flex-1 md:text-[32px] sm:max-w-[430px] sm:text-[28px]">
            See how teams are building and scaling their applications on Neon.
          </h2>
          <div className="relative hidden items-center gap-3 border border-gray-new-20 bg-black-new px-3 py-1.5 pr-2.5 md:flex md:w-[280px] md:shrink-0 sm:w-full">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <SearchIcon className="size-[15px] shrink-0 text-gray-new-60" aria-hidden />
              <input
                ref={mobileSearchRef}
                type="search"
                placeholder="Search stories..."
                value={searchQuery}
                className="min-w-0 flex-1 bg-transparent pr-7 text-[15px] leading-snug tracking-tighter text-white placeholder:text-gray-new-60 focus:outline-hidden md:text-base search-cancel:appearance-none"
                aria-label="Search case studies"
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            {searchQuery.length > 0 && <SearchClearButton onClick={handleClearSearch} />}
          </div>
        </div>

        {/* Two-column: sidebar (256px) + cards grid */}
        <div className="mt-14 flex gap-16 lt:gap-12 lg:mt-12 lg:flex-col lg:gap-10 md:mt-9 md:gap-8 sm:mt-5 sm:gap-6">
          {/* Sidebar: search + vertical categories */}
          <aside className="flex w-64 shrink-0 flex-col gap-8 lg:w-full lg:flex-row-reverse lg:items-center lg:gap-6 md:flex-col md:items-stretch md:gap-5">
            {/* Search bar */}
            <div className="relative flex flex-wrap items-center gap-3 border border-gray-new-20 bg-black-new px-3 py-1.5 pr-2.5 lg:w-[220px] lg:shrink-0 md:hidden">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <SearchIcon className="size-[15px] shrink-0 text-gray-new-60" aria-hidden />
                <input
                  ref={desktopSearchRef}
                  type="search"
                  placeholder="Search stories..."
                  value={searchQuery}
                  className="min-w-0 flex-1 bg-transparent pr-7 text-[15px] leading-snug tracking-tighter text-white placeholder:text-gray-new-60 focus:outline-hidden md:text-base search-cancel:appearance-none"
                  aria-label="Search case studies"
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              {searchQuery.length > 0 && <SearchClearButton onClick={handleClearSearch} />}
            </div>

            <nav
              ref={categoriesRef}
              className="sticky top-24 flex flex-col gap-2 lg:static lg:no-scrollbars lg:flex-1 lg:flex-row lg:gap-x-5 lg:overflow-x-auto md:-mx-5 md:flex-none md:px-5"
              aria-label="Case study categories"
            >
              {categories.map(({ name, slug, featuredCaseStudy }) => {
                const isActive = slug === activeCategory.slug;
                const label = getCategoryLabel(slug) ?? name;
                return (
                  <Link
                    key={slug}
                    href={`#${slug}`}
                    aria-current={isActive ? 'true' : undefined}
                    className={cn(
                      'flex items-center justify-between gap-2.5 py-[7px] font-mono text-sm leading-snug tracking-tight uppercase transition-colors hover:text-white lg:shrink-0 lg:border-b-2 lg:py-[3px] lg:whitespace-nowrap',
                      isActive
                        ? 'text-white lg:border-green-45'
                        : 'text-gray-new-60 lg:border-transparent'
                    )}
                    onClick={(event) => handleCategoryClick(event, slug, featuredCaseStudy)}
                  >
                    <span>{label}</span>
                    {isActive && (
                      <span className="h-2 w-2 shrink-0 bg-green-52 lg:hidden" aria-hidden />
                    )}
                  </Link>
                );
              })}
            </nav>
          </aside>

          <div className="min-w-0 flex-1">
            <p className="sr-only" role="status" aria-atomic="true">
              {filteredItems.length} {filteredItems.length === 1 ? 'story' : 'stories'} found.
            </p>
            {filteredItems.length > 0 ? (
              <ul className="grid grid-cols-3 gap-0 pt-px pl-px lt:grid-cols-2 sm:grid-cols-1">
                {filteredItems.map((item) => {
                  const { id, title, caseStudyPost } = item;
                  return <Card key={id} title={title} {...caseStudyPost} />;
                })}
              </ul>
            ) : (
              <div className="flex flex-col items-center">
                <h3 className="text-center text-xl font-medium tracking-tight text-white">
                  No stories found
                </h3>
                <p className="mt-2 max-w-xs text-center text-base leading-snug text-pretty text-gray-new-60">
                  Try another search or clear the filters to see all stories.
                </p>
                <Button
                  className="mt-6"
                  type="button"
                  size="xs"
                  theme="white-filled"
                  onClick={handleClearFilters}
                >
                  Clear filters
                </Button>
              </div>
            )}
          </div>
        </div>
      </Container>
    </section>
  );
};

Cards.propTypes = {
  items: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      title: PropTypes.string,
      caseStudyPost: PropTypes.object,
      caseStudiesCategories: PropTypes.shape({
        nodes: PropTypes.arrayOf(
          PropTypes.shape({
            slug: PropTypes.string,
            name: PropTypes.string,
          })
        ),
      }),
    })
  ).isRequired,
  categories: PropTypes.arrayOf(
    PropTypes.shape({
      name: PropTypes.string,
      slug: PropTypes.string,
      featuredCaseStudy: PropTypes.string,
    })
  ).isRequired,
};

export default Cards;
