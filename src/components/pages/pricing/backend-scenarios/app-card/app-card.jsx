import PropTypes from 'prop-types';

import { cn } from 'utils/cn';

import formatUsd from '../format-usd';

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
      'grid h-full grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-x-10 border border-gray-new-20 bg-gray-new-8 p-6 lg:grid-cols-1 lg:gap-y-6 md:p-5',
      className
    )}
    id={id}
  >
    <div className="flex flex-col">
      <span className="font-mono text-xs tracking-normal text-gray-new-50 uppercase">{load}</span>
      <h3 className="mt-2 text-2xl leading-tight font-normal tracking-tighter text-white">
        {name}
      </h3>
      <p className="mt-2 text-[15px] leading-normal text-gray-new-70">{description}</p>
      <div className="mt-5 border-t border-dashed border-gray-new-20 pt-4">
        <span className="font-mono text-xs tracking-normal text-gray-new-50 uppercase">
          Neon setup
        </span>
        <p className="mt-1.5 text-[15px] leading-normal text-gray-new-80">{architecture}</p>
      </div>
      <p className="mt-auto flex gap-6 pt-5 text-[15px] text-gray-new-60">
        {launch && (
          <span>
            Launch <span className="text-xl text-green-52">{formatUsd(launch.total)}</span>/mo
          </span>
        )}
        {scale && (
          <span>
            Scale <span className="text-xl text-white">{formatUsd(scale.total)}</span>/mo
          </span>
        )}
      </p>
    </div>
    <dl className="grid grid-cols-[88px_minmax(0,1fr)] content-start gap-x-4 gap-y-2.5 text-[14px] leading-normal">
      {specs.map(({ label, value }) => (
        <div key={label} className="contents">
          <dt className="text-gray-new-50">{label}</dt>
          <dd className="text-gray-new-80">{value}</dd>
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
