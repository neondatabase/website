export const EVENT_NAME = 'Migration Assistance Form Submitted';

// Contact Sales routing only accepts its own event name and reason values
export const SALES_EVENT_NAME = 'Contact Sales Form Submitted';
export const SALES_REASON = 'Demo/POC';

export const DATABASE_SIZES = [
  { value: 'under_100gb', label: 'Under 100 GB' },
  { value: '100gb_500gb', label: '100 to 500 GB' },
  { value: '500gb_2tb', label: '500 GB to 2 TB' },
  { value: '2tb_8tb', label: '2 to 8 TB' },
  { value: 'over_8tb', label: 'Over 8 TB' },
];

export const SOURCE_DATABASES = [
  { value: 'amazon_rds', label: 'Amazon RDS for PostgreSQL' },
  { value: 'amazon_aurora', label: 'Amazon Aurora PostgreSQL' },
  { value: 'supabase', label: 'Supabase' },
  { value: 'heroku', label: 'Heroku Postgres' },
  { value: 'google_cloud_sql', label: 'Google Cloud SQL' },
  { value: 'alloydb', label: 'AlloyDB' },
  { value: 'azure', label: 'Azure Database for PostgreSQL' },
  { value: 'self_hosted', label: 'Self-hosted Postgres' },
  { value: 'render', label: 'Render' },
  { value: 'railway', label: 'Railway' },
  { value: 'digital_ocean', label: 'DigitalOcean' },
  { value: 'planetscale', label: 'PlanetScale' },
  { value: 'mysql', label: 'MySQL' },
  { value: 'mssql', label: 'Microsoft SQL Server' },
  { value: 'sqlite_turso', label: 'SQLite or Turso' },
  { value: 'firebase', label: 'Firebase' },
  { value: 'other', label: 'Other (tell us below)' },
];
