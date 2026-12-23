import PropTypes from 'prop-types';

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
import TanStackMark from './images/tanstack-mark.inline.svg';
import TanStackLogo from './images/tanstack.inline.svg';
import TokioLogo from './images/tokio.inline.svg';
import ValibotLogo from './images/valibot.inline.svg';
import ZustandLogo from './images/zustand.inline.svg';

export const marks = {
  alchemy: AlchemyLogo,
  'better-t-stack': BetterTStackLogo,
  elysia: ElysiaLogo,
  fallow: FallowLogo,
  fumadocs: FumadocsLogo,
  'hey-api': HeyApiLogo,
  hono: HonoLogo,
  msw: MswLogo,
  'node-postgres': NodePostgresLogo,
  nodemailer: NodemailerLogo,
  psycopg: PsycopgLogo,
  rust: RustLogo,
  tanstack: TanStackMark,
  tokio: TokioLogo,
  valibot: ValibotLogo,
  zustand: ZustandLogo,
};

// Projects whose logo is a wordmark show it in place of the icon and the name.
const wordmarks = {
  tanstack: TanStackLogo,
};

// Sized in em, so the logo follows the font size of wherever it sits.
const ProjectLogo = ({ id, name }) => {
  const Wordmark = wordmarks[id];
  if (Wordmark) return <Wordmark className="h-[1.2em] w-auto" aria-hidden />;

  const Mark = marks[id];
  return (
    <span className="flex items-center gap-1.5">
      {Mark && <Mark className="size-[1.2em] shrink-0" aria-hidden />}
      <span className="leading-none font-extrabold tracking-tight whitespace-nowrap">{name}</span>
    </span>
  );
};

ProjectLogo.propTypes = {
  id: PropTypes.string.isRequired,
  name: PropTypes.string.isRequired,
};

export default ProjectLogo;
