import Image from 'next/image';
import PropTypes from 'prop-types';

import Container from 'components/shared/container';
import Link from 'components/shared/link';
import SectionLabel from 'components/shared/section-label';
import andreiDragus from 'images/pages/about/team/andrei-dragus.jpg';
import davidWein from 'images/pages/about/team/david-wein.jpg';
import hansNorheim from 'images/pages/about/team/hans-norheim.jpg';
import haoyuHuang from 'images/pages/about/team/haoyu-huang.jpg';
import heikkiLinnakangas from 'images/pages/about/team/heikki-linnakangas.jpg';
import ippokratisPandis from 'images/pages/about/team/ippokratis-pandis.jpg';
import jeffDavis from 'images/pages/about/team/jeff-davis.jpg';
import johnSpray from 'images/pages/about/team/john-spray.jpg';
import jonathanKatz from 'images/pages/about/team/jonathan-katz.jpg';
import nikitaShamgunov from 'images/pages/about/team/nikita-shamgunov.jpg';
import robertHaas from 'images/pages/about/team/robert-haas.jpg';
import sergeyMelnik from 'images/pages/about/team/sergey-melnik.jpg';
import stasKelvich from 'images/pages/about/team/stas-kelvich.jpg';
import { cn } from 'utils/cn';

const POSTGRES_CONTRIBUTORS_URL = 'https://www.postgresql.org/community/contributors/';
const POSTGRES_19_URL = 'https://www.databricks.com/blog/postgresql-19-available-lakebase';
const LAKEBASE_PAPER_URL = 'https://www.vldb.org/pvldb/vol19/p4385-pandis.pdf';

const COMMITTERS = [
  {
    name: 'Heikki Linnakangas',
    photo: heikkiLinnakangas,
    role: 'Postgres committer, Neon co-founder',
    description:
      'Two decades on Postgres internals, including replication and recovery. Reworked shared memory allocation for Postgres 19.',
  },
  {
    name: 'Robert Haas',
    photo: robertHaas,
    role: 'Postgres committer',
    description:
      'Parallel query, incremental backup, and fast-path locking. Author of pg_plan_advice in Postgres 19.',
  },
  {
    name: 'Jeff Davis',
    photo: jeffDavis,
    role: 'Postgres committer',
    description:
      'Range types, exclusion constraints, and hash aggregation that spills to disk. Collation work in Postgres 19.',
  },
  {
    name: 'Jonathan Katz',
    photo: jonathanKatz,
    role: 'Postgres Core Team since 2020',
    description:
      'Release coordination and project governance, including the Postgres 19 release. Contributes to pgvector.',
  },
];

const LAKEBASE_PAPER = {
  title: 'Lakebase: Serverless Postgres over Open Lake Storage',
  venue: 'Proceedings of the VLDB Endowment, vol. 19, no. 12, 2026',
  authors:
    'Jasraj Dange, Andrei Dragus, Ali Ghodsi, Haoyu Huang, Yihe Huang, Stas Kelvich, Heikki Linnakangas, Hans Norheim, Ippokratis Pandis, Nikita Shamgunov, Em Sharnoff, John Spray, Zhou Sun, Reynold Xin, and Matei Zaharia',
  url: LAKEBASE_PAPER_URL,
};

const EARLIER_PAPERS = [
  {
    title: 'Dremel: Interactive Analysis of Web-Scale Datasets',
    venue: 'VLDB 2010, VLDB Test of Time Award',
    author: 'Sergey Melnik',
  },
  {
    title: "Spanner: Google's Globally-Distributed Database",
    venue: 'OSDI 2012, Best Paper',
    author: 'Sergey Melnik',
  },
  {
    title: 'Aurora PostgreSQL Limitless Database',
    venue: 'SIGMOD 2026',
    author: 'David Wein, Sergey Melnik',
  },
  {
    title: 'Opportunities for Optimism in Contended Main-Memory Multicore Transactions',
    venue: 'VLDB 2020',
    author: 'Yihe Huang',
  },
  {
    title: 'Nova-LSM: A Distributed, Component-based LSM-tree Key-value Store',
    venue: 'SIGMOD 2021',
    author: 'Haoyu Huang',
  },
  {
    title: 'SunStorm: Geographically Distributed Transactions over Aurora-style Systems',
    venue: 'VLDB 2025',
    author: 'Heikki Linnakangas',
  },
];

