import PropTypes from 'prop-types';

import Container from 'components/shared/container';
import SectionLabel from 'components/shared/section-label';

import {
  formatEndpoints,
  formatInputs,
  formatMonth,
  formatPricePerMillion,
  formatTokens,
} from '../format';

// Every value here is read from the catalog row, never typed into copy, so the
// page shows the same numbers as /models.json after each build refresh.
export const buildSpecItems = ({ row, model }) => {
  const items = [
    { id: 'model-id', label: 'Model ID', value: model.id, isCode: true },
    { id: 'lab', label: 'Lab', value: row.labName },
    { id: 'provider', label: 'Served by', value: row.providerName },
    { id: 'inputs', label: 'Inputs', value: formatInputs(row.inputs) },
    {
      id: 'context',
      label: 'Context window',
      value: `${formatTokens(model.limit?.context)} tokens`,
    },
    {
      id: 'output',
      label: 'Max output',
      value: model.limit?.output ? `${formatTokens(model.limit.output)} tokens` : null,
    },
    {
      id: 'input-price',
      label: 'Input',
      value: formatPricePerMillion(model.cost?.input),
      unit: '/ 1M tokens',
    },
    {
      id: 'output-price',
      label: 'Output',
      value: formatPricePerMillion(model.cost?.output),
      unit: '/ 1M tokens',
    },
    {
      id: 'cache-read-price',
      label: 'Cached input',
      value: formatPricePerMillion(model.cost?.cache_read),
      unit: '/ 1M tokens',
    },
    { id: 'knowledge', label: 'Knowledge cutoff', value: formatMonth(model.knowledge) },
    { id: 'released', label: 'Released', value: formatMonth(model.release_date) },
    { id: 'endpoints', label: 'Endpoints', value: formatEndpoints(row.endpoints) },
  ];
  return items.filter(({ value }) => value);
};

const Specs = ({ content, row, model }) => {
  const items = buildSpecItems({ row, model });

  return (
    <section
      className="specs mt-40 safe-paddings xl:mt-32 lg:mt-24 md:mt-20"
      aria-labelledby="ai-gateway-model-specs-heading"
    >
      <Container size="1344">
        <SectionLabel className="mb-5" theme="white">
          {content.label}
        </SectionLabel>
        <h2
          className="text-[2.75rem] leading-dense tracking-tighter text-pretty xl:text-[2.25rem] lg:text-[2rem] md:text-[1.75rem]"
          id="ai-gateway-model-specs-heading"
        >
          {content.title}
        </h2>
        <dl className="mt-12 grid grid-cols-4 gap-px bg-gray-new-15 lg:mt-10 lg:grid-cols-3 md:mt-8 md:grid-cols-2">
          {items.map(({ id, label, value, unit, isCode }) => (
            <div
              className="flex flex-col gap-y-3 bg-black-pure p-6 xl:p-5 md:gap-y-2 md:p-4"
              key={id}
            >
              <dt className="text-sm leading-none tracking-extra-tight text-gray-new-60">
                {label}
              </dt>
              <dd className="text-[1.375rem] leading-snug tracking-tighter text-white xl:text-xl md:text-lg">
                {isCode ? (
                  <code className="font-mono text-[1.125rem] tracking-tight md:text-base">
                    {value}
                  </code>
                ) : (
                  value
                )}
                {unit ? (
                  <span className="ml-1.5 text-sm tracking-extra-tight text-gray-new-50">
                    {unit}
                  </span>
                ) : null}
              </dd>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  );
};

Specs.propTypes = {
  content: PropTypes.shape({
    label: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired,
  }).isRequired,
  row: PropTypes.object.isRequired,
  model: PropTypes.object.isRequired,
};

export default Specs;
