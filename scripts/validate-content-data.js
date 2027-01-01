#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const yaml = require('js-yaml');

const { EXAMPLE_SERVICES, exampleSeoTitle } = require('../src/constants/examples');

const DATA_DIR = path.join(process.cwd(), 'content/data');

const CASE_STUDIES_FILE = path.join(DATA_DIR, 'case-studies.yaml');
const CASE_STUDY_CATEGORIES_FILE = path.join(DATA_DIR, 'case-study-categories.yaml');
const USE_CASES_FILE = path.join(DATA_DIR, 'use-cases.yaml');
const EXAMPLES_FILE = path.join(DATA_DIR, 'examples.yaml');

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function pushError(errors, location, message) {
  errors.push(`${location}: ${message}`);
}

function expectString(errors, location, value, { allowEmpty = false } = {}) {
  if (typeof value !== 'string') {
    pushError(errors, location, `expected string, got ${typeof value}`);
    return false;
  }
  if (!allowEmpty && value.trim().length === 0) {
    pushError(errors, location, 'expected non-empty string');
    return false;
  }
  return true;
}

function expectBoolean(errors, location, value) {
  if (typeof value !== 'boolean') {
    pushError(errors, location, `expected boolean, got ${typeof value}`);
    return false;
  }
  return true;
}

function expectNumber(errors, location, value) {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    pushError(errors, location, `expected number, got ${typeof value}`);
    return false;
  }
  return true;
}

function expectObject(errors, location, value) {
  if (!isPlainObject(value)) {
    pushError(errors, location, 'expected object');
    return false;
  }
  return true;
}

function expectArray(errors, location, value) {
  if (!Array.isArray(value)) {
    pushError(errors, location, 'expected array');
    return false;
  }
  return true;
}

function parseYamlFile(filePath) {
  const raw = fs.readFileSync(filePath, 'utf-8');
  return yaml.load(raw);
}

function validateCategories(categories) {
  const errors = [];
  const slugs = new Set();

  if (!expectArray(errors, 'case-study-categories', categories)) {
    return { errors, categorySlugs: slugs };
  }

  categories.forEach((category, index) => {
    const base = `case-study-categories[${index}]`;
    if (!expectObject(errors, base, category)) return;

    if (expectString(errors, `${base}.slug`, category.slug)) {
      if (slugs.has(category.slug)) {
        pushError(errors, `${base}.slug`, `duplicate slug "${category.slug}"`);
      }
      slugs.add(category.slug);
    }
    expectString(errors, `${base}.name`, category.name);
  });

  return { errors, categorySlugs: slugs };
}

const EVIDENCE_FEATURES = new Set([
  'postgres',
  'branching',
  'autoscaling',
  'scale-to-zero',
  'read-replicas',
  'api',
  'mcp',
  'auth',
  'data-api',
  'functions',
  'object-storage',
  'ai-gateway',
  'realtime',
  'pgvector',
  'logical-replication',
  'serverless-driver',
  'pooling',
  'claimable',
  'azure',
  'vercel-integration',
]);

const BLOG_POSTS_DIR = path.join(process.cwd(), 'content/blog/posts');

