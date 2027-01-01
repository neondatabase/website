import PropTypes from 'prop-types';

import Container from 'components/shared/container';
import { cn } from 'utils/cn';

import AppsCarousel from './apps-carousel';
import scenarios from './data/scenarios';
import formatUsd from './format-usd';

const COST_ROWS = [
  { key: 'database', label: 'Lakebase Postgres', note: 'Compute + storage' },
  { key: 'auth', label: 'Managed Better Auth', fixed: 'Included' },
  { key: 'branches', label: 'Branches', fixed: '$0' },
  { key: 'objectStorage', label: 'Object Storage' },
  { key: 'functions', label: 'Functions' },
  { key: 'egress', label: 'Egress beyond 500 GB', note: 'Per project' },
];

// Zero and included lines step back so the lines that cost money stand out.
const MUTED_VALUES = ['$0', 'Included'];

// The first column stays in place while the table scrolls sideways on smaller
// screens; the line on its right edge shows only when the table can scroll, and
// the next cell gets extra space so it does not run into that line.
const stickyColumnClassName =
  'sticky left-0 z-10 w-[18%] bg-black-pure pr-4 text-left after:absolute after:inset-y-0 after:right-0 after:hidden after:w-px after:bg-gray-new-30 lg:w-[152px] lg:min-w-[152px] lg:after:block lg:[&+*]:pl-4 md:w-[128px] md:min-w-[128px]';

const RowLabel = ({ label, note }) => (
  <th
    scope="row"
    className={cn(stickyColumnClassName, 'py-2.5 align-top font-normal text-gray-new-80')}
  >
    {label}
    {note && ' '}
    {note && <span className="block text-[13px] text-gray-new-60">{note}</span>}
  </th>
);

RowLabel.propTypes = {
  label: PropTypes.string.isRequired,
  note: PropTypes.string,
};

const Total = ({ value, isAccent }) =>
  value === undefined ? (
    <span className="text-gray-new-60">—</span>
  ) : (
    <span
      className={cn(
        'text-[22px] leading-none tracking-tighter',
        isAccent ? 'text-green-52' : 'text-white'
      )}
    >
      {formatUsd(value)}
      <span className="text-[15px] tracking-extra-tight text-gray-new-60">/mo</span>
    </span>
  );

Total.propTypes = {
  value: PropTypes.number,
  isAccent: PropTypes.bool,
};

const BackendScenarios = () => (
  <section className="mt-28 safe-paddings lg:mt-20" id="backend-cost-examples">
    <Container size="960">
      <h2 className="text-[44px] leading-dense font-normal tracking-tighter text-white lg:text-[36px] md:text-[28px]">
        What a full backend costs on Neon
      </h2>
      <p className="mt-4 max-w-[760px] text-lg leading-normal -tracking-wide text-gray-new-60">
        Neon charges for usage, with no monthly minimum or per-project fee. These five estimates
        cover Postgres, Auth, Object Storage, Functions, and egress.
      </p>

      <AppsCarousel scenarios={scenarios} />

      <h3
        id="monthly-cost-breakdown"
        className="mt-16 text-2xl leading-tight font-normal tracking-tighter text-white"
      >
        Monthly cost breakdown
      </h3>
      <div className="mt-6 no-scrollbars overflow-x-auto lg:-mr-8 lg:pr-8 md:-mr-5 md:pr-5">
        <table
          aria-labelledby="monthly-cost-breakdown"
          aria-describedby="monthly-cost-basis"
          className="w-full min-w-[880px] border-separate border-spacing-0 text-left text-[15px] leading-snug tracking-extra-tight tabular-nums"
        >
          <thead>
            <tr className="align-bottom [&>*]:border-b [&>*]:border-gray-new-30">
              <th
                scope="col"
                className={cn(stickyColumnClassName, 'py-3 font-normal text-gray-new-60')}
              >
                Monthly cost
              </th>
              {scenarios.map(({ id, name, load }) => (
                <th key={id} scope="col" className="py-3 pr-4 font-medium text-white">
                  <a className="transition-colors hover:text-gray-new-70" href={`#${id}`}>
                    {name}
                  </a>{' '}
                  <span className="mt-1 block font-mono text-xs font-normal tracking-normal text-gray-new-60 uppercase">
                    {load}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {COST_ROWS.map(({ key, label, note, fixed }, index) => (
              <tr
                key={key}
                className={cn(
                  index > 0 && '[&>*]:border-t [&>*]:border-dashed [&>*]:border-gray-new-20'
                )}
              >
                <RowLabel label={label} note={note} />
                {scenarios.map(({ id, launch, scale }) => {
                  const plan = launch || scale;
                  const value = fixed || formatUsd(plan[key]);
                  return (
                    <td
                      key={id}
                      className={cn(
                        'py-2.5 pr-4 align-top',
                        MUTED_VALUES.includes(value) ? 'text-gray-new-60' : 'text-white'
                      )}
                    >
                      {value}
                    </td>
                  );
                })}
              </tr>
            ))}
            <tr className="[&>*]:border-t [&>*]:border-gray-new-30">
              <th
                scope="row"
                className={cn(stickyColumnClassName, 'py-4 align-baseline font-medium text-white')}
              >
                Total on Launch
              </th>
              {scenarios.map(({ id, launch }) => (
                <td key={id} className="py-4 pr-4 align-baseline">
                  <Total value={launch?.total} isAccent />
                </td>
              ))}
            </tr>
            <tr className="[&>*]:border-y [&>*]:border-gray-new-30">
              <th
                scope="row"
                className={cn(stickyColumnClassName, 'py-4 align-baseline font-medium text-white')}
              >
                Total on Scale<sup className="text-gray-new-60">*</sup>
              </th>
              {scenarios.map(({ id, scale }) => (
                <td key={id} className="py-4 pr-4 align-baseline">
                  <Total value={scale?.total} />
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex flex-col gap-1.5 text-sm text-gray-new-60">
        <p>
          * Pick Scale if you need compliance (SOC 2, HIPAA), security features like IP Allow and
          Private Networking, an uptime SLA, or longer restore windows.
        </p>
        <p id="monthly-cost-basis">
          Line items use Launch rates except for the high-traffic platform (Scale). Totals are
          rounded to the nearest dollar.{' '}
          <a
            className="text-white underline decoration-white/40 decoration-dashed underline-offset-4 transition-colors hover:decoration-white"
            href="#workload-cost-estimates"
          >
            How we calculated these
          </a>
          .
        </p>
      </div>
    </Container>
  </section>
);

export default BackendScenarios;
