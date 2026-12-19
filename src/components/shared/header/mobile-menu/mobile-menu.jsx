'use client';

import { AnimatePresence, LazyMotion, domAnimation, m } from 'framer-motion';
import PropTypes from 'prop-types';
import { useContext, useState } from 'react';

import StatusTag from 'components/pages/doc/tag';
import Button from 'components/shared/button';
import InkeepTrigger from 'components/shared/inkeep-trigger';
import Link from 'components/shared/link';
import LINKS from 'constants/links';
import MENUS from 'constants/menus';
import { TopbarContext } from 'contexts/topbar-context';
import useMobileMenu from 'hooks/use-mobile-menu';
import ChevronIcon from 'icons/chevron-down-thin.inline.svg';
import { cn } from 'utils/cn';
import getDocsNavHref, { getDocsHeaderLanes } from 'utils/get-docs-nav-href';

import Burger from '../burger';
import MenuBanner from '../menu-banner';
import MenuFeatureCards from '../menu-feature-cards';

const ANIMATION_DURATION = 0.2;

const MobileMenuItem = ({ text, to, sections, ...otherProps }) => {
  const [isMenuItemOpen, setIsMenuItemOpen] = useState();
  const Tag = sections ? Button : Link;
  const hasSubmenu = sections?.length > 0;
  const isProduct = text === 'Product';

  const handleMenuItemClick = () => {
    if (sections) {
      setIsMenuItemOpen(!isMenuItemOpen);
    }
  };

  return (
    <li
      className={cn(
        'shrink-0 overflow-hidden border-b border-gray-new-94 last:border-b-0 dark:border-gray-new-20',
        { 'pb-14 sm:pb-10': isMenuItemOpen }
      )}
    >
      <Tag
        className="relative flex w-full items-center py-7 text-2xl leading-none font-medium tracking-extra-tight sm:py-5 sm:text-xl"
        to={to}
        tagName="Mobile Menu"
        {...(sections ? { handleClick: handleMenuItemClick } : {})}
        {...otherProps}
      >
        {text}
        {sections && <ChevronIcon className="ml-auto text-gray-new-30 dark:text-gray-new-70" />}
      </Tag>
      <LazyMotion features={domAnimation}>
        {hasSubmenu && (
          <AnimatePresence>
            {isMenuItemOpen && (
              <m.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: ANIMATION_DURATION }}
                className="flex gap-x-3.5 md:flex-col md:gap-y-9"
              >
                <ul className="grid w-full grid-cols-2 gap-x-8 gap-y-9 pt-3 md:grid-cols-1 sm:grid-cols-2 xs:grid-cols-1">
                  {sections.map(({ title, items, variant, footerLink }, index) => (
                    <li
                      key={index}
                      className={cn(variant === 'cards' && 'flex flex-col md:col-span-full')}
                    >
                      {title && (
                        <h3 className="mb-5 text-[10px] leading-none tracking-snug text-gray-new-50 uppercase">
                          {title}
                        </h3>
                      )}
                      {variant === 'cards' ? (
                        <>
                          <MenuFeatureCards
                            items={items}
                            className="w-full flex-col gap-y-4 md:flex-row md:gap-x-4 sm:max-w-[480px] sm:flex-col sm:gap-y-6"
                            linkProps={{ tagName: 'MobileMenu' }}
                          />
                          {footerLink && (
                            <Link
                              className="mt-4 w-fit text-[13px] leading-tight tracking-snug text-gray-new-40 dark:text-gray-new-60"
                              to={footerLink.to}
                              tagName="MobileMenu"
                              tagText={footerLink.text}
                            >
                              {footerLink.text} &rarr;
                            </Link>
                          )}
                        </>
                      ) : (
                        <ul className="flex flex-col gap-5">
                          {items.map(({ title, description, to, isExternal, tag }) => (
                            <li key={title}>
                              <Link
                                className="grid gap-y-2 text-[13px] leading-tight tracking-snug text-gray-new-40 dark:text-gray-new-60"
                                to={to}
                                isExternal={isExternal}
                                tagName="MobileMenu"
                              >
                                <span className="flex items-center gap-x-2 text-lg leading-none font-medium tracking-extra-tight text-black-pure dark:text-white sm:text-base">
                                  {title}
                                  {tag && <StatusTag label={tag} size="xs" theme="green" />}
                                </span>

                                {description}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
                {isProduct && <MenuBanner />}
              </m.div>
            )}
          </AnimatePresence>
        )}
      </LazyMotion>
    </li>
  );
};

MobileMenuItem.propTypes = {
  text: PropTypes.string.isRequired,
  to: PropTypes.string,
  sections: PropTypes.arrayOf(
    PropTypes.shape({
      title: PropTypes.string,
      items: PropTypes.arrayOf(
        PropTypes.shape({
          text: PropTypes.string,
          to: PropTypes.string,
          isExternal: PropTypes.bool,
          tag: PropTypes.string,
        })
      ),
    })
  ),
};

const mobileMenuItems = [
  ...MENUS.header,
  {
    text: 'Discord',
    to: LINKS.discord,
    target: '_blank',
    rel: 'noopener noreferrer',
  },
];

// Docs dropdown lanes map onto the menu's sections: each section entry keeps
// its label, and runs of plain links become an untitled section.
const getDocsLaneSections = (subnav, basePath) =>
  subnav.reduce((sections, item) => {
    const toItem = ({ title, slug }) => ({
      title,
      to: getDocsNavHref(slug, basePath),
      isExternal: slug?.startsWith('http'),
    });

    if (item.section) {
      return [...sections, { title: item.title || item.section, items: item.items.map(toItem) }];
    }

    const last = sections.at(-1);
    if (last && !last.title) {
      last.items.push(toItem(item));
      return sections;
    }

    return [...sections, { items: [toItem(item)] }];
  }, []);

// On docs pages the menu carries the docs header: its lanes, then the links
// from the desktop header's overflow menu.
const getDocsMobileMenuItems = (navigation, basePath) => [
  ...getDocsHeaderLanes(navigation).map(({ nav, slug, subnav }) =>
    subnav
      ? { text: nav, sections: getDocsLaneSections(subnav, basePath) }
      : { text: nav, to: getDocsNavHref(slug, basePath) }
  ),
  { text: 'neon.com', to: '/' },
  { text: 'GitHub', to: LINKS.github, target: '_blank', rel: 'noopener noreferrer' },
  { text: 'Discord', to: LINKS.discord, target: '_blank', rel: 'noopener noreferrer' },
  { text: 'Learn PostgreSQL', to: LINKS.postgresqltutorial },
];

const MobileMenu = ({
  isDocPage = false,
  docPageType = null,
  docsNavigation = null,
  docsBasePath = null,
}) => {
  const { isMobileMenuOpen, toggleMobileMenu } = useMobileMenu();
  const { hasTopbar } = useContext(TopbarContext);
  const menuItems =
    isDocPage && docsNavigation?.length
      ? getDocsMobileMenuItems(docsNavigation, docsBasePath)
      : mobileMenuItems;

  return (
    <>
      <div className="absolute top-3 right-7 z-50 hidden gap-5 lg:flex lg:items-center lg:gap-x-4 sm:right-4">
        {isDocPage && <InkeepTrigger className="mobile-search" docPageType={docPageType} />}
        <Burger
          className="relative flex text-black dark:text-white"
          dataTest="mobile-menu-toggle"
          isToggled={isMobileMenuOpen}
          isNewDesign
          onClick={toggleMobileMenu}
        />
      </div>
      {isMobileMenuOpen && (
        <nav className="fixed inset-0 z-40 hidden flex-col justify-between bg-white safe-paddings dark:bg-black-pure lg:flex">
          <div
            className={cn('relative h-full pt-14 pb-[101px] sm:pb-[125px]', {
              'pt-[96px]': hasTopbar,
              'pb-[148px] sm:pb-[172px]': isDocPage,
            })}
          >
            <ul className="no-scrollbars flex h-full flex-col overflow-y-auto px-8 pt-1 sm:px-5 sm:pt-3">
              {menuItems.map((item, index) => (
                <MobileMenuItem key={index} {...item} />
              ))}
            </ul>
            <div
              className={cn(
                'absolute inset-x-0 bottom-0 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-gray-new-94 bg-white p-8 dark:border-gray-new-20 dark:bg-black-pure sm:grid-cols-1 sm:p-5',
                { 'pb-20 sm:pb-[68px]': isDocPage }
              )}
            >
              <Button
                className="h-9 border border-gray-new-40 px-[18px]"
                data-test="mobile-login"
                to={LINKS.login}
                theme="transparent"
                size="xxs"
                tagName="MobileMenu"
              >
                Log in
              </Button>
              <Button
                className="h-9 px-[18px]"
                data-test="mobile-signup"
                to={LINKS.signup}
                theme="white-filled-multi"
                size="xxs"
                tagName="MobileMenu"
              >
                Sign up
              </Button>
            </div>
          </div>
        </nav>
      )}
    </>
  );
};

MobileMenu.propTypes = {
  isDocPage: PropTypes.bool,
  docPageType: PropTypes.string,
  docsNavigation: PropTypes.array,
  docsBasePath: PropTypes.string,
};

export default MobileMenu;