const VETERANS = [
  {
    name: 'Sergey Melnik',
    photo: sergeyMelnik,
    role: 'Principal Engineer',
    description:
      'Led Dremel at Google, the system behind BigQuery, then worked on Spanner and on Aurora at AWS.',
  },
  {
    name: 'David Wein',
    photo: davidWein,
    role: 'Principal Engineer',
    description:
      'Helped launch Aurora PostgreSQL and led Aurora Limitless Database at AWS. Thirty years in OLTP engines.',
  },
  {
    name: 'Ippokratis Pandis',
    photo: ippokratisPandis,
    role: 'Distinguished Engineer',
    description:
      'A decade at AWS as VP and Distinguished Engineer on Amazon Redshift. General Chair of SIGMOD 2023.',
  },
  {
    name: 'Hans Norheim',
    photo: hansNorheim,
    role: 'Lakebase tech lead',
    description:
      'Years inside the SQL Server engine and Azure SQL Database at Microsoft, including hot patching in production.',
  },
  {
    name: 'John Spray',
    photo: johnSpray,
    role: 'Lakebase storage lead',
    description: "Led Neon's storage team. Before that, Redpanda, and Ceph at Red Hat and Inktank.",
  },
  {
    name: 'Nikita Shamgunov',
    photo: nikitaShamgunov,
    role: 'VP of Engineering, Neon co-founder',
    description:
      'Co-founded SingleStore. Earlier, SQL Server at Microsoft and core infrastructure at Facebook.',
  },
  {
    name: 'Stas Kelvich',
    photo: stasKelvich,
    role: 'Neon co-founder',
    description:
      "Postgres internals at Postgres Professional, then designed Neon's split between storage and compute.",
  },
  {
    name: 'Andrei Dragus',
    photo: andreiDragus,
    role: 'Principal Engineer',
    description:
      "One of the first engineers on Databricks' transactional database, before Neon joined. Previously at Google.",
  },
  {
    name: 'Haoyu Huang',
    photo: haoyuHuang,
    role: 'Staff Engineer',
    description:
      'Query processing on AlloyDB at Google. Works on the Lakebase Postgres compute cache.',
  },
];

const PersonCard = ({ name, role, description, photo }) => (
  <li className="flex flex-col border-t border-gray-new-20 pt-5 md:pt-4">
    <Image
      className="size-16 rounded-sm object-cover brightness-[0.92] contrast-[1.08] grayscale xl:size-14 md:size-12"
      src={photo}
      alt={name}
      width={64}
      height={64}
      quality={90}
    />
    <h4 className="mt-5 text-xl leading-snug font-medium tracking-extra-tight text-white xl:text-lg md:mt-4 md:text-base">
      {name}
    </h4>
    <p className="mt-2.5 font-mono text-xs leading-none font-normal tracking-extra-tight text-gray-new-50 uppercase md:mt-2 md:text-[10px]">
      {role}
    </p>
    <p className="mt-3.5 text-base leading-normal font-normal tracking-extra-tight text-gray-new-60 xl:text-[15px] md:mt-3 md:text-sm">
      {description}
    </p>
  </li>
);

PersonCard.propTypes = {
  name: PropTypes.string.isRequired,
  role: PropTypes.string.isRequired,
  description: PropTypes.string.isRequired,
  photo: PropTypes.oneOfType([PropTypes.string, PropTypes.object]).isRequired,
};

const Block = ({ label, title, children, className }) => (
  <div
    className={cn(
      'grid grid-cols-[304px_1fr] gap-x-16 xl:grid-cols-[256px_1fr] xl:gap-x-12 lg:grid-cols-1 lg:gap-y-7 md:gap-y-5',
      className
    )}
  >
    <div className="flex flex-col gap-5 lg:gap-3">
      <SectionLabel theme="white" icon="arrow">
        {label}
      </SectionLabel>
      <h3 className="text-xl leading-snug font-normal tracking-tighter text-gray-new-60 xl:text-lg lg:max-w-[640px] md:text-base">
        {title}
      </h3>
    </div>
    <div>{children}</div>
  </div>
);

Block.propTypes = {
  label: PropTypes.string.isRequired,
  title: PropTypes.node.isRequired,
  children: PropTypes.node.isRequired,
  className: PropTypes.string,
};

const externalLinkClassName =
  'text-base leading-none font-medium tracking-extra-tight text-white md:text-sm';

