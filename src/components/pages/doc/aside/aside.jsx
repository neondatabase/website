import Image from 'next/image';
import PropTypes from 'prop-types';

import Actions from 'components/pages/doc/actions';
import ChangelogForm from 'components/shared/changelog-form';
import Link from 'components/shared/link';
import TableOfContents from 'components/shared/table-of-contents';
import { GUIDES_BASE_PATH } from 'constants/guides';
import { cn } from 'utils/cn';

const Aside = ({
  isTemplate,
  isChangelog,
  enableTableOfContents,
  tableOfContents,
  gitHubPath,
  editAction,
  className,
  authors = [],
}) => {
  const linkClassName =
    'block w-fit border-b border-secondary-8 text-[14px] leading-tight text-secondary-8 transition-colors duration-200 hover:border-transparent! dark:border-green-45 dark:text-green-45';

  return (
    <div
      data-docs-aside
      className={cn(
        'relative -ml-6 w-full max-w-[312px] transition-opacity duration-150 data-[occluded=true]:pointer-events-none data-[occluded=true]:opacity-0 xl:hidden',
        isTemplate
          ? 'col-span-2 col-start-11 mt-4 min-w-64 justify-self-end 2xl:col-span-3 2xl:col-start-10 2xl:ml-auto'
          : '',
        className
      )}
    >
      <div className="sticky top-[84px] flex max-h-[calc(100vh-84px)] w-full max-w-64 flex-col pb-5 2xl:justify-self-end">
        {enableTableOfContents && (
          <TableOfContents items={tableOfContents} isTemplate={isTemplate} />
        )}
        {isChangelog && <ChangelogForm isSidebar />}

        {!isChangelog && (
          <Actions
            gitHubPath={gitHubPath}
            editAction={editAction}
            isTemplate={isTemplate}
            withBorder={enableTableOfContents}
          />
        )}

        {authors.length > 0 && (
          <div className="mt-4 border-t border-gray-new-90 pt-4 dark:border-gray-new-15/70 lg:rounded-lg lg:bg-gray-new-95 lg:p-5 dark:lg:bg-gray-new-10">
            <p className="mb-5 text-[12px] leading-none font-semibold -tracking-extra-tight text-gray-new-60 uppercase dark:text-gray-new-50 lg:hidden">
              {authors.length > 1 ? 'Authors' : 'Author'}
            </p>
            <div className="flex flex-col gap-y-5">
              {authors.map((author) => (
                <div key={author.slug}>
                  <div className="flex items-start gap-2.5">
                    {author.photo && (
                      <Image
                        className="block rounded-full"
                        src={author.photo}
                        alt={author.name}
                        width={40}
                        height={40}
                      />
                    )}
                    <div>
                      <span className="post-author block leading-tight">{author.name}</span>
                      {author.position && (
                        <span className="mt-1 block text-[14px] text-gray-new-50 dark:text-gray-new-60">
                          {author.position}
                        </span>
                      )}
                    </div>
                  </div>
                  {author.bio && (
                    <p className="mt-4 text-[14px] leading-normal text-gray-new-40 dark:text-gray-new-80 lg:text-sm md:mt-3">
                      {author.bio}
                    </p>
                  )}
                  {author.link && (
                    <div className="mt-2 flex items-center gap-4 md:mt-1.5">
                      <Link className={linkClassName} to={author.link.url} target="_blank">
                        {author.link.title}
                      </Link>
                      <Link
                        className={linkClassName}
                        to={`${GUIDES_BASE_PATH}authors/${author.slug}`}
                      >
                        Other guides
                      </Link>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

Aside.propTypes = {
  isTemplate: PropTypes.bool,
  isChangelog: PropTypes.bool,
  enableTableOfContents: PropTypes.bool,
  tableOfContents: PropTypes.array,
  gitHubPath: PropTypes.string,
  editAction: PropTypes.node,
  className: PropTypes.string,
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
};

export default Aside;
