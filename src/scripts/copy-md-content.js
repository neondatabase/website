/**
 * Post-build script to process MDX content into LLM-friendly markdown
 *
 * This script processes all content routes, converting MDX components
 * into clean markdown that AI agents can understand.
 */

const path = require('path');

const { CONTENT_ROUTES, STANDALONE_PAGE_MARKDOWN_SOURCES } = require('../constants/content');

const { processAllContentParallel, processStandalonePages } = require('./process-md-for-llms');

(async () => {
  console.log('Processing markdown content for LLMs...\n');
  try {
    const projectRoot = path.resolve(__dirname, '../..');
    await processAllContentParallel(CONTENT_ROUTES, projectRoot);
    await processStandalonePages(STANDALONE_PAGE_MARKDOWN_SOURCES, projectRoot);
    console.log('\nDone processing markdown content.');
  } catch (err) {
    console.error('Error occurred while processing markdown files:', err);
    process.exit(1);
  }
})();
