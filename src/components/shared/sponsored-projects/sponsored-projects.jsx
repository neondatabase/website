import PropTypes from 'prop-types';

import { SPONSORED_PROJECTS } from 'constants/sponsored-projects';

import AlchemyLogo from './images/alchemy.inline.svg';
import BetterTStackLogo from './images/better-t-stack.inline.svg';
import ElysiaLogo from './images/elysia.inline.svg';
import FallowLogo from './images/fallow.inline.svg';
import FumadocsLogo from './images/fumadocs.inline.svg';
import HeyApiLogo from './images/hey-api.inline.svg';
import HonoLogo from './images/hono.inline.svg';
import MswLogo from './images/msw.inline.svg';
import NodePostgresLogo from './images/node-postgres.inline.svg';
import NodemailerLogo from './images/nodemailer.inline.svg';
import PsycopgLogo from './images/psycopg.inline.svg';
import RustLogo from './images/rust.inline.svg';
import TanStackLogo from './images/tanstack.inline.svg';
import TokioLogo from './images/tokio.inline.svg';
import ValibotLogo from './images/valibot.inline.svg';
import ZustandLogo from './images/zustand.inline.svg';

// A wordmark already spells the name. Other logos are icons, so the name sits next to them, the way
// the projects show it on their own sites. Projects without a logo show the name alone.
const logos = {
  alchemy: { Logo: AlchemyLogo },
  'better-t-stack': { Logo: BetterTStackLogo },
  elysia: { Logo: ElysiaLogo },
  fallow: { Logo: FallowLogo },
  fumadocs: { Logo: FumadocsLogo },
  'hey-api': { Logo: HeyApiLogo },
  hono: { Logo: HonoLogo },
  msw: { Logo: MswLogo },
  'node-postgres': { Logo: NodePostgresLogo },
  nodemailer: { Logo: NodemailerLogo },
  psycopg: { Logo: PsycopgLogo },
  rust: { Logo: RustLogo },
  tanstack: { Logo: TanStackLogo, wordmarkClassName: 'h-5 w-auto' },
  tokio: { Logo: TokioLogo },
  valibot: { Logo: ValibotLogo },
  zustand: { Logo: ZustandLogo },
};

const ProjectLogo = ({ id, name }) => {
  const { Logo, wordmarkClassName } = logos[id] ?? {};

  if (wordmarkClassName) {
    return <Logo className={wordmarkClassName} aria-hidden />;
  }

  return (
    <span className="flex items-center gap-1.5">
      {Logo && <Logo className="h-5 w-auto shrink-0" aria-hidden />}
      <span className="text-base leading-none font-extrabold tracking-tight whitespace-nowrap">
        {name}
      </span>
    </span>
  );
};

ProjectLogo.propTypes = {
  id: PropTypes.string.isRequired,
  name: PropTypes.string.isRequired,
};

const SponsoredProjects = () => (
  <div className="sponsored-projects not-prose my-8 max-w-3xl">
    <p className="m-0 text-base leading-snug tracking-tight text-black-new dark:text-[#C9CBCF]">
      Proudly sponsoring
    </p>
    <ul className="m-0! mt-5! flex flex-wrap items-center gap-x-8 gap-y-4 p-0!">
      {SPONSORED_PROJECTS.map(({ id, name, url }) => (
        <li key={id} className="m-0! before:content-none!">
          <a
            className="flex min-h-8 items-center text-gray-new-50 transition-colors duration-200 hover:text-black-pure dark:text-gray-new-60 dark:hover:text-white"
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={name}
          >
            <ProjectLogo id={id} name={name} />
          </a>
        </li>
      ))}
    </ul>
  </div>
);

export default SponsoredProjects;
