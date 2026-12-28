import { toJsxRuntime } from 'hast-util-to-jsx-runtime';
import PropTypes from 'prop-types';
import { useMemo } from 'react';
import { Fragment, jsx, jsxs } from 'react/jsx-runtime';
import rehypeSanitize from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import { unified } from 'unified';

const markdown = unified().use(remarkParse).use(remarkGfm).use(remarkRehype).use(rehypeSanitize);
const components = { img: ({ alt }) => alt ?? '' };
export default function Answer({ text }) {
  return useMemo(
    () => toJsxRuntime(markdown.runSync(markdown.parse(text)), { Fragment, jsx, jsxs, components }),
    [text]
  );
}
Answer.propTypes = { text: PropTypes.string.isRequired };
