---
title: Multitenancy with Neon
subtitle: How to configure Neon for multitenancy - plus a few design tips
summary: >-
  Neon's project-per-user model gives each tenant a dedicated Neon project with
  independent compute, per-customer point-in-time recovery, and near-instant
  provisioning through the Neon API. This provides instance-level isolation
  without the DevOps overhead of managing individual RDS instances. Choose this
  approach over shared-schema or schema-per-user designs when complete data
  isolation, regional compliance, or independent PITR per tenant is required.
  Also covers catalog database design, automated cross-project schema migrations
  with Drizzle ORM and GitHub Actions, and scheduled pg_dump backups to AWS S3.
enableTableOfContents: true
redirectFrom:
  - /docs/guides/database-per-user
updatedOn: '2026-12-29T11:26:29.276Z'
---

Neon's serverless, API-first design suits database-per-user applications, where each user or customer has their own Postgres database. Neon fits architectures that need strong database isolation, with the equivalent of instance-level isolation.

This guide will help you get started with implementing this architecture.

## Multitenant architectures in Postgres

In a multitenant architecture, a single system supports multiple users (tenants), each with access to manage their own data. In a database like Postgres, this setup requires careful structuring to keep each tenant's data private, secure, and isolated, all while remaining efficient to manage and scale.

Following these principles, there are three primary routes you could follow to implement multitenant architectures in Postgres:

- Creating one separate database per user (the focus of this guide);
- Creating one schema-per-user, within the same database;
- And keeping your tenants separate within a shared schema.

To better situate our use case, let's briefly outline the differences between these architectures:

### Database-per-user

