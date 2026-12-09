import PropTypes from 'prop-types';

import Container from 'components/shared/container';
import LastUpdatedDate from 'components/shared/doc-footer/last-updated-date';
import Item from 'components/shared/faq/item';

// Uses the shared FAQ accordion item inside this page's own grid, so the section
// lines up with the 1344 container the rest of the hub uses. Shares its gray background
// with Key facts right below, so the two read as one block (as on /lakebase).
const Faq = ({ title, items, updatedOn = null }) => (
  <section
    className="faq bg-gray-new-10 pt-40 safe-paddings pb-10 xl:pt-32 lg:pt-24 lg:pb-6 md:pt-20 md:pb-4 sm:pt-16"
    id="faq"
  >
    <Container className="grid grid-cols-[1fr_2fr] gap-x-16 gap-y-8 lg:grid-cols-1" size="1344">
      <div>
        <h2 className="text-[3rem] leading-dense font-normal tracking-tighter text-balance text-white xl:text-[2.5rem] lg:text-4xl md:text-[1.75rem]">
          {title}
        </h2>
      </div>
      <div className="border-t border-gray-new-20">
        <ul className="flex w-full flex-col">
          {items.map((item, index) => (
            <Item {...item} index={index} key={item.question} />
          ))}
        </ul>
        {updatedOn && (
          <LastUpdatedDate
            className="mt-8 text-gray-new-60 dark:text-gray-new-60"
            updatedOn={updatedOn}
          />
        )}
      </div>
    </Container>
  </section>
);

Faq.propTypes = {
  title: PropTypes.string.isRequired,
  items: PropTypes.arrayOf(
    PropTypes.shape({
      question: PropTypes.string.isRequired,
      answer: PropTypes.string.isRequired,
      id: PropTypes.string,
    })
  ).isRequired,
  updatedOn: PropTypes.string,
};

export default Faq;
