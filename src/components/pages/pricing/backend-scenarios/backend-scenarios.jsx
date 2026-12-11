import PropTypes from 'prop-types';

import Container from 'components/shared/container';

import AppsCarousel from './apps-carousel';
import scenarios from './data/scenarios';
import formatUsd from './format-usd';

const COST_ROWS = [
  { key: 'database', label: 'Lakebase Postgres', note: 'Compute + storage' },
  { key: 'auth', label: 'Managed Better Auth', fixed: 'Included' },
  {
    key: 'branches',
    label: 'Branches',
    note: '10 included on Launch, 25 on Scale',
    fixed: '$0',
  },
  { key: 'objectStorage', label: 'Object Storage' },
  { key: 'functions', label: 'Functions' },
  { key: 'egress', label: 'Egress beyond 500 GB', note: 'Per project' },
];

const RowLabel = ({ label, note }) => (
  <td className="py-2.5 pr-4 align-top text-gray-new-80">
    {label}
    {note && <span className="block text-[13px] text-gray-new-50">{note}</span>}
  </td>
);

RowLabel.propTypes = {
  label: PropTypes.string.isRequired,
  note: PropTypes.string,
};

const BackendScenarios = () => (
  <section className="mt-28 safe-paddings lg:mt-20" id="backend-cost-examples">
    <Container size="960">
      <h2 className="text-[44px] leading-dense font-normal tracking-tighter text-white lg:text-[36px] md:text-[28px]">
        What a full backend costs on Neon
      </h2>
      <p className="mt-4 max-w-[760px] text-lg leading-normal -tracking-wide text-gray-new-60">
        Our pricing is usage-based, with no minimums or add-ons. We&apos;ve modeled five example
        apps to give you an idea of typical ranges among our customers.
      </p>

      <AppsCarousel scenarios={scenarios} />

      <h3 className="mt-16 text-2xl leading-tight font-normal tracking-tighter text-white">
        Monthly cost breakdown
      </h3>
      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[880px] border-collapse text-left text-[15px] leading-snug tracking-extra-tight">
          <thead>
            <tr className="border-b border-gray-new-30 align-bottom">
              <th className="w-[18%] py-3 pr-4 font-normal text-gray-new-60">Monthly cost</th>
              {scenarios.map(({ id, name, load }) => (
                <th key={id} className="py-3 pr-4 font-medium text-white">
                  <a className="hover:text-green-52" href={`#${id}`}>
                    {name}
                  </a>
                  <span className="mt-1 block font-mono text-xs font-normal tracking-normal text-gray-new-50 uppercase">
                    {load}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {COST_ROWS.map(({ key, label, note, fixed }) => (
              <tr key={key} className="border-b border-dashed border-gray-new-20">
                <RowLabel label={label} note={note} />
                {scenarios.map(({ id, launch, scale }) => {
                  const plan = launch || scale;
                  return (
                    <td key={id} className="py-2.5 pr-4 align-top text-gray-new-80">
                      {fixed || formatUsd(plan[key])}
                    </td>
                  );
                })}
              </tr>
            ))}
            <tr className="border-b border-gray-new-30">
              <td className="py-3 pr-4 font-medium text-white">Total on Launch</td>
              {scenarios.map(({ id, launch }) => (
                <td key={id} className="py-3 pr-4 text-xl text-green-52">
                  {launch ? `${formatUsd(launch.total)}/mo` : '—'}
                </td>
              ))}
            </tr>
            <tr className="border-b border-gray-new-30">
              <td className="py-3 pr-4 align-top font-medium text-white">
                Total on Scale<sup className="text-gray-new-50">*</sup>
              </td>
              {scenarios.map(({ id, scale }) => (
                <td key={id} className="py-3 pr-4 align-top text-xl text-white">
                  {scale ? `${formatUsd(scale.total)}/mo` : '—'}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex flex-col gap-1.5 text-sm text-gray-new-50">
        <p>
          * Pick Scale if you need compliance (SOC 2, HIPAA), security features like IP Allow and
          Private Networking, an uptime SLA, or longer restore windows. Launch covers everything
          else.
        </p>
        <p>
          Line items show Launch rates (Scale for the high-traffic platform).{' '}
          <a className="text-green-52 underline" href="#workload-cost-estimates">
            How we calculated these
          </a>
          .
        </p>
      </div>
    </Container>
  </section>
);

export default BackendScenarios;
