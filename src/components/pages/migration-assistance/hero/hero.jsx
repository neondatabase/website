import Image from 'next/image';
import PropTypes from 'prop-types';

import Container from 'components/shared/container';
import Heading from 'components/shared/heading';
import Link from 'components/shared/link';
import MigrationForm from 'components/shared/migration-form';
import SectionLabel from 'components/shared/section-label';
import certGDPRIcon from 'images/pages/contact-sales/cert-gdpr.svg';
import certISOIcon from 'images/pages/contact-sales/cert-iso.svg';
import certSOC2Icon from 'images/pages/contact-sales/cert-soc2.svg';

import WalletIcon from './images/wallet.inline.svg';

const CERTIFICATES = [
  {
    title: 'SOC 2',
    description: 'Certified',
    icon: certSOC2Icon,
  },
  {
    title: 'GDPR',
    description: 'Compliant',
    icon: certGDPRIcon,
  },
  {
    title: 'ISO 27001',
    description: 'Compliant',
    icon: certISOIcon,
  },
];

const Hero = ({ title, subtitle }) => (
  <section className="hero relative z-10 grow overflow-hidden border-b border-gray-new-15 bg-black-pure py-16 xl:py-12 sm:py-10">
    <Container size="1280">
      <div className="flex items-start justify-between gap-16 xl:gap-10 lg:flex-col lg:gap-0">
        <div className="flex max-w-[544px] flex-1 flex-col lg:contents">
          <div>
            <SectionLabel className="mb-5 lg:mb-[18px] md:mb-4" theme="white">
              Migration assistance
            </SectionLabel>
            <Heading
              className="max-w-[544px] !text-[56px] !leading-[1.125] text-pretty lg:max-w-2xl md:!text-[36px] xs:!text-[32px]"
              tag="h1"
              size="md-new"
              theme="white"
            >
              {title}
            </Heading>
            <p className="mt-6 max-w-xl text-xl leading-normal tracking-tight text-pretty text-gray-new-90 xl:text-lg md:mt-4 md:text-base">
              {subtitle}
            </p>
          </div>
          <p className="mt-5 text-base leading-normal tracking-tight text-pretty text-gray-new-70 lg:order-last lg:mt-8">
            We&apos;ve helped hundreds of companies move to Neon and{' '}
            <Link to="/lakebase" theme="white-dashed" className="whitespace-nowrap">
              Lakebase Postgres
            </Link>{' '}
            on Databricks. Our team handles multi-terabyte migrations from Amazon RDS, Aurora,
            Supabase, Heroku, Google Cloud SQL, AlloyDB, Azure, and self-hosted Postgres.
          </p>
          <p className="mt-5 flex items-start gap-3 text-lg leading-normal font-medium tracking-extra-tight text-gray-new-90 xl:text-base md:mt-4">
            <WalletIcon className="mt-1 size-5 shrink-0 text-white xl:mt-0.5" />
            <span>
              Qualifying migrations can get credits to run both databases during the move.
            </span>
          </p>
          <ul className="mt-8 grid w-full grid-cols-3 gap-3 border-t border-gray-new-20 pt-6 lg:order-last md:mt-6 sm:gap-2">
            {CERTIFICATES.map(({ title, description, icon }) => (
              <li
                className="flex items-center gap-3 sm:flex-col sm:gap-2 sm:text-center"
                key={title}
              >
                <Image
                  className="size-9 shrink-0 sm:size-8"
                  src={icon}
                  alt=""
                  width={36}
                  height={36}
                  priority
                />
                <p className="text-base leading-snug tracking-tight text-gray-new-70 xl:text-sm">
                  <span className="block font-medium text-gray-new-90">{title}</span>
                  {description}
                </p>
              </li>
            ))}
          </ul>
        </div>
        <div className="relative max-w-xl min-w-0 flex-1 lg:mt-8 lg:w-full lg:max-w-full md:mt-6">
          <MigrationForm />
        </div>
      </div>
    </Container>
  </section>
);

Hero.propTypes = {
  title: PropTypes.string.isRequired,
  subtitle: PropTypes.string.isRequired,
};

export default Hero;