![Database-per-user](https://cdn.neonapi.io/public/guides/multitenancy/database_per_user.png)

In a database-per-user design, each user's data is fully isolated in its own database, eliminating any risk of data overlap. This setup is straightforward to design and highly secure. However, implementing this in managed Postgres databases has traditionally been challenging. For users of AWS RDS or similar services, two primary options have existed for achieving a database-per-user design:

1. **Using one large instance to host multiple user databases.** This option can be tempting due to the reduced number of instances to manage and (probably) lower infrastructure costs. But the trade-off is a higher demand for DBA expertise; this is a design that requires careful planning, especially at scale. Hosting all users on shared resources can impact performance, particularly if users have varying workload patterns, and if the instance fails, all customers are affected. Migrations and upgrades also become complex.

2. **Handling multiple instances, each hosting a single production database.** In this scenario, each instance scales independently, preventing resource competition between users and minimizing the risk of widespread failures. This is a much simpler design from the perspective of the database layer, but managing hundreds of instances in AWS can get very costly and complex. As the number of instances grows into the thousands, management becomes nearly impossible.

As we'll see later throughout this guide, Neon offers a third alternative by providing a logical equivalent of the instance-per-customer model without the DevOps overhead of managing individual instances. This solution involves creating one Neon project per customer.

### Schema-per-user

![Schema-per-user](https://cdn.neonapi.io/public/guides/multitenancy/schema_per_user.png)

But before focusing on database-per-user, let's briefly cover another multitenancy approach in Postgres: the schema-per-user model. Instead of isolating data by database, this design places all users in a single database, with a unique schema for each.

In Neon, we generally don't recommend this approach for SaaS applications, unless this is a design you're already experienced with. This approach doesn't reduce operational complexity or costs if compared to the many-databases approach, but it does introduce additional risks; it also limits the potential of Neon features like instant Point-in-Time Recovery (PITR), which in a project-per-customer model allows you to restore customer databases independently without impacting the entire fleet's operations. More about this later.

### Shared schema

![Shared schema](https://cdn.neonapi.io/public/guides/multitenancy/shared_schema.png)

Lastly, Postgres can enforce tenant isolation within a shared schema. In this model, all users' data resides within the same tables, with isolation enforced through foreign keys and row-level security.

While this is a common choice (and can be a good starting point if you're just beginning to build your app), we still recommend the project-per-user route if possible. Over time, as your app scales, meeting requirements within a shared schema setup becomes increasingly challenging. Enforcing compliance and managing access restrictions at the schema level grows more complex as you add more users.

You'll also need to manage very large Postgres tables, as all customer data is stored in the same tables. As these tables grow, additional Postgres fine-tuning will be required to maintain performance.

## Setting up Neon for Database-per-user

Now that we've reviewed your options, let's focus on the design choice we recommend for multitenancy in Neon: creating isolated databases for each user, with each database hosted on its own project.

### Database-per-user = Project-per-user

![Project per user](https://cdn.neonapi.io/public/guides/multitenancy/project_per_user.png)

We recommend setting up one project per user, rather than, for example, using a branch per customer. A Neon [project](/docs/concepts/the-object-model) serves as the logical equivalent of an "instance" but without the management overhead. Here's why we suggest this design:

- **Straightforward scalability**  
  Instead of learning how to handle large Postgres databases, this model allows you to simply create a new project when a user joins, something that can be handled automatically via the Neon API. This approach keeps costs low. Databases remain small, keeping management at the database level simple.

- **Better performance with lower costs**  
  This design also uses compute efficiently. Each project has its own dedicated compute, which scales up and down independently per customer; a spike in usage for one tenant doesn't affect others, and inactive projects remain practically free.

- **Complete data isolation**  
  By creating a dedicated project for each customer, their data remains completely separate from others, ensuring the highest level of security and privacy.

- **Easier regional compliance**  
  Each Neon project can be deployed in a specific region, making it easy to host customer data closer to their location.

- **Per-customer PITR**  
  Setting up a project per customer allows you to run [PITR on individual customers](/docs/postgres/backup-restore/branch-restore) instantly, without risking disruption to your entire fleet.

## Managing many projects

As you scale, following a project-per-user design means eventually managing thousands of Neon projects. This might sound overwhelming, but it's much simpler in practice than it seems; some Neon users [manage hundreds of thousands of projects](/blog/how-retool-uses-retool-and-the-neon-api-to-manage-300k-postgres-databases) with just one engineer. Here's why that's possible:

- **You can manage everything with the Neon API**  
  The API allows you to automate every step of project management, including setting resource limits per customer and configuring resources.

- **No infrastructure provisioning**  
  New Neon projects are ready within a few seconds. You can set things up to create new projects instantly when new customers join, without the need to manually pre-provision instances.

- **You only pay for active projects**  
  Empty projects are virtually free thanks to Neon's [scale-to-zero](/docs/guides/scale-to-zero-guide) feature. If, on a given day, you have a few hundred projects that were only active for a few minutes, that's fine; your bill won't suffer.

- **Subscription plans**  
  The [Launch plan](/docs/introduction/plans) includes 100 projects, and the Scale plan includes 1,000.

### Dev/test environments

In Neon, [database branching](/docs/introduction/branching) lets you create fast, isolated copies of your data for development and testing. You can use child branches as ephemeral environments that mirror your main testing database but operate independently. Child branches share storage with their parent until data diverges, which keeps non-prod costs down. This reduces the work of managing multiple test databases.

To handle [dev/test](/use-cases/branching-workflows) in a project-per-user design, consider creating a dedicated Neon project as your non-prod environment. This Neon project can serve as a substitute for the numerous non-prod instances you might maintain in RDS.

The methodology:

- **Within the non-prod project, load your testing data into the production branch.** This production branch will serve as the primary source for all dev/test environments.
- **Create ephemeral environments via child branches.** For each ephemeral environment, create a child branch from the production branch. These branches are fully isolated in terms of resources and come with an up-to-date copy of your testing dataset.
- **Automate the process.** Use CI/CD and automations to streamline your workflow. You can reset child branches to their parent to keep them in sync with the production branch as needed, maintaining data consistency across your dev/test environments.

## Designing a control plane

Once you have everything set up, as your number of projects grows, you might want to create a control plane to stay on top of everything in a centralized manner.

### The catalog database

![catalog database](https://cdn.neonapi.io/public/guides/multitenancy/catalog_database.png)

The catalog database is a centralized repository that tracks and manages all Neon projects and databases. It holds records for every Neon project your system creates. You can also use it to keep track of tenant-specific configurations, such as database names, regions, schema versions, and so on.

You can set up your catalog database as a separate Neon project. When it's time to design its schema, consider these tips:

- Use foreign keys to link tables like `project` and `payment` to `customer`.
- Choose data types carefully: `citext` for case-insensitive text, `uuid` for unique identifiers to obscure sequence data, and `timestamptz` for tracking real-world time.
- Track key operational data, like `schema_version`, in the `project` table.
- Index carefully. While the catalog will likely remain smaller than user databases, it will grow, especially with recurring events like payments, so indexing is crucial for control plane performance at scale.
- Start with essential data fields and plan for future extensions as needs evolve.
- Standard Neon metadata (for example, compute size, branch info) is accessible via the console. Avoid duplicating it in the catalog database unless separate access adds significant complexity.

### Automations

To effectively scale a multitenant architecture, leveraging automation tools is essential. The Neon API will allow you to automate various tasks, such as creating and managing projects, setting usage limits, and configuring resources. Beyond the API, Neon offers several integrations to streamline your workflows:

- **GitHub Actions**  
  Neon's [GitHub integration](/docs/guides/neon-github-integration) allows you to automate database branching workflows directly from your repositories. By connecting a Neon project to a GitHub repository, you can set up actions that create or delete database branches in response to pull request events, facilitating isolated testing environments for each feature or bug fix.

- **Vercel Integration**  
  You can [connect your Vercel projects to Neon](/docs/guides/vercel-overview), creating database branches for each preview deployment.

- **CI/CD pipelines**  
  By combining Neon branching into your CI/CD, you can simplify your dev/test workflows by creating and deleting ephemeral environments automatically as child branches.

- **Automated backups to your own S3**  
  If you must keep your own data copy, you can [schedule regular backups](/docs/manage/backups-aws-s3-backup-part-2) using tools like `pg_dump` in conjunction with GitHub Actions.

## The application layer

Although the application layer isn't our main focus, a common question developers ask us when approaching a multitenant architecture is: _Do I deploy one application environment per database, or connect all databases to a single application environment?_

Both approaches are viable, each with its own pros and cons.

### Shared application environments

![shared application environments](https://cdn.neonapi.io/public/guides/multitenancy/shared_application_environments.png)

#### Pros of shared environments

- Managing a single application instance minimizes operational complexity.
- Updates and new features are easy to implement since changes apply universally.
- Operating one environment reduces infrastructure and maintenance costs.

#### Cons of shared environments

- A single application environment makes it difficult to offer tailored experiences for individual customers.
- Compliance becomes challenging when users' databases span multiple regions.
- Updates apply to all users simultaneously, which can be problematic for those needing specific software versions.
- A single environment heightens the risk of data breaches, as vulnerabilities can impact all users.

#### Advice

- **Implement authorization checks**  
  Ensure secure access as all users share the same application environment.

- **Define user authentication and data routing**
  - Users provide their organization details during login.
  - Users access the application via an organization-specific subdomain.
  - The system identifies the user's organization based on their credentials.

- **Monitor usage and performance**  
  Regularly track application usage to prevent performance bottlenecks.

- **Plan maintenance windows carefully**  
  Minimize disruptions for all users by scheduling maintenance during low-usage periods.

### Isolated application environments

![isolated application environments](https://cdn.neonapi.io/public/guides/multitenancy/isolated_application_environments.png)

In this architecture, each customer has instead a dedicated application environment alongside their own database. Similar to the shared environment option, this design has pros and cons:

#### Pros of isolated environments

- Since each customer can now have a unique application environment, it's easier to implement personalized features and configurations, to keep separate versions for particular customers, and so on.
- Compliance is also simpler if you're handling multiple regions. Deploying the application in multiple regions can also help with latency.
- This design also opens the door for customers to control their own upgrade schedules, for example, via defining their own maintenance windows.

#### Cons of isolated environments

- This design has an obvious tradeoff: it comes with higher complexity of deployment, monitoring, and maintenance.
- You'll need to think about how to route optimal resource use across multiple environments, and how to monitor issues across them.
- Operating separate environments for each customer might also lead to higher costs.

#### Advice (#advice-2)

If you decide to implement isolated environments, here's some advice to consider:

- Design your architecture to accommodate growth, even if your setup is small today.
- Similarly as you're doing with Neon projects, take advantage of automation tools to streamline the creation and management of your application environments.
- Set up proper monitoring to track key metrics across all environments.

## Migrating schemas

In a database-per-user design, it is common to have the same schema for all users/databases. Any changes to the user schema will most likely be rolled out to all individual databases simultaneously. In this section, we teach you how to use DrizzleORM, GitHub Actions, the Neon API, and a couple of custom template scripts to manage many databases using the same database schema.

### Example app

To walk you through it, we've created example code [in this repository](https://github.com/PaulieScanlon/neon-database-per-tenant-drizzle). The example includes 4 Neon databases, all deployed to AWS us-east-1. New projects in this guide use Postgres 18.

The schema consists of three tables, `users`, `projects` and `tasks`. You can see the schema here: [schema.ts](https://github.com/PaulieScanlon/neon-database-per-tenant-drizzle/blob/main/src/db/schema.ts), and for good measure, here's the raw SQL equivalent: [schema.sql](https://github.com/PaulieScanlon/neon-database-per-tenant-drizzle/blob/main/schema.sql). This default schema is referenced by each of the `drizzle.config.ts` files that have been created for each customer.

### Workflow using Drizzle ORM and GitHub Actions

#### Creating projects with a CLI script

Our example creates new Neon projects via the command line, using the following script:

```javascript
// src/scripts/create.js

import { Command } from 'commander';
import { createNeonClient } from '@neon/sdk';
import 'dotenv/config';

const program = new Command();
const neonApi = createNeonClient({
  apiKey: process.env.NEON_API_KEY,
  throwOnError: true,
});

program.option('-n, --name <name>', 'Name of the company').parse(process.argv);

const options = program.opts();

if (options.name) {
  console.log(`Company Name: ${options.name}`);

  (async () => {
    try {
      const project = await neonApi.projects.create({
        name: options.name,
        pg_version: 18,
        region_id: 'aws-us-east-1',
      });

      console.log(project);
    } catch (error) {
      console.error('Error creating project:', error);
    }
  })();
} else {
  console.log('No company name provided');
}
```

This script uses the `commander` library to create a simple command-line interface (CLI) and the `@neon/sdk` package's `neonApi.projects.create()` method to set up a new project. The script doesn't set an organization, so the project goes to the default organization for your API key. Pass `orgId` to `createNeonClient` to choose one. Ensure that your Neon API key is stored in an environment variable named `NEON_API_KEY`.

To execute the script and create a new Neon project named "ACME Corp" with Postgres version 18 in the aws-us-east-1 region, run:

```bash
npm run create -- --name="ACME Corp"
```

In this example, the same approach was used to create the following projects:

- ACME Corp
- Payroll Inc
- Finance Co
- Talent Biz

To interact with the Neon API, you'll need to generate an API key. For more information, refer to the Neon documentation on [creating an API key](/docs/reference/api/api-keys/create-api-key).

#### Generating a workflow to prepare for migrations

```javascript
// src/scripts/generate.js

import { existsSync, mkdirSync, writeFileSync } from 'fs';
import { execSync } from 'child_process';
import { createNeonClient } from '@neon/sdk';
import { Octokit } from 'octokit';
import 'dotenv/config';

import { encryptSecret } from '../utils/encrypt-secret.js';
import { drizzleConfig } from '../templates/drizzle-config.js';
import { githubWorkflow } from '../templates/github-workflow.js';

const octokit = new Octokit({ auth: process.env.PERSONAL_ACCESS_TOKEN });
const neonApi = createNeonClient({
  apiKey: process.env.NEON_API_KEY,
  throwOnError: true,
});

const repoOwner = 'neondatabase';
const repoName = 'neon-database-per-tenant-drizzle';
let secrets = [];

(async () => {
  // Ensure configs directory exists
  if (!existsSync('./configs')) {
    mkdirSync('./configs');
  }

  // Ensure .github/workflows directory exists
  if (!existsSync('./.github/workflows')) {
    mkdirSync('./.github/workflows', { recursive: true });
  }

  try {
    // Get all projects
    const projects = await neonApi.projects.list().all();

    // Loop through each project
    for (const project of projects) {
      // Get connection details for the project
      const connectionString = await neonApi.postgres.connectionString({
        projectId: project.id,
        branchId: project.default_branch_id,
        databaseName: 'neondb',
        roleName: 'neondb_owner',
      });

      // Create a drizzle config file for each project
      const configFileName = `${project.name.toLowerCase().replace(/\s+/g, '-')}.config.ts`;
      writeFileSync(`./configs/${configFileName}`, drizzleConfig(connectionString, project.name));

      // Create a GitHub workflow file for each project
      const workflowFileName = `${project.name.toLowerCase().replace(/\s+/g, '-')}.yml`;
      writeFileSync(
        `./.github/workflows/${workflowFileName}`,
        githubWorkflow(project.name, configFileName)
      );

      // Encrypt the connection string for GitHub Actions
      const publicKey = await octokit.request(
        'GET /repos/{owner}/{repo}/actions/secrets/public-key',
        {
          owner: repoOwner,
          repo: repoName,
        }
      );

      const secretName = `${project.name.toUpperCase().replace(/\s+/g, '_')}_CONNECTION_STRING`;
      const encryptedValue = await encryptSecret(connectionString, publicKey.data.key);

      secrets.push({
        secret_name: secretName,
        encrypted_value: encryptedValue,
        key_id: publicKey.data.key_id,
      });
    }

    // Output instructions for setting up GitHub secrets
    console.log('Generated config files and workflows for all projects.');
    console.log('\nTo set up GitHub secrets, run the following commands:');

    for (const secret of secrets) {
      console.log(`\ngh api --method PUT /repos/${repoOwner}/${repoName}/actions/secrets/${secret.secret_name} \\
  -f encrypted_value="${secret.encrypted_value}" \\
  -f key_id="${secret.key_id}"`);
    }
  } catch (error) {
    console.error('Error generating files:', error);
  }
})();
```

This script automates the setup process for managing multiple Neon databases. It:

1. Retrieves all Neon projects using the Neon API.
2. For each project, it generates a Drizzle configuration file with the appropriate connection string.
3. Creates a GitHub workflow file for each project to handle schema migrations.
4. Encrypts the connection strings for secure storage as GitHub secrets.
5. Outputs instructions for setting up the required GitHub secrets.

The script uses template files for the Drizzle configuration and GitHub workflow, which are defined in separate modules:

```javascript
// src/templates/drizzle-config.js

export const drizzleConfig = (connectionString, projectName) => {
  return `import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.${projectName.toUpperCase().replace(/\s+/g, '_')}_CONNECTION_STRING || '${connectionString}',
  },
  verbose: true,
  strict: true,
});
`;
};
```

```javascript
// src/templates/github-workflow.js

export const githubWorkflow = (projectName, configFileName) => {
  const secretName = projectName.toUpperCase().replace(/\s+/g, '_');
  const jobName = projectName.toLowerCase().replace(/\s+/g, '-');

  return `name: ${projectName} DB Migration

on:
  push:
    branches:
      - main
    paths:
      - 'src/db/schema.ts'
  workflow_dispatch:

jobs:
  migrate-${jobName}:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v7

      - name: Setup Node.js
        uses: actions/setup-node@v7
        with:
          node-version: '24'
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Run migration
        env:
          ${secretName}_CONNECTION_STRING: \${{ secrets.${secretName}_CONNECTION_STRING }}
        run: npx drizzle-kit push --force --config=./configs/${configFileName}
`;
};
```

GitHub requires secret values to be encrypted with libsodium. The encryption utility uses a sealed box from the `libsodium-wrappers` package, so install it first with `npm install libsodium-wrappers`:

```javascript
// src/utils/encrypt-secret.js

import sodium from 'libsodium-wrappers';

// GitHub requires secrets to be encrypted with a libsodium sealed box
// using the repository's public key.
export const encryptSecret = async (secret, publicKeyString) => {
  await sodium.ready;

  const publicKey = sodium.from_base64(publicKeyString, sodium.base64_variants.ORIGINAL);
  const encryptedBytes = sodium.crypto_box_seal(secret, publicKey);

  return sodium.to_base64(encryptedBytes, sodium.base64_variants.ORIGINAL);
};
```

To generate the configuration files and GitHub workflows for all your Neon projects, run:

```bash
npm run generate
```

This will create:

1. A Drizzle configuration file for each project in the `configs` directory.
2. A GitHub workflow file for each project in the `.github/workflows` directory.
3. Instructions for setting up the required GitHub secrets.

#### Running migrations

Once everything is set up, you can run migrations manually for a specific project using:

```bash
npx drizzle-kit push --config=./configs/acme-corp.config.ts
```

Or, if you've set up the GitHub workflows as described, migrations will automatically run whenever you push changes to the `src/db/schema.ts` file on the main branch.

The workflow runs `drizzle-kit push --force` because a CI runner can't answer the confirmation prompt that `drizzle-kit push` shows before it changes tables. The `--force` flag also approves statements that drop data, so review schema changes before you merge them to `main`.

### S3 backups

In addition to managing schemas, you might want to set up regular backups of your databases. This section explains how to configure AWS IAM roles and policies for GitHub Actions to securely access S3 for backing up your Neon databases.

#### AWS IAM configuration

First, GitHub must be added as an identity provider to allow the Action to use your AWS credentials. To create a new Identity Provider, navigate to IAM > Access Management > Identity Providers, and click Add provider.

![S3 backup IAM configuration](https://cdn.neonapi.io/public/guides/multitenancy/s3_backup_iam_config.png)

On the next screen select OpenID Connect and add the following to the Provider URL and Audience fields.

1. Provider URL: https://token.actions.githubusercontent.com
2. Audience: sts.amazonaws.com

Now, you must create a role, which is an identity that you can assume to obtain temporary security credentials for specific tasks or actions within AWS. Navigate to **IAM > Access Management > Roles**, and click **Create role**.

On the next screen you can create a Trusted Identity for the Role. Select **Trusted Identity**. On the next screen, select **Web Identity**, then select `token.actions.githubusercontent.com` from the **Identity Provider** dropdown menu.

![S3 backup select trusted entity](https://cdn.neonapi.io/public/guides/multitenancy/s3_select_trusted_entity.png)

Once you select the Identity Provider, you'll be shown a number of fields to fill out. Select `sts.amazonaws.com` from the **Audience** dropdown menu, then fill out the GitHub repository details as per your requirements. When you're ready, click **Next**. For reference, the options shown in the image below are for this repository.

![S3 backup web identity](https://cdn.neonapi.io/public/guides/multitenancy/s3_web_identity.png)

You can skip selecting anything from the Add Permissions screen and click **Next** to continue.

On this screen give the **Role** a name and description. You'll use the Role name in the code for the GitHub Action. When you're ready click **Create role**.

Now you need to create a policy for the role. Navigate to **IAM > Access Management > Policies**, and click **Create policy**.

On the next screen, select the **JSON** tab and paste the following policy. This policy allows the role to list, get, put, and delete objects in the specified S3 bucket. Replace `your-bucket-name` with the name of your S3 bucket.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:ListBucket"],
      "Resource": ["arn:aws:s3:::your-bucket-name"]
    },
    {
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
      "Resource": ["arn:aws:s3:::your-bucket-name/*"]
    }
  ]
}
```

Click **Next** and give the policy a name and description. When you're ready, click **Create policy**.

Now you need to attach the policy to the role. Navigate to **IAM > Access Management > Roles**, and click on the role you created earlier. Click **Add permissions**, then **Attach policies**. Search for the policy you just created, select it, and click **Add permissions**.

#### GitHub secrets

You'll need to add the following secrets to your GitHub repository:

- `AWS_ACCOUNT_ID`: Your AWS account ID
- `IAM_ROLE`: The name of the IAM role, for example `neon-multiple-db-s3-backups-github-action`

### Scheduled pg_dump GitHub Action

Before diving into the code, here's a look at this example in the Neon console dashboard. There are three databases set up for three fictional customers, all deployed to us-east-1. We will be backing up each database into its own folder within an S3 bucket, with different schedules and retention periods. All the code in this example lives [in this repository](https://github.com/neondatabase/neon-multiple-db-s3-backups).

![S3 backup three databases](https://cdn.neonapi.io/public/guides/multitenancy/s3_backup_three_databases.png)

Using the same naming conventions, there are three new files in the `.github/workflows` folder in the repository:

1. `paycorp-payments-prod.yml`
2. `acme-analytics-prod.yml`
3. `fincorp-billing-prod.yml`

All the Actions are technically the same, (besides the name of the file), but there are several areas where they differ.

These are:

1. The workflow name
2. The `DATABASE_URL`
3. The `RETENTION` period

For example, in the first `.yml` file, the workflow name is `acme-analytics-prod`, the `DATABASE_URL` points to `secrets.ACME_ANALYTICS_PROD`, and the `RETENTION` period is 7 days.

Here's the full Action, and below the code snippet, we'll explain how it all works.

```yaml filename=".github/workflows/acme-analytics-prod.yml"

name: acme-analytics-prod

on:
  schedule:
    - cron: '0 0 * * *' # Runs at midnight UTC
  workflow_dispatch:

jobs:
  db-backup:
    runs-on: ubuntu-latest

    permissions:
      id-token: write

    env:
      RETENTION: 7
      DATABASE_URL: ${{ secrets.ACME_ANALYTICS_PROD }}

      IAM_ROLE: ${{ secrets.IAM_ROLE }}
      AWS_ACCOUNT_ID: ${{ secrets.AWS_ACCOUNT_ID }}
      S3_BUCKET_NAME: ${{ secrets.S3_BUCKET_NAME }}
      AWS_REGION: 'us-east-1'
      PG_VERSION: '18'

    steps:
      - name: Install Postgres
        run: |
          sudo apt install -y postgresql-common
          yes '' | sudo /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh
          sudo apt install -y postgresql-${{ env.PG_VERSION }}

      - name: Configure AWS credentials
        uses: aws-actions/configure-aws-credentials@v6
        with:
          role-to-assume: arn:aws:iam::${{ env.AWS_ACCOUNT_ID }}:role/${{ env.IAM_ROLE }}
          aws-region: ${{ env.AWS_REGION }}

      - name: Set file, folder and path variables
        run: |
          GZIP_NAME="$(date +'%B-%d-%Y@%H:%M:%S').gz"
          FOLDER_NAME="${{ github.workflow }}"
          UPLOAD_PATH="s3://${{ env.S3_BUCKET_NAME }}/${FOLDER_NAME}/${GZIP_NAME}"

          echo "GZIP_NAME=${GZIP_NAME}" >> $GITHUB_ENV
          echo "FOLDER_NAME=${FOLDER_NAME}" >> $GITHUB_ENV
          echo "UPLOAD_PATH=${UPLOAD_PATH}" >> $GITHUB_ENV

      - name: Create folder if it doesn't exist
        run: |
          if ! aws s3api head-object --bucket ${{ env.S3_BUCKET_NAME }} --key "${{ env.FOLDER_NAME }}/" 2>/dev/null; then
            aws s3api put-object --bucket ${{ env.S3_BUCKET_NAME }} --key "${{ env.FOLDER_NAME }}/"
          fi

      - name: Run pg_dump
        run: |
          /usr/lib/postgresql/${{ env.PG_VERSION }}/bin/pg_dump "$DATABASE_URL" | gzip > "${{ env.GZIP_NAME }}"

      - name: Empty bucket of old files
        run: |
          THRESHOLD_DATE=$(date -d "-${{ env.RETENTION }} days" +%Y-%m-%dT%H:%M:%SZ)
          aws s3api list-objects --bucket ${{ env.S3_BUCKET_NAME }} --prefix "${{ env.FOLDER_NAME }}/" --query "Contents[?LastModified<'${THRESHOLD_DATE}'] | [?ends_with(Key, '.gz')].{Key: Key}" --output text | while read -r file; do
            aws s3 rm "s3://${{ env.S3_BUCKET_NAME }}/${file}"
          done

      - name: Upload to bucket
        run: |
          aws s3 cp "${{ env.GZIP_NAME }}" "${{ env.UPLOAD_PATH }}" --region ${{ env.AWS_REGION }}
```

Starting from the top, there are a few configuration options:

#### Action configuration

```yaml
name: acme-analytics-prod

on:
  schedule:
    - cron: '0 0 * * *' # Runs at midnight UTC
  workflow_dispatch:
```

- `name`: This is the workflow name and will also be used when creating the folder in the S3 bucket.
- `cron`: This determines how often the Action will run, take a look a the GitHub docs where the [POSIX cron syntax](https://docs.github.com/en/actions/writing-workflows/choosing-when-your-workflow-runs/events-that-trigger-workflows#schedule) is explained.

#### Environment variables

```yaml
env:
  RETENTION: 7
  DATABASE_URL: ${{ secrets.ACME_ANALYTICS_PROD }}

  IAM_ROLE: ${{ secrets.IAM_ROLE }}
  AWS_ACCOUNT_ID: ${{ secrets.AWS_ACCOUNT_ID }}
  S3_BUCKET_NAME: ${{ secrets.S3_BUCKET_NAME }}
  AWS_REGION: 'us-east-1'
  PG_VERSION: '18'
```

- `RETENTION`: This determines how long a backup file should remain in the S3 bucket before it's deleted.
- `DATABASE_URL`: The connection string for the database you're backing up.
- `IAM_ROLE`: This is the name of the AWS IAM Role.
- `AWS_ACCOUNT_ID`: This is your AWS Account ID.
- `S3_BUCKET_NAME`: This is the name of the S3 bucket where all backups are being stored.
- `AWS_REGION`: This is the region where the S3 bucket is deployed.
- `PG_VERSION`: The Postgres major version to install. Use your project's version or a newer one, because `pg_dump` refuses to dump a server that's newer than the client.

#### GitHub secrets (#github-secrets-2)

As we mentioned above, several of the above environment variables are defined using secrets. These variables can be added to **Settings > Secrets and variables > Actions**.

Here's a screenshot of the GitHub repository secrets including the connection string for the fictional ACME Analytics Prod database.

![S3 backup three databases](https://cdn.neonapi.io/public/guides/multitenancy/github_secrets.png)

#### Action steps

This step installs Postgres into the GitHub Action's virtual environment. The version to install is defined by the `PG_VERSION` environment variable.

**Install Postgres**

```yaml
- name: Install Postgres
  run: |
    sudo apt install -y postgresql-common
    yes '' | sudo /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh
    sudo apt install -y postgresql-${{ env.PG_VERSION }}
```

**Configure AWS credentials**

This step configures AWS credentials within the GitHub Action virtual environment, allowing the workflow to interact with AWS services securely.

```yaml
- name: Configure AWS credentials
  uses: aws-actions/configure-aws-credentials@v6
  with:
    role-to-assume: arn:aws:iam::${{ env.AWS_ACCOUNT_ID }}:role/${{ env.IAM_ROLE }}
    aws-region: ${{ env.AWS_REGION }}
```

**Set file, folder and path variables**

This step writes three variables to `GITHUB_ENV`, so later steps can read them.

```yaml
- name: Set file, folder and path variables
  run: |
          GZIP_NAME="$(date +'%B-%d-%Y@%H:%M:%S').gz"
          FOLDER_NAME="${{ github.workflow }}"
          UPLOAD_PATH="s3://${{ env.S3_BUCKET_NAME }}/${FOLDER_NAME}/${GZIP_NAME}"

          echo "GZIP_NAME=${GZIP_NAME}" >> $GITHUB_ENV
          echo "FOLDER_NAME=${FOLDER_NAME}" >> $GITHUB_ENV
          echo "UPLOAD_PATH=${UPLOAD_PATH}" >> $GITHUB_ENV
```

The three variables are as follows:

1. `GZIP_NAME`: The name of the `.gz` file derived from the date which would produce a file name similar to, `October-21-2024@07:53:02.gz`
2. `FOLDER_NAME`: The folder where the `.gz` files are to be uploaded
3. `UPLOAD_PATH`: This is the full path that includes the S3 bucket name, folder name and `.gz` file

**Create folder if it doesn't exist**

This step creates a new folder (if one doesn't already exist) inside the S3 bucket using the `FOLDER_NAME` as defined in the previous step.

## Final remarks

You can create as many of these Actions as you need. Double-check each `DATABASE_URL` to avoid backing up a database to the wrong folder.

<Admonition type="important">
GitHub Actions will timeout after ~6 hours. The size of your database and how you've configured it will determine how long the `pg_dump` step takes. If you do experience timeout issues, you can self-host [GitHub Action runners](https://docs.github.com/en/actions/hosting-your-own-runners/managing-self-hosted-runners/about-self-hosted-runners). 
</Admonition>