const Team = () => (
  <section className="team bg-black-pure safe-paddings">
    <Container
      size="small"
      className="border-t border-gray-new-20 pt-[153px] pb-[200px] xl:px-32 xl:pt-[136px] xl:pb-[184px] lg:pt-[108px] lg:pb-[136px] md:pt-[88px] md:pb-[104px]"
    >
      <header className="max-w-[800px] xl:max-w-[696px] lg:max-w-[600px]">
        <SectionLabel theme="white" icon="databricks">
          The Lakebase Postgres team at Databricks
        </SectionLabel>
        <h2 className="mt-6 text-[56px] leading-none font-normal tracking-[-0.05em] text-white xl:text-[48px] lg:text-[40px] md:mt-4 md:text-[32px]">
          Built at Databricks by engineers with deep database expertise.
        </h2>
        <p className="mt-8 text-xl leading-normal font-normal tracking-extra-tight text-gray-new-60 xl:mt-7 xl:text-lg lg:mt-6 md:mt-5 md:text-base">
          Lakebase Postgres is built by a team at Databricks that rebuilds the storage layer under
          Postgres. It includes Postgres committers, the founders of Neon, and engineers who built
          Aurora, Dremel, Spanner, Redshift, and SQL Server.
        </p>
      </header>

      <div className="mt-28 flex flex-col gap-y-28 xl:mt-24 xl:gap-y-24 lg:mt-20 lg:gap-y-20 md:mt-14 md:gap-y-14">
        <Block
          label="Upstream Postgres"
          title="The Postgres team at Databricks contributes directly to the PostgreSQL open-source project."
        >
          <ul className="grid grid-cols-2 gap-x-12 gap-y-10 xl:gap-x-10 xl:gap-y-9 lg:gap-y-8 md:grid-cols-1 md:gap-y-6">
            {COMMITTERS.map((person) => (
              <PersonCard key={person.name} {...person} />
            ))}
          </ul>
          <p className="mt-10 max-w-[640px] text-base leading-normal font-normal tracking-extra-tight text-gray-new-60 xl:text-[15px] md:mt-8 md:text-sm">
            Matthias van de Meent, Konstantin Knizhnik, and Alexander Lakhin are also credited in
            recent Postgres releases.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-8 gap-y-3 md:mt-6">
            <Link
              className={externalLinkClassName}
              to={POSTGRES_CONTRIBUTORS_URL}
              isExternal
              withArrow
            >
              Postgres contributors list
            </Link>
            <Link className={externalLinkClassName} to={POSTGRES_19_URL} isExternal withArrow>
              Postgres 19 work by the team
            </Link>
          </div>
        </Block>

        <Block
          label="Published research"
          title="Peer reviewed. The VLDB 2026 paper covers storage, branching, and scale to zero."
        >
          <article className="border-t border-gray-new-20 pt-5 md:pt-4">
            <h4 className="text-2xl leading-snug font-medium tracking-extra-tight text-white xl:text-xl md:text-lg">
              {LAKEBASE_PAPER.title}
            </h4>
            <p className="mt-2.5 font-mono text-xs leading-none font-normal tracking-extra-tight text-gray-new-50 uppercase md:text-[10px]">
              {LAKEBASE_PAPER.venue}
            </p>
            <p className="mt-4 text-base leading-normal font-normal tracking-extra-tight text-gray-new-60 xl:text-[15px] md:text-sm">
              {LAKEBASE_PAPER.authors}
            </p>
            <Link
              className={cn(externalLinkClassName, 'mt-6 md:mt-5')}
              to={LAKEBASE_PAPER.url}
              isExternal
              withArrow
            >
              Read the paper
            </Link>
          </article>
          <h4 className="mt-14 font-mono text-xs leading-none font-normal tracking-extra-tight text-gray-new-50 uppercase lg:mt-12 md:mt-10 md:text-[10px]">
            Earlier work by people on the team
          </h4>
          <ul className="mt-5 flex flex-col">
            {EARLIER_PAPERS.map((paper) => (
              <li
                key={paper.title}
                className="grid grid-cols-[1fr_200px] gap-x-8 border-t border-gray-new-20 py-4 xl:grid-cols-[1fr_180px] md:grid-cols-1 md:gap-y-1.5 md:py-3.5"
              >
                <p className="text-base leading-normal font-normal tracking-extra-tight text-white xl:text-[15px] md:text-sm">
                  {paper.title}
                  <span className="text-gray-new-50"> {paper.venue}</span>
                </p>
                <p className="text-right text-base leading-normal font-normal tracking-extra-tight text-gray-new-60 xl:text-[15px] md:text-left md:text-sm">
                  {paper.author}
                </p>
              </li>
            ))}
          </ul>
        </Block>

        <Block
          label="Deep database experience"
          title="Lakebase Postgres is built by a team of engineers with decades of experience building databases at scale."
        >
          <ul className="grid grid-cols-2 gap-x-12 gap-y-10 xl:gap-x-10 xl:gap-y-9 lg:gap-y-8 md:grid-cols-1 md:gap-y-6">
            {VETERANS.map((person) => (
              <PersonCard key={person.name} {...person} />
            ))}
          </ul>
        </Block>
      </div>
    </Container>
  </section>
);

export default Team;
