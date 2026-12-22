/* eslint-disable @next/next/no-img-element */
import PropTypes from 'prop-types';

import LangChainIcon from 'components/pages/doc/detail-icon-cards/images/langchain.inline.svg';
import Container from 'components/shared/container';
import Link from 'components/shared/link';
import SectionLabel from 'components/shared/section-label';
import ICONS_CONFIG from 'config/docs-icons-config';
import { aiGatewayPageContent } from 'constants/backend-platform-page-content';
import { cn } from 'utils/cn';

const { codingAgents } = aiGatewayPageContent;

// Hub cards whose icon isn't in the technology logos.
const MONOCHROME_ICONS = {
  langchain: LangChainIcon,
};

const AgentLogo = ({ icon, title }) => {
  const MonochromeIcon = MONOCHROME_ICONS[icon];
  if (MonochromeIcon) {
    return <MonochromeIcon className="h-auto w-6 shrink-0 [&_path]:fill-white" aria-hidden />;
  }

  const logo = ICONS_CONFIG[icon];
  const src = logo?.darkIconPath || logo?.lightIconPath;
  if (!src) return <span className="size-6 shrink-0" aria-hidden />;

  return (
    <img
      className="size-6 shrink-0 object-contain"
      src={src}
      width={24}
      height={24}
      alt={`${title} logo`}
      loading="lazy"
    />
  );
};

AgentLogo.propTypes = {
  icon: PropTypes.string,
  title: PropTypes.string.isRequired,
};

const guidePropType = PropTypes.shape({
  title: PropTypes.string.isRequired,
  href: PropTypes.string.isRequired,
  description: PropTypes.string,
  icon: PropTypes.string,
});

const ListTitle = ({ children, id }) => (
  <h3
    className="mb-5 font-mono text-sm leading-none font-medium tracking-normal text-gray-new-60 uppercase"
    id={id}
  >
    {children}
  </h3>
);

ListTitle.propTypes = {
  children: PropTypes.node.isRequired,
  id: PropTypes.string.isRequired,
};

const CodingAgents = ({ agents, platforms }) => (
  <section
    className="coding-agents bg-black-pure pt-40 safe-paddings xl:pt-32 lg:pt-24 md:pt-20"
    aria-labelledby="ai-gateway-coding-agents-heading"
  >
    <Container
      className="grid grid-cols-2 gap-x-32 xl:gap-x-16 lg:grid-cols-1 lg:gap-y-12"
      size="1344"
    >
      <div className="flex flex-col">
        <SectionLabel className="mb-5" theme="white">
          {codingAgents.label}
        </SectionLabel>
        <h2
          className="max-w-162.5 text-[3rem] leading-dense tracking-tighter text-pretty xl:text-[2.5rem] lg:text-[2rem]"
          id="ai-gateway-coding-agents-heading"
        >
          {codingAgents.title}
        </h2>
        <p className="mt-8 max-w-165 text-[1.25rem] leading-normal tracking-extra-tight text-pretty text-gray-new-60 lg:mt-6 lg:text-[1.125rem] md:mt-5">
          {codingAgents.description}{' '}
          <Link className="text-white underline underline-offset-4" to={codingAgents.link.href}>
            {codingAgents.link.label}
          </Link>
          .
        </p>
      </div>

      <div className="pt-8.5 xl:pt-6.5 lg:pt-0">
        <ListTitle id="ai-gateway-agent-guides">{codingAgents.agentsTitle}</ListTitle>
        <ul
          className="grid grid-cols-3 gap-px border border-gray-new-20 bg-gray-new-20 sm:grid-cols-2"
          aria-labelledby="ai-gateway-agent-guides"
        >
          {agents.map(({ title, href, icon }) => (
            <li className="bg-black-pure" key={href}>
              <Link
                className="flex h-full items-center gap-3 p-4 text-base leading-snug tracking-extra-tight text-white transition-colors duration-200 hover:bg-gray-new-8 md:gap-2.5 md:p-3.5"
                to={href}
              >
                <AgentLogo icon={icon} title={title} />
                {title}
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-12 lg:mt-10">
          <ListTitle id="ai-gateway-agent-platforms">{codingAgents.platformsTitle}</ListTitle>
          <ul aria-labelledby="ai-gateway-agent-platforms">
            {platforms.map(({ title, href, description }, index) => (
              <li
                className={cn(
                  'py-4',
                  index === 0 && 'pt-0',
                  index < platforms.length - 1 && 'border-b border-gray-new-20'
                )}
                key={href}
              >
                <p className="text-[1.125rem] leading-snug tracking-extra-tight text-pretty text-gray-new-60 md:text-base">
                  <Link
                    className="text-white underline-offset-4 transition-colors duration-200 hover:underline"
                    to={href}
                  >
                    {title}
                  </Link>
                  . {description}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Container>
  </section>
);

CodingAgents.propTypes = {
  agents: PropTypes.arrayOf(guidePropType).isRequired,
  platforms: PropTypes.arrayOf(guidePropType).isRequired,
};

export default CodingAgents;
