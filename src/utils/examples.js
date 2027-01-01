const fs = require('fs');
const path = require('path');

const yaml = require('js-yaml');

const EXAMPLES_FILE = 'content/data/examples.yaml';

const getExamples = (rootDir = process.cwd()) => {
  const items = yaml.load(fs.readFileSync(path.join(rootDir, EXAMPLES_FILE), 'utf8'));
  return Array.isArray(items) ? items : [];
};

const getExample = (slug, rootDir) => getExamples(rootDir).find((item) => item.slug === slug);

module.exports = { EXAMPLES_FILE, getExamples, getExample };
