import { cn } from 'utils/cn';

// Small decorative UI sketches, one per product, matched to items by position.
// The values are made up; the real content is the text under each one.

const mono = 'font-mono text-[11px] leading-none';

const StateTable = () => (
  <div className="w-full border border-gray-new-20 bg-black-pure">
    <div className={cn(mono, 'grid grid-cols-[3rem_1fr_1fr] px-3 py-2.5 text-gray-new-50')}>
      <span>id</span>
      <span>stage</span>
      <span>branch</span>
    </div>
    {[
      ['142', 'build', 'request/142', true],
      ['143', 'verify', 'request/143', true],
      ['144', 'plan', 'none yet', false],
    ].map(([id, stage, branch, hasBranch]) => (
      <div
        className={cn(
          mono,
          'grid grid-cols-[3rem_1fr_1fr] border-t border-gray-new-20 px-3 py-2.5 text-gray-new-80'
        )}
        key={id}
      >
        <span className="text-gray-new-50">{id}</span>
        <span>{stage}</span>
        <span className={hasBranch ? 'text-green-52' : 'text-gray-new-50'}>{branch}</span>
      </div>
    ))}
  </div>
);

const CronTick = () => (
  <div className="w-full">
    <div className={cn(mono, 'flex items-center justify-between')}>
      <span className="flex items-center gap-1.5 bg-green-52/10 px-1.5 py-1 text-green-52">
        <span className="size-1.5 rounded-full bg-green-52" />
        Tick complete
      </span>
      <span className="text-gray-new-50">every minute</span>
    </div>
    <div className="mt-3 grid grid-cols-[repeat(24,minmax(0,1fr))] gap-0.5">
      {Array.from({ length: 48 }, (_, index) => (
        <span
          className={cn('aspect-square', index < 41 ? 'bg-gray-new-90' : 'bg-gray-new-20')}
          key={index}
        />
      ))}
    </div>
    <ul className={cn(mono, 'mt-4 flex flex-col gap-2.5 text-gray-new-60')}>
      <li className="flex items-center gap-2">
        <span className="size-2 border border-gray-new-60 bg-gray-new-30" />
        Reading open requests
      </li>
      <li className="flex items-center gap-2">
        <span className="size-2 border border-gray-new-60 bg-gray-new-30" />
        Starting the next stage
      </li>
    </ul>
  </div>
);

const GatewayCost = () => (
  <div className="w-full">
    <div
      className={cn(
        mono,
        'flex items-center gap-2 border border-gray-new-20 bg-black-pure px-3 py-3 text-gray-new-80'
      )}
    >
      <span className="size-1.5 rounded-full bg-green-52" />
      <span className="text-green-52">POST</span>
      <span className="truncate">/v1/chat/completions</span>
    </div>
    <ul className={cn(mono, 'mt-4 flex flex-col gap-3 text-gray-new-60')}>
      {[
        ['request/142', '$0.84'],
        ['request/143', '$1.92'],
        ['request/144', '$0.31'],
      ].map(([name, cost]) => (
        <li className="flex items-center justify-between gap-3" key={name}>
          <span>{name}</span>
          <span className="h-px flex-1 bg-gray-new-20" />
          <span className="text-white">{cost}</span>
        </li>
      ))}
    </ul>
  </div>
);

const ReadOnlyAccess = () => (
  <ul className="flex w-full flex-col gap-2.5">
    {[
      ['SELECT * FROM orders', 'Allowed', true],
      ['UPDATE orders SET …', 'Blocked', false],
      ['DROP TABLE orders', 'Blocked', false],
    ].map(([query, status, isAllowed]) => (
      <li
        className={cn(
          mono,
          'flex items-center justify-between gap-3 border border-gray-new-20 bg-black-pure px-3 py-3'
        )}
        key={query}
      >
        <span className={cn('truncate', isAllowed ? 'text-gray-new-80' : 'text-gray-new-50')}>
          {query}
        </span>
        <span
          className={cn('shrink-0 uppercase', isAllowed ? 'text-green-52' : 'text-gray-new-50')}
        >
          {status}
        </span>
      </li>
    ))}
  </ul>
);

const ILLUSTRATIONS = [StateTable, CronTick, GatewayCost, ReadOnlyAccess];

export default ILLUSTRATIONS;
