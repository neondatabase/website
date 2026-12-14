import PropTypes from 'prop-types';

import { cn } from 'utils/cn';

import formatUsd from '../format-usd';

const labelClassName = 'font-mono text-xs leading-none tracking-normal text-gray-new-60 uppercase';

const Price = ({ label, total, isAccent }) => (
  <p className="text-[15px] leading-none tracking-extra-tight text-gray-new-60">
    <span className={cn(labelClassName, 'block')}>{label}</span>{' '}
    <span
      className={cn(
        'mt-3.5 inline-block text-[32px] leading-none tracking-tighter tabular-nums lg:mt-2 lg:text-[28px]',
        isAccent ? 'text-green-52' : 'text-white'
      )}
    >
      {formatUsd(total)}
    </span>
    /mo{' '}
  </p>
);

Price.propTypes = {
  label: PropTypes.string.isRequired,
  total: PropTypes.number.isRequired,
  isAccent: PropTypes.bool,
};

const AppCard = ({
  className,
  id,
  name,
  load,
  description,
  architecture,
  specs,
  launch,
  scale,
}) => (
  <article
    className={cn(
      'grid h-full grid-cols-[minmax(0,1fr)_256px] grid-rows-[auto_1fr] border border-gray-new-30 lg:grid-cols-1 lg:grid-rows-[auto_auto_1fr]',
      className
    )}
    id={id}
  >
    <div className="col-start-1 row-start-1 px-7 pt-6 lg:px-6 lg:pt-6 md:px-5 md:pt-5">
      <span className={cn(labelClassName, 'block')}>{load}</span>{' '}
      <h3 className="mt-3 text-[32px] leading-[1.125] font-normal tracking-tighter text-white lg:text-[28px] md:text-[26px]">
        {name}{' '}
      </h3>
      <p className="mt-2.5 max-w-[480px] text-lg leading-snug tracking-extra-tight text-gray-new-80 lg:text-[17px] md:text-base">
        {description}{' '}
      </p>
    </div>

    <div className="col-start-2 row-span-2 row-start-1 flex flex-col border-l border-gray-new-30 px-7 py-6 lg:col-start-1 lg:row-span-1 lg:row-start-2 lg:mt-6 lg:border-y lg:border-l-0 lg:p-6 md:p-5">
      <div className="flex flex-col gap-y-6 lg:flex-row lg:flex-wrap lg:gap-x-12">
        {launch && <Price label="Launch" total={launch.total} isAccent />}
        {scale && <Price label="Scale" total={scale.total} />}
      </div>
      <dl className="mt-auto border-t border-dashed border-gray-new-20 pt-4 text-[15px] leading-normal tracking-extra-tight lg:mt-5">
        <dt className={labelClassName}>Neon setup</dt>{' '}
        <dd className="mt-1.5 text-white">{architecture} </dd>
      </dl>
    </div>

    <dl className="col-start-1 row-start-2 flex flex-col px-7 pt-5 pb-6 text-[14px] leading-normal tracking-extra-tight lg:row-start-3 lg:px-6 lg:pb-6 md:px-5 md:pb-5">
      {specs.map(({ label, value }) => (
        <div
          key={label}
          className="grid grid-cols-[112px_minmax(0,1fr)] gap-x-6 border-t border-dashed border-gray-new-20 py-2.5 last:pb-0 lg:first:border-t-0 lg:first:pt-0 md:grid-cols-[84px_minmax(0,1fr)] md:gap-x-3"
        >
          <dt className={cn(labelClassName, 'pt-1.5')}>{label}</dt>{' '}
          <dd className="text-white">{value} </dd>
        </div>
      ))}
    </dl>
  </article>
);

AppCard.propTypes = {
  className: PropTypes.string,
  id: PropTypes.string.isRequired,
  name: PropTypes.string.isRequired,
  load: PropTypes.string.isRequired,
  description: PropTypes.string.isRequired,
  architecture: PropTypes.string.isRequired,
  specs: PropTypes.arrayOf(
    PropTypes.shape({ label: PropTypes.string.isRequired, value: PropTypes.string.isRequired })
  ).isRequired,
  launch: PropTypes.shape({ total: PropTypes.number }),
  scale: PropTypes.shape({ total: PropTypes.number }),
};

export default AppCard;
