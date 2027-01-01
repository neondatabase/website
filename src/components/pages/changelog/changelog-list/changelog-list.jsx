import PropTypes from 'prop-types';

import { cn } from 'utils/cn';

import ChangelogLoader from './changelog-loader';
import ChangelogPost from './changelog-post';

// Renders the entries the page was built with; ChangelogLoader fetches older
// ones on scroll. `hasMore` says whether any older entries exist.
const ChangelogList = ({ className, posts, hasMore = false }) => (
  <div className={cn('changelog-list sm:space-y-7', className)}>
    {posts.map((item) => (
      <ChangelogPost key={item.slug} {...item} />
    ))}
    {hasMore && <ChangelogLoader initialOffset={posts.length} />}
  </div>
);

ChangelogList.propTypes = {
  className: PropTypes.string,
  posts: PropTypes.arrayOf(
    PropTypes.shape({
      slug: PropTypes.string.isRequired,
      content: PropTypes.string.isRequired,
    })
  ).isRequired,
  hasMore: PropTypes.bool,
};

export default ChangelogList;
