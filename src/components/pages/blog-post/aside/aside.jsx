import PropTypes from 'prop-types';

import TableOfContents from 'components/shared/table-of-contents';

const Aside = ({ tableOfContents }) => (
  <aside className="aside col-span-2 col-end-13 row-start-1 row-end-3 mt-6 -ml-8 max-w-[298px] xl:col-start-9 xl:col-end-13 xl:-ml-0! lg:hidden">
    {tableOfContents?.length > 0 && (
      <div className="sticky top-1/2 -m-1 no-scrollbars max-h-[calc(100vh-200px)] -translate-y-1/2 overflow-y-auto p-1">
        <TableOfContents items={tableOfContents} />
      </div>
    )}
  </aside>
);

Aside.propTypes = {
  tableOfContents: PropTypes.arrayOf(PropTypes.object),
};

export default Aside;
