import PropTypes from 'prop-types';

import ChangelogList from 'components/pages/changelog/changelog-list';
import Hero from 'components/pages/changelog/hero';
import SubscribeForm from 'components/pages/changelog/subscribe-form';
import Aside from 'components/pages/doc/aside';
import Breadcrumbs from 'components/pages/doc/breadcrumbs';
import Modal from 'components/pages/doc/modal';
import MODALS from 'components/pages/doc/modal/data';
import selectModal from 'components/pages/doc/modal/select-modal';
import Content from 'components/shared/content';
import DocFooter from 'components/shared/doc-footer';
import LastUpdatedDate from 'components/shared/doc-footer/last-updated-date';
import NavigationLinks from 'components/shared/navigation-links';
import { DOCS_BASE_PATH } from 'constants/docs';
import { cn } from 'utils/cn';

import AgentSetupButton from '../agent-setup-button';
import DropdownMenu from '../dropdown-menu';
import Tag from '../tag';

// "View as Markdown" glyph for the page actions row (15px, stroke 1.6).
const MarkdownViewIcon = (props) => (
  <svg
    width="15"
    height="15"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    {...props}
  >
    <rect x="3" y="6" width="18" height="12" rx="1" />
    <path d="M6 15v-6l3 3 3-3v6" />
    <path d="M16 9v6M14 13l2 2 2-2" />
  </svg>
);

const Changelog = ({ posts, hasMore }) => (
  <>
    <Hero />
    {/* <SubscribeForm className="mt-3.5" /> */}
    <SubscribeForm />
    <ChangelogList className="mt-14" posts={posts} hasMore={hasMore} />
  </>
);

Changelog.propTypes = {
  posts: PropTypes.arrayOf(PropTypes.object).isRequired,
  hasMore: PropTypes.bool,
};

