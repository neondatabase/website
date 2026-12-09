import BackendServices from './services';

const SERVICE_ITEMS = [
  {
    title: 'Lakebase Postgres',
    description: 'Serverless postgres database that scales and branches with your app.',
    videoBase: 'postgres-database',
    version: '20260813-3',
    aspectRatio: 'aspect-588/580',
    width: 588,
    height: 580,
  },
  {
    title: 'Authentication',
    description: 'Fully-managed user auth in every database for free, built on Better Auth.',
    videoBase: 'authentication',
    version: '20260821',
    aspectRatio: 'aspect-590/440',
    width: 590,
    height: 440,
  },
  {
    title: 'Compute',
    description: 'Functions without timeouts running close to your database.',
    videoBase: 'compute',
    version: '20260821',
    aspectRatio: 'aspect-590/300',
    width: 590,
    height: 300,
  },
  {
    title: 'Storage',
    description: 'S3-compatible object storage that branches with your projects.',
    videoBase: 'storage',
    version: '20260827',
    aspectRatio: 'aspect-590/680',
    width: 590,
    height: 680,
  },
  {
    title: 'AI Gateway',
    description: 'One API for all frontier & open-source models, powered by Databricks.',
    videoBase: 'ai-gateway',
    version: '20260814',
    aspectRatio: 'aspect-592/220',
    width: 592,
    height: 220,
  },
];

const BuildYourBackend = () => <BackendServices items={SERVICE_ITEMS} />;

export default BuildYourBackend;
