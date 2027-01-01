import PropTypes from 'prop-types';
import { Suspense } from 'react';

import Button from 'components/shared/button';
import Link from 'components/shared/link';
import LINKS from 'constants/links';
import DiscordIcon from 'icons/discord.inline.svg';
import GitHubIcon from 'icons/github.inline.svg';
import { cn } from 'utils/cn';
import { getGitHubStars } from 'utils/get-github-data';

const formatStars = (starsCount) => {
  const fixedThousands = (starsCount / 1000).toFixed(1);
  if (fixedThousands.endsWith('.0')) {
    return `${fixedThousands.replace('.0', '')}k`;
  }

  return `${fixedThousands}k`;
};

const GitHubStars = async () => {
  const starsCount = await getGitHubStars();
  return (
    <Suspense>
      <span className="whitespace-nowrap" aria-label={`Star us on GitHub (${starsCount})`}>
        {formatStars(starsCount)}
      </span>
    </Suspense>
  );
};

const SOCIALS = [
  {
    id: 'discord',
    to: LINKS.discord,
    icon: DiscordIcon,
    label: 'Discord',
  },
  {
    id: 'github',
    label: 'GitHub',
    to: LINKS.github,
    icon: GitHubIcon,
    hasStars: true,
  },
];

// isCompact makes room for the search button in the marketing header: below
// 1128px (lt) the Discord label hides (the link keeps its aria-label) and the
// gaps shrink, so the nav, search, socials and buttons all fit down to 1024px.
const Sidebar = ({ isClient, isDocs, isCompact = false, className }) => (
  <div
    className={cn(
      'flex items-center lg:hidden',
      isDocs ? 'gap-x-6' : 'gap-x-8',
      isCompact && 'lt:gap-x-5',
      className
    )}
  >
    <div
      className={cn('flex items-center', isDocs ? 'gap-x-4' : 'gap-x-6', isCompact && 'lt:gap-x-4')}
    >
      {SOCIALS.map(({ id, to, icon: Icon, label, hasStars }) => (
        <Link
          className={cn(
            'group flex items-center gap-1.5 tracking-extra-tight transition-colors duration-200',
            isDocs && 'size-8 justify-center border border-gray-new-60 dark:border-gray-new-40',
            isDocs
              ? 'rounded-full text-gray-new-10 hover:border-black-new hover:text-black-new dark:text-gray-new-90 dark:hover:border-gray-new-40 dark:hover:text-white'
              : 'rounded-sm text-black-pure hover:text-gray-new-30 dark:text-white dark:hover:text-gray-new-70'
          )}
          key={id}
          to={to}
          aria-label={label}
          target="_blank"
          rel="noopener noreferrer"
          tagName="Header"
        >
          <Icon
            width={18}
            height={18}
            className={cn(
              !isDocs &&
                'text-gray-new-20 transition-colors group-hover:text-gray-new-30 dark:text-gray-new-90 dark:group-hover:text-gray-new-80'
            )}
          />
          {!isDocs && (
            <span
              className={cn(
                'text-sm leading-none tracking-extra-tight',
                isCompact && !hasStars && 'lt:hidden'
              )}
            >
              {!hasStars && label}
              {hasStars && !isClient && <GitHubStars />}
            </span>
          )}
        </Link>
      ))}
    </div>
    <div className={cn('flex', isDocs ? 'gap-x-2' : 'gap-x-3.5')}>
      <Button
        className="h-9 px-[18px]"
        data-test="header-login"
        to={LINKS.login}
        theme="outlined"
        size="xxs"
        tagName="Header"
      >
        Log in
      </Button>
      <Button
        className="h-9 px-[18px]"
        data-test="header-signup"
        to={LINKS.signup}
        theme="white-filled-multi"
        size="xxs"
        tagName="Header"
      >
        Sign up
      </Button>
    </div>
  </div>
);

Sidebar.propTypes = {
  isClient: PropTypes.bool,
  isDocs: PropTypes.bool,
  isCompact: PropTypes.bool,
  className: PropTypes.string,
};

export default Sidebar;