const Post = ({
  data: {
    title,
    subtitle,
    eyebrow = null,
    enableTableOfContents = false,
    tag = null,
    tagTheme = 'gray',
    layout = null,
    titleWidth = null,
    contentLayout = null,
    hideCopyPage = false,
    agentPrompt = null,
    updatedOn = null,
  },
  content,
  breadcrumbs,
  breadcrumbsBaseUrl = DOCS_BASE_PATH,
  navigationLinks: { previousLink, nextLink },
  navigationLinksBasePath = DOCS_BASE_PATH,
  isChangelog = false,
  isPostgres = false,
  changelogPosts = [],
  changelogHasMore = false,
  currentSlug,
  gitHubPath,
  markdownPath,
  tableOfContents,
  authors = [],
  aboveContent = null,
  titleLeading = null,
  isFaq = false,
  className = 'max-w-208 lg:max-w-none',
}) => {
  const pagePath = `${navigationLinksBasePath}${currentSlug ?? ''}`;
  const modal = selectModal(MODALS, pagePath);

  // Check if wide layout is enabled (hides right sidebar/TOC)
  const isWideLayout = layout === 'wide';

  // Check if split content layout is enabled (2-column grid for SDK reference style)
  const isSplitLayout = contentLayout === 'split';

  const heading = (
    <h1
      className={cn(
        eyebrow
          ? 'text-[40px]! leading-[1.15]! font-semibold! tracking-tight text-balance md:text-[28px]!'
          : 'text-[36px] leading-tight font-medium tracking-tighter text-balance md:text-[28px]',
        tag && 'inline'
      )}
    >
      {title}
    </h1>
  );

  // The docs route doesn't pass markdownPath, so derive it from gitHubPath the
  // same way DropdownMenu does (e.g. content/docs/x.md -> /docs/x.md).
  const docMarkdownPath =
    markdownPath || (gitHubPath ? `/${gitHubPath.replace('content/', '')}` : null);

  // Page actions row: Copy page (menu) · View as Markdown · Set up agent.
  // Text-only, left-aligned, with 1px dividers between items.
  // A page with its own prompt (a <PromptBlock>) already gives the reader a prompt to copy, so
  // skip the generic Set up agent button rather than offer two different prompts.
  // content is an empty object on the changelog index, so check the type first.
  const showAgentSetup = !(typeof content === 'string' && content.includes('<PromptBlock'));
  // Hide the dividers once the row is too narrow to fit every action on one line. A divider is
  // its own flex item, so when the row wraps it would be left dangling at the end of a line.
  // Thresholds are the measured one-line widths: about 460px with all three actions and about
  // 320px with two.
  const hasAllActions = !hideCopyPage && Boolean(docMarkdownPath) && showAgentSetup;
  const actionsDivider = (
    <span
      aria-hidden="true"
      className={cn(
        'h-4 w-px shrink-0 bg-gray-new-85 dark:bg-gray-new-20',
        hasAllActions ? '@max-[464px]:hidden' : '@max-[324px]:hidden'
      )}
    />
  );
  // The actions and the date are separate groups, so on narrow columns the date wraps to its
  // own line (kept right-aligned by ml-auto) instead of sitting next to Set up agent.
  const pageActionsRow = (
    <div className="@container mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-2.5">
      <div className="flex flex-wrap items-center gap-3.5">
        {!hideCopyPage && (
          <>
            <DropdownMenu variant="inline" gitHubPath={gitHubPath} markdownPath={docMarkdownPath} />
            {(docMarkdownPath || showAgentSetup) && actionsDivider}
          </>
        )}
        {docMarkdownPath && (
          <>
            {/* Plain <a>, not <Link>: the .md isn't a Next.js route, so <Link> only
              adds a prefetch and an extra RSC fetch on click. */}
            <a
              className="flex items-center gap-[7px] text-sm leading-none text-gray-new-20 transition-colors duration-[120ms] ease-out hover:text-black-new dark:text-gray-new-94 dark:hover:text-white"
              href={docMarkdownPath}
            >
              <MarkdownViewIcon />
              View as Markdown
            </a>
            {showAgentSetup && actionsDivider}
          </>
        )}
        {showAgentSetup && <AgentSetupButton agentPrompt={agentPrompt} />}
      </div>
      {updatedOn && (
        <LastUpdatedDate
          className="ml-auto text-gray-new-40 dark:text-gray-new-60"
          updatedOn={updatedOn}
          monthFormat="short"
        />
      )}
    </div>
  );

  return (
    <>
      <div
        className={cn(
          'min-w-0 pb-32 lg:pb-24 md:pb-20',
          isChangelog && 'mx-auto',
          className,
          isWideLayout && 'max-w-none'
        )}
      >
        {breadcrumbs?.length > 0 && (
          <Breadcrumbs
            className={cn(isChangelog && 'pt-1', 'mb-7!')}
            breadcrumbs={breadcrumbs}
            baseUrl={breadcrumbsBaseUrl}
          />
        )}

        {isChangelog ? (
          <Changelog currentSlug={currentSlug} posts={changelogPosts} hasMore={changelogHasMore} />
        ) : (
          <article>
            {isFaq ? (
              <>
                {!hideCopyPage && (
                  <div className="mb-5 flex justify-end sm:mb-3">
                    <DropdownMenu gitHubPath={gitHubPath} markdownPath={markdownPath} />
                  </div>
                )}
                <div>
                  <h1
                    className={cn(
                      'text-[36px] leading-tight font-medium tracking-tighter text-balance md:text-[28px]',
                      tag && 'inline'
                    )}
                  >
                    {title}
                  </h1>
                  {tag && (
                    <Tag className="relative -top-1.5 ml-3 inline" label={tag} theme={tagTheme} />
                  )}
                  {subtitle && (
                    <p className="mt-[1.125rem] text-xl leading-tight tracking-extra-tight text-gray-new-40 dark:text-gray-new-70 md:mt-1.5 md:text-lg">
                      {subtitle}
                    </p>
                  )}
                  {updatedOn && <LastUpdatedDate className="mt-4" updatedOn={updatedOn} />}
                </div>
              </>
            ) : (
              // Title block: H1, subtitle, and the actions row as the last child,
              // over a bottom rule. Full content width (no narrow max-width), so
              // the H1 and subtitle no longer wrap early.
              <div
                className={cn(
                  'grid gap-2.5',
                  'mb-3 border-b border-gray-new-90 pb-[18px] dark:border-gray-new-15',
                  !isChangelog && isWideLayout && 'max-w-[860px]! 2xl:max-w-[860px]!',
                  eyebrow && 'max-w-[1100px]! 2xl:max-w-[1100px]!',
                  titleWidth === '530' && '2xl:max-w-[530px]! xl:max-w-[700px]!'
                )}
              >
                {eyebrow && (
                  <div className="text-xs leading-none font-semibold tracking-wider text-gray-new-50 uppercase dark:text-gray-new-70">
                    {eyebrow}
                  </div>
                )}
                <div>
                  {titleLeading ? (
                    <div className="flex items-center gap-3">
                      {titleLeading}
                      {heading}
                    </div>
                  ) : (
                    heading
                  )}
                  {tag && (
                    <Tag className="relative -top-1.5 ml-3 inline" label={tag} theme={tagTheme} />
                  )}
                </div>
                {subtitle && (
                  <p
                    className={cn(
                      eyebrow
                        ? 'text-[40px]! leading-[1.15]! font-semibold! tracking-tight text-gray-new-50 dark:text-gray-new-70 md:text-[28px]!'
                        : 'max-w-[64ch] text-xl leading-tight tracking-extra-tight text-gray-new-40 dark:text-gray-new-70 md:text-lg'
                    )}
                  >
                    {subtitle}
                  </p>
                )}
                {pageActionsRow}
              </div>
            )}
            {aboveContent}
            <Content
              className={cn('mt-10 lg:mt-7 md:mt-5', isSplitLayout && 'split-layout')}
              content={content}
              isPostgres={isPostgres}
            />
          </article>
        )}
        <DocFooter slug={currentSlug} gitHubPath={gitHubPath} />

        {!isChangelog && (
          <NavigationLinks
            className="mt-6"
            previousLink={previousLink}
            nextLink={nextLink}
            basePath={navigationLinksBasePath}
          />
        )}
      </div>

      {/* Regular pages: Show standard right sidebar (hide for wide layout and changelog) */}
      {!isWideLayout && !isChangelog && (
        <Aside
          className="ml-0! w-78 shrink-0 xl:hidden"
          isChangelog={isChangelog}
          enableTableOfContents={enableTableOfContents}
          tableOfContents={tableOfContents}
          gitHubPath={gitHubPath}
          authors={authors}
        />
      )}
      {modal && <Modal {...modal} />}
    </>
  );
};