// Reduces post Markdown to the text a reader sees, so claims can be stored
// without link targets or emphasis markers and still be checked word for word.
function toPlainText(markdown) {
  return markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/(\*\*|__|\*|`)/g, '')
    .replace(/[ \t]+/g, ' ');
}

function readPostText(slug) {
  for (const ext of ['.md', '.mdx']) {
    const file = path.join(BLOG_POSTS_DIR, `${slug}${ext}`);
    if (fs.existsSync(file)) return toPlainText(fs.readFileSync(file, 'utf8'));
  }
  return null;
}

// Claims are published as customer evidence for agents, so each one must appear
// word for word in the linked post's text. Paraphrases fail the build.
function validateEvidence(errors, base, item, useCaseSlugs) {
  const { evidence } = item;
  if (!expectObject(errors, base, evidence)) return;

  expectString(errors, `${base}.summary`, evidence.summary);
  if (expectString(errors, `${base}.useCase`, evidence.useCase)) {
    if (!useCaseSlugs.has(evidence.useCase)) {
      pushError(
        errors,
        `${base}.useCase`,
        `unknown use case "${evidence.useCase}" (expected an icon from use-cases.yaml)`
      );
    }
  }
  if (expectString(errors, `${base}.date`, evidence.date)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(evidence.date)) {
      pushError(errors, `${base}.date`, 'expected YYYY-MM-DD');
    }
  }
  if (expectArray(errors, `${base}.features`, evidence.features)) {
    evidence.features.forEach((feature, i) => {
      if (!EVIDENCE_FEATURES.has(feature)) {
        pushError(errors, `${base}.features[${i}]`, `unknown feature "${feature}"`);
      }
    });
  }
  if (!expectArray(errors, `${base}.claims`, evidence.claims)) return;

  const source = item.isInternal ? readPostText(item.internalPostSlug) : null;
  if (item.isInternal && source === null && evidence.claims.length > 0) {
    pushError(errors, `${base}.claims`, `post "${item.internalPostSlug}" not found`);
    return;
  }
  evidence.claims.forEach((claim, i) => {
    if (!expectString(errors, `${base}.claims[${i}]`, claim)) return;
    if (source !== null && !source.includes(claim)) {
      pushError(errors, `${base}.claims[${i}]`, 'not found verbatim in the linked post');
    }
  });
}

function validateCaseStudies(caseStudies, categorySlugs, useCaseSlugs = new Set()) {
  const errors = [];
  const ids = new Set();

  if (!expectArray(errors, 'case-studies', caseStudies)) {
    return { errors, caseStudyIds: ids };
  }

  caseStudies.forEach((item, index) => {
    const base = `case-studies[${index}]`;
    if (!expectObject(errors, base, item)) return;

    if (expectString(errors, `${base}.id`, item.id)) {
      if (ids.has(item.id)) {
        pushError(errors, `${base}.id`, `duplicate id "${item.id}"`);
      }
      ids.add(item.id);
    }

    expectString(errors, `${base}.title`, item.title);
    expectBoolean(errors, `${base}.isFeatured`, item.isFeatured);
    expectString(errors, `${base}.quote`, item.quote, { allowEmpty: true });

    if (expectObject(errors, `${base}.author`, item.author)) {
      expectString(errors, `${base}.author.name`, item.author.name, { allowEmpty: true });
      expectString(errors, `${base}.author.post`, item.author.post, { allowEmpty: true });
    }

    if (expectObject(errors, `${base}.logo`, item.logo)) {
      expectString(errors, `${base}.logo.mediaItemUrl`, item.logo.mediaItemUrl);
      if (expectObject(errors, `${base}.logo.mediaDetails`, item.logo.mediaDetails)) {
        expectNumber(errors, `${base}.logo.mediaDetails.width`, item.logo.mediaDetails.width);
        expectNumber(errors, `${base}.logo.mediaDetails.height`, item.logo.mediaDetails.height);
      }
      if (item.logo.displayHeight !== undefined) {
        expectNumber(errors, `${base}.logo.displayHeight`, item.logo.displayHeight);
      }
    }

    if (item.caseStudiesPage !== undefined) {
      if (expectObject(errors, `${base}.caseStudiesPage`, item.caseStudiesPage)) {
        expectNumber(
          errors,
          `${base}.caseStudiesPage.testimonialOrder`,
          item.caseStudiesPage.testimonialOrder
        );

        if (item.caseStudiesPage.hideFromGrid !== undefined) {
          expectBoolean(
            errors,
            `${base}.caseStudiesPage.hideFromGrid`,
            item.caseStudiesPage.hideFromGrid
          );
        }

        if (item.caseStudiesPage.testimonialLogo !== undefined) {
          if (
            expectObject(
              errors,
              `${base}.caseStudiesPage.testimonialLogo`,
              item.caseStudiesPage.testimonialLogo
            )
          ) {
            expectString(
              errors,
              `${base}.caseStudiesPage.testimonialLogo.mediaItemUrl`,
              item.caseStudiesPage.testimonialLogo.mediaItemUrl
            );
            if (
              expectObject(
                errors,
                `${base}.caseStudiesPage.testimonialLogo.mediaDetails`,
                item.caseStudiesPage.testimonialLogo.mediaDetails
              )
            ) {
              expectNumber(
                errors,
                `${base}.caseStudiesPage.testimonialLogo.mediaDetails.width`,
                item.caseStudiesPage.testimonialLogo.mediaDetails.width
              );
              expectNumber(
                errors,
                `${base}.caseStudiesPage.testimonialLogo.mediaDetails.height`,
                item.caseStudiesPage.testimonialLogo.mediaDetails.height
              );
            }
          }
        }
      }
    }

    const isInternalOk = expectBoolean(errors, `${base}.isInternal`, item.isInternal);
    const internalSlugOk = expectString(errors, `${base}.internalPostSlug`, item.internalPostSlug, {
      allowEmpty: true,
    });
    const externalUrlOk = expectString(errors, `${base}.externalUrl`, item.externalUrl, {
      allowEmpty: true,
    });

    if (isInternalOk && internalSlugOk && externalUrlOk) {
      if (item.isInternal && item.internalPostSlug.trim().length === 0) {
        pushError(errors, `${base}.internalPostSlug`, 'must be non-empty when isInternal=true');
      }
      if (!item.isInternal && item.externalUrl.trim().length === 0) {
        pushError(errors, `${base}.externalUrl`, 'must be non-empty when isInternal=false');
      }
    }

    if (item.evidence !== undefined) {
      validateEvidence(errors, `${base}.evidence`, item, useCaseSlugs);
    }

    if (expectArray(errors, `${base}.categories`, item.categories)) {
      item.categories.forEach((category, catIndex) => {
        const categoryBase = `${base}.categories[${catIndex}]`;
        if (!expectObject(errors, categoryBase, category)) return;

        if (expectString(errors, `${categoryBase}.slug`, category.slug)) {
          if (!categorySlugs.has(category.slug)) {
            pushError(
              errors,
              `${categoryBase}.slug`,
              `unknown category slug "${category.slug}" (not found in case-study-categories.yaml)`
            );
          }
        }
        expectString(errors, `${categoryBase}.name`, category.name);
      });
    }
  });

  return { errors, caseStudyIds: ids };
}

function validateUseCases(useCases, caseStudyIds) {
  const errors = [];

  if (!expectArray(errors, 'use-cases', useCases)) {
    return errors;
  }

  useCases.forEach((item, index) => {
    const base = `use-cases[${index}]`;
    if (!expectObject(errors, base, item)) return;

    expectString(errors, `${base}.icon`, item.icon);
    expectString(errors, `${base}.title`, item.title);
    expectString(errors, `${base}.description`, item.description);
    expectString(errors, `${base}.link`, item.link);

    if (expectString(errors, `${base}.linkedCaseStudy`, item.linkedCaseStudy)) {
      if (!caseStudyIds.has(item.linkedCaseStudy)) {
        pushError(
          errors,
          `${base}.linkedCaseStudy`,
          `unknown case study id "${item.linkedCaseStudy}" (not found in case-studies.yaml)`
        );
      }
    }

    if (expectArray(errors, `${base}.tags`, item.tags)) {
      item.tags.forEach((tag, tagIndex) => {
        const tagBase = `${base}.tags[${tagIndex}]`;
        if (!expectObject(errors, tagBase, tag)) return;

        expectString(errors, `${tagBase}.slug`, tag.slug);
        expectString(errors, `${tagBase}.name`, tag.name);
      });
    }
  });

  return errors;
}

const EXAMPLE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const META_DESCRIPTION_MAX_LENGTH = 160;
const SEO_TITLE_MAX_LENGTH = 60;

function expectHttpsUrl(errors, location, value) {
  if (!expectString(errors, location, value)) return;
  if (!/^https:\/\/\S+$/.test(value)) pushError(errors, location, 'expected an https:// URL');
}

function validateExamples(examples) {
  const errors = [];
  const slugs = new Set();

  if (!expectArray(errors, 'examples', examples)) return errors;

  examples.forEach((item, index) => {
    const base = `examples[${index}]`;
    if (!expectObject(errors, base, item)) return;

    if (expectString(errors, `${base}.slug`, item.slug)) {
      if (!EXAMPLE_SLUG.test(item.slug)) {
        pushError(errors, `${base}.slug`, 'expected lowercase words separated by hyphens');
      }
      if (slugs.has(item.slug)) pushError(errors, `${base}.slug`, `duplicate slug "${item.slug}"`);
      slugs.add(item.slug);
    }

    ['name', 'title', 'tagline', 'about'].forEach((field) =>
      expectString(errors, `${base}.${field}`, item[field])
    );

    if (item.seoTitle !== undefined) expectString(errors, `${base}.seoTitle`, item.seoTitle);
    if (typeof item.title === 'string') {
      const seoTitle = exampleSeoTitle(item);
      if (seoTitle.length > SEO_TITLE_MAX_LENGTH) {
        pushError(
          errors,
          item.seoTitle === undefined ? `${base}.title` : `${base}.seoTitle`,
          `title tag "${seoTitle}" is ${seoTitle.length} characters, expected ${SEO_TITLE_MAX_LENGTH} or fewer (add or shorten seoTitle)`
        );
      }
    }

    if (expectString(errors, `${base}.description`, item.description)) {
      if (item.description.length > META_DESCRIPTION_MAX_LENGTH) {
        pushError(
          errors,
          `${base}.description`,
          `${item.description.length} characters, expected ${META_DESCRIPTION_MAX_LENGTH} or fewer`
        );
      }
    }

    if (expectArray(errors, `${base}.howItWorks`, item.howItWorks)) {
      item.howItWorks.forEach((line, i) => expectString(errors, `${base}.howItWorks[${i}]`, line));
    }

    if (expectArray(errors, `${base}.services`, item.services)) {
      item.services.forEach((service, i) => {
        if (!Object.hasOwn(EXAMPLE_SERVICES, service)) {
          pushError(errors, `${base}.services[${i}]`, `unknown service "${service}"`);
        }
      });
    }

    if (item.liveUrl === undefined && item.repoUrl === undefined) {
      pushError(errors, base, 'expected a liveUrl, a repoUrl, or both');
    }
    if (item.liveUrl !== undefined) expectHttpsUrl(errors, `${base}.liveUrl`, item.liveUrl);
    if (item.repoUrl !== undefined) {
      expectHttpsUrl(errors, `${base}.repoUrl`, item.repoUrl);
      if (typeof item.repoUrl === 'string' && !item.repoUrl.startsWith('https://github.com/')) {
        pushError(errors, `${base}.repoUrl`, 'expected a GitHub repository URL');
      }
    }

    if (expectString(errors, `${base}.image`, item.image)) {
      if (!fs.existsSync(path.join(process.cwd(), 'public', item.image))) {
        pushError(errors, `${base}.image`, `file not found in public/: ${item.image}`);
      }
    }
  });

  examples.forEach((item, index) => {
    if (item?.related === undefined) return;
    if (!expectArray(errors, `examples[${index}].related`, item.related)) return;
    item.related.forEach((slug, i) => {
      if (!slugs.has(slug)) {
        pushError(errors, `examples[${index}].related[${i}]`, `unknown example slug "${slug}"`);
      }
    });
  });

  return errors;
}

function validateContentData() {
  const categories = parseYamlFile(CASE_STUDY_CATEGORIES_FILE);
  const caseStudies = parseYamlFile(CASE_STUDIES_FILE);
  const useCases = parseYamlFile(USE_CASES_FILE);
  const examples = parseYamlFile(EXAMPLES_FILE);

  const categoriesResult = validateCategories(categories);
  const useCaseSlugs = new Set(
    Array.isArray(useCases) ? useCases.map((useCase) => useCase?.icon).filter(Boolean) : []
  );
  const caseStudiesResult = validateCaseStudies(
    caseStudies,
    categoriesResult.categorySlugs,
    useCaseSlugs
  );
  const useCasesErrors = validateUseCases(useCases, caseStudiesResult.caseStudyIds);

  return [
    ...categoriesResult.errors,
    ...caseStudiesResult.errors,
    ...useCasesErrors,
    ...validateExamples(examples),
  ];
}

function run() {
  try {
    const errors = validateContentData();

    if (errors.length > 0) {
      console.error('Content data validation failed:\n');
      errors.forEach((error) => console.error(`- ${error}`));
      console.error(`\nTotal errors: ${errors.length}`);
      process.exit(1);
    }

    console.log('Content data validation passed.');
  } catch (error) {
    console.error('Content data validation crashed:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  run();
}

module.exports = {
  toPlainText,
  validateContentData,
  validateExamples,
};
