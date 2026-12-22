import Image from 'next/image';

import Container from 'components/shared/container';
import aiGatewayIcon from 'images/pages/open-source/benefits/ai-gateway.svg';
import creditsIcon from 'images/pages/open-source/benefits/credits.svg';
import discordIcon from 'images/pages/open-source/benefits/discord.svg';
import githubIcon from 'images/pages/open-source/benefits/github.svg';

import SectionHeading from '../section-heading';

const BENEFITS = [
  {
    icon: githubIcon,
    title: 'GitHub Sponsors payment',
    description: 'Get paid through GitHub Sponsors once or monthly over a six‑month term.',
  },
  {
    icon: creditsIcon,
    title: 'Neon credits',
    description:
      'Use credits and an extended Free plan for your project or anything else you build.',
  },
  {
    icon: aiGatewayIcon,
    title: 'AI Gateway credits',
    description: 'Use one API to run your agents on frontier and open models with Neon AI Gateway.',
  },
  {
    icon: discordIcon,
    title: 'Maintainer Discord',
    description:
      'Join a private channel with other maintainers and the Neon team, and get Neon merch.',
  },
];

const Benefits = () => (
  <section
    className="benefits mt-40 scroll-mt-20 safe-paddings xl:mt-32 lg:mt-24 lg:scroll-mt-5 md:mt-20"
    id="what-you-get"
  >
    <Container size="1344">
      <SectionHeading
        className="text-balance"
        title="What approved projects get."
        description="Funding, credits, and a community of maintainers."
      />
      <ul className="mt-14 grid grid-cols-4 gap-5 lg:mt-10 lg:grid-cols-2 md:mt-8 md:grid-cols-1">
        {BENEFITS.map(({ icon, title, description }) => (
          <li
            className="row-span-3 grid grid-rows-subgrid gap-y-0 border border-gray-new-20 p-6 xl:p-5"
            key={title}
          >
            <Image className="size-5" src={icon} width={20} height={20} alt="" />
            <h3 className="mt-16 self-end text-xl leading-tight tracking-extra-tight text-white xl:mt-12 md:mt-6">
              {title}
            </h3>
            <p className="mt-1.5 text-base leading-normal tracking-extra-tight text-balance text-gray-new-60">
              {description}
            </p>
          </li>
        ))}
      </ul>
    </Container>
  </section>
);

export default Benefits;
