import PropTypes from 'prop-types';

import Container from 'components/shared/container';
import Link from 'components/shared/link';
import SectionLabel from 'components/shared/section-label';
import { cn } from 'utils/cn';

const POSTGRES_CONTRIBUTORS_URL = 'https://www.postgresql.org/community/contributors/';
const POSTGRES_19_URL = 'https://www.databricks.com/blog/postgresql-19-available-lakebase';
const LAKEBASE_PAPER_URL = 'https://www.vldb.org/pvldb/vol19/p4385-pandis.pdf';

const COMMITTERS = [
  {
    name: 'Heikki Linnakangas',
    role: 'Postgres committer, Neon co-founder',
    description:
      'About two decades on Postgres internals, including replication and recovery. For Postgres 19, reworked how subsystems allocate shared memory.',
  },
  {
    name: 'Robert Haas',
    role: 'Postgres committer',
    description:
      'Parallel query, incremental backup, and fast-path locking. Author of the pg_plan_advice extension that shipped with Postgres 19.',
  },
  {
    name: 'Jeff Davis',
    role: 'Postgres committer',
    description:
      'Range types, exclusion constraints, and hash aggregation that spills to disk. Locale and collation work in Postgres 19.',
  },
  {
    name: 'Jonathan Katz',
    role: 'Postgres Core Team since 2020',
    description:
      'Release coordination and project governance for Postgres, including the Postgres 19 release. Also contributes to pgvector.',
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
    title: 'Aurora PostgreSQL Limitless Database: Building a Highly Scalable OLTP Database',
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
    role: 'Principal Engineer',
    description:
      'Led Dremel at Google, the system behind BigQuery, then worked on Spanner. Worked on Aurora at AWS before Databricks.',
  },
  {
    name: 'David Wein',
    role: 'Principal Engineer',
    description:
      'Helped launch Aurora PostgreSQL and led Aurora Limitless Database at AWS. Thirty years in OLTP engines, starting at Sybase and SAP.',
  },
  {
    name: 'Ippokratis Pandis',
    role: 'Distinguished Engineer',
    description:
      'A decade at AWS as VP and Distinguished Engineer on Amazon Redshift. General Chair of SIGMOD 2023 and President of HPTS.',
  },
  {
    name: 'Hans Norheim',
    role: 'Lakebase tech lead',
    description:
      'Years inside the SQL Server engine and Azure SQL Database at Microsoft, including hot patching it in production.',
  },
  {
    name: 'John Spray',
    role: 'Lakebase storage lead',
    description: "Led Neon's storage team. Before that, Redpanda, and Ceph at Red Hat and Inktank.",
  },
  {
    name: 'Nikita Shamgunov',
    role: 'VP of Engineering, Neon co-founder',
    description:
      'Co-founded SingleStore. Earlier, SQL Server at Microsoft and core infrastructure at Facebook.',
  },
  {
    name: 'Stas Kelvich',
    role: 'Neon co-founder',
    description:
      "Postgres internals at Postgres Professional, then designed Neon's split between storage and compute.",
  },
  {
    name: 'Andrei Dragus',
    role: 'Principal Engineer',
    description:
      "One of the first engineers on Databricks' own transactional database, before Neon joined. Previously at Google.",
  },
  {
    name: 'Haoyu Huang',
    role: 'Staff Engineer',
    description:
      'Query processing on AlloyDB at Google. Works on the Lakebase Postgres compute cache.',
  },
];

const PersonCard = ({ name, role, description }) => (
  <li className="flex flex-col gap-2.5 border-t border-gray-new-20 pt-5 md:gap-2 md:pt-4">
    <h4 className="text-xl leading-snug font-medium tracking-extra-tight text-white xl:text-lg md:text-base">
      {name}
    </h4>
    <p className="font-mono text-xs leading-none font-normal tracking-extra-tight text-gray-new-50 uppercase md:text-[10px]">
      {role}
    </p>
    <p className="mt-1 text-base leading-normal font-normal tracking-extra-tight text-gray-new-60 xl:text-[15px] md:text-sm">
      {description}
    </p>
  </li>
);

PersonCard.propTypes = {
  name: PropTypes.string.isRequired,
  role: PropTypes.string.isRequired,
  description: PropTypes.string.isRequired,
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
        <SectionLabel theme="white" icon="arrow">
          The team
        </SectionLabel>
        <h2 className="mt-6 text-[56px] leading-none font-normal tracking-[-0.05em] text-white xl:text-[48px] lg:text-[40px] md:mt-4 md:text-[32px]">
          Built by people who have done this before.
        </h2>
        <p className="mt-8 text-xl leading-normal font-normal tracking-extra-tight text-gray-new-60 xl:mt-7 xl:text-lg lg:mt-6 md:mt-5 md:text-base">
          Lakebase Postgres keeps the Postgres engine and replaces the storage underneath it with a
          layer that lives in cloud object stores. Changing that part of a thirty-year-old database
          takes people who know the engine from the inside. The team includes Postgres committers,
          the founders of Neon, and engineers who built Aurora, Dremel, Spanner, Redshift, and SQL
          Server. Their records are public, so you can check them.
        </p>
      </header>

      <div className="mt-28 flex flex-col gap-y-28 xl:mt-24 xl:gap-y-24 lg:mt-20 lg:gap-y-20 md:mt-14 md:gap-y-14">
        <Block
          label="Upstream Postgres"
          title="Three Postgres committers and a Postgres Core Team member work on Lakebase Postgres. Their fixes land in Postgres itself first, where every Postgres user gets them."
        >
          <ul className="grid grid-cols-2 gap-x-12 gap-y-10 xl:gap-x-10 xl:gap-y-9 lg:gap-y-8 md:grid-cols-1 md:gap-y-6">
            {COMMITTERS.map((person) => (
              <PersonCard key={person.name} {...person} />
            ))}
          </ul>
          <p className="mt-10 max-w-[640px] text-base leading-normal font-normal tracking-extra-tight text-gray-new-60 xl:text-[15px] md:mt-8 md:text-sm">
            Matthias van de Meent, Konstantin Knizhnik, and Alexander Lakhin are also credited in
            recent Postgres releases, for index access methods, long-running patch work, and the
            bugs they found and reported.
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
          title="The architecture is written up and peer reviewed. The VLDB 2026 paper covers the storage layer, branching, scale to zero, and what production telemetry shows about how agents use databases."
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
          label="Where they built before"
          title="Most of the senior engineers spent years inside another database engine before this one. The lakebase architecture draws on what worked, and what did not, in each of them."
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
