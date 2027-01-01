import { describe, expect, it } from 'vitest';

import {
  REGISTRY_PYTHON_LANGUAGE,
  REGISTRY_TYPESCRIPT_LANGUAGE,
  filterRegistryTemplates,
  isPythonRegistryTemplate,
  matchesRegistryTemplateQuery,
  normalizeRegistryTemplates,
  registryLanguageIds,
  registryLanguageLabel,
  registryTemplateLanguage,
} from './function-registry';

const node = { id: 'rest-api', title: 'REST API', description: 'A REST API.', categories: [] };
const explicitNode = { ...node, id: 'explicit-node', runtime: 'nodejs24' };
const python = { ...node, id: 'python', title: 'Python function', runtime: 'python314' };

describe('function template language', () => {
  it('treats templates without a runtime as TypeScript, the schema default', () => {
    expect(registryTemplateLanguage(node)).toBe(REGISTRY_TYPESCRIPT_LANGUAGE);
    expect(registryTemplateLanguage(explicitNode)).toBe(REGISTRY_TYPESCRIPT_LANGUAGE);
    expect(registryTemplateLanguage(undefined)).toBe(REGISTRY_TYPESCRIPT_LANGUAGE);
  });

  it('treats any python runtime as Python', () => {
    expect(registryTemplateLanguage(python)).toBe(REGISTRY_PYTHON_LANGUAGE);
    expect(registryTemplateLanguage({ runtime: 'python315' })).toBe(REGISTRY_PYTHON_LANGUAGE);
    expect(isPythonRegistryTemplate(python)).toBe(true);
    expect(isPythonRegistryTemplate(node)).toBe(false);
  });

  it('ignores malformed runtimes', () => {
    expect(registryTemplateLanguage({ runtime: 'Python 3.14' })).toBe(REGISTRY_TYPESCRIPT_LANGUAGE);
    expect(registryTemplateLanguage({ runtime: ['python314'] })).toBe(REGISTRY_TYPESCRIPT_LANGUAGE);
  });

  it('labels languages', () => {
    expect(registryLanguageLabel(REGISTRY_TYPESCRIPT_LANGUAGE)).toBe('TypeScript');
    expect(registryLanguageLabel(REGISTRY_PYTHON_LANGUAGE)).toBe('Python');
  });

  it('lists only the languages the catalog uses, in a fixed order', () => {
    expect(registryLanguageIds([node, explicitNode])).toEqual([REGISTRY_TYPESCRIPT_LANGUAGE]);
    expect(registryLanguageIds([python, node])).toEqual([
      REGISTRY_TYPESCRIPT_LANGUAGE,
      REGISTRY_PYTHON_LANGUAGE,
    ]);
  });

  it('keeps a valid runtime from the index entry and drops an invalid one', () => {
    const [valid, invalid] = normalizeRegistryTemplates({
      templates: [python, { ...node, id: 'bad', runtime: 42 }],
    });
    expect(valid.runtime).toBe('python314');
    expect(invalid.runtime).toBeNull();
  });
});

describe('filtering function templates by language', () => {
  const templates = [node, explicitNode, python];
  const ids = (list) => list.map(({ id }) => id);

  it('keeps every template when no language is selected', () => {
    expect(ids(filterRegistryTemplates(templates))).toEqual(ids(templates));
  });

  it('keeps the templates in any selected language', () => {
    expect(ids(filterRegistryTemplates(templates, { languages: ['python'] }))).toEqual(['python']);
    expect(ids(filterRegistryTemplates(templates, { languages: ['typescript'] }))).toEqual([
      'rest-api',
      'explicit-node',
    ]);
    expect(
      filterRegistryTemplates(templates, { languages: ['typescript', 'python'] })
    ).toHaveLength(3);
  });

  it('combines the language with the other filters', () => {
    const tagged = [
      { ...python, categories: ['api'] },
      { ...node, categories: ['api'] },
    ];
    expect(
      ids(filterRegistryTemplates(tagged, { categories: ['api'], languages: ['python'] }))
    ).toEqual(['python']);
  });

  it('matches the language label in search', () => {
    expect(matchesRegistryTemplateQuery(python, 'python')).toBe(true);
    expect(matchesRegistryTemplateQuery(node, 'typescript')).toBe(true);
    expect(matchesRegistryTemplateQuery(node, 'python')).toBe(false);
  });
});