Post.propTypes = {
  data: PropTypes.shape({
    title: PropTypes.string,
    subtitle: PropTypes.string,
    eyebrow: PropTypes.string,
    enableTableOfContents: PropTypes.bool,
    tag: PropTypes.string,
    tagTheme: PropTypes.string,
    layout: PropTypes.oneOf(['wide', null]),
    titleWidth: PropTypes.oneOf(['530', null]),
    contentLayout: PropTypes.oneOf(['split', null]),
    hideCopyPage: PropTypes.bool,
    agentPrompt: PropTypes.string,
    updatedOn: PropTypes.string,
  }).isRequired,
  content: PropTypes.string.isRequired,
  breadcrumbs: PropTypes.arrayOf(PropTypes.shape({})),
  breadcrumbsBaseUrl: PropTypes.string,
  navigationLinks: PropTypes.exact({
    previousLink: PropTypes.shape({}),
    nextLink: PropTypes.shape({}),
  }).isRequired,
  navigationLinksBasePath: PropTypes.string,
  isChangelog: PropTypes.bool,
  isPostgres: PropTypes.bool,
  changelogPosts: PropTypes.arrayOf(
    PropTypes.shape({
      slug: PropTypes.string,
      content: PropTypes.string,
    })
  ),
  changelogHasMore: PropTypes.bool,
  currentSlug: PropTypes.string.isRequired,
  gitHubPath: PropTypes.string.isRequired,
  markdownPath: PropTypes.string,
  tableOfContents: PropTypes.arrayOf(PropTypes.shape({})),
  authors: PropTypes.arrayOf(
    PropTypes.shape({
      slug: PropTypes.string,
      name: PropTypes.string.isRequired,
      position: PropTypes.string,
      bio: PropTypes.string,
      link: PropTypes.shape({
        url: PropTypes.string,
        title: PropTypes.string,
      }),
      photo: PropTypes.string,
    })
  ),
  aboveContent: PropTypes.node,
  titleLeading: PropTypes.node,
  isFaq: PropTypes.bool,
  className: PropTypes.string,
};

export default Post;
