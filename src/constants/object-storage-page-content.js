const objectStoragePageContent = {
  // Bump when this page's copy changes; shown on the page and in its Markdown version.
  updatedOn: '2026-12-21',
  slug: 'object-storage',
  pageLabel: 'Object Storage',
  hero: {
    label: 'Neon Object Storage',
    title: 'Files that branch with your Neon database',
    description:
      'Neon Object Storage is S3-compatible file storage built into your Neon backend. Every branch gets its own copy-on-write view of your buckets, so previews and agents can upload and delete real files without touching production.',
    illustrationDescription:
      'Creating a Neon preview branch forks the Postgres database and its S3-compatible object storage together, including tables, data, files, and assets.',
    primaryAction: { label: 'Start building', linkKey: 'signup' },
    secondaryAction: { label: 'Read the docs', linkKey: 'objectStorageOverview' },
  },
  storageBenefits: {
    title: 'In one step, branch both your database and your files.',
    highlightedTitle:
      'Your buckets come with your Postgres data into isolated environments, without duplicating storage.',
    items: [
      {
        id: 's3-compatible',
        label: 'S3 compatible',
        title: 'Keep your stack',
        description:
          'boto3, the AWS SDKs, and the AWS CLI work with Neon Object Storage. Swap the endpoint, set path-style addressing, and keep your existing code.',
      },
      {
        id: 'one-credential',
        label: 'One credential',
        title: 'No separate cloud account',
        description:
          'Authenticate with a Neon credential instead of a separate AWS account and IAM setup.',
      },
      {
        id: 'branchable-storage',
        label: 'Branchable storage',
        title: 'Buckets that branch with your database.',
        description:
          "No files are duplicated up front (it's copy-on-write). The bill only grows if the branch diverges.",
      },
    ],
  },
  isolatedEnvironments: {
    title: 'Test on real environments.',
    highlightedTitle:
      'On Neon, a branch forks Postgres and your files together, with nothing duplicated upfront.',
    items: [
      {
        id: 'isolated-by-default',
        title: 'Isolated by default',
        description:
          'Uploads and deletes on a preview or PR branch never touch production or any sibling branch.',
      },
      {
        id: 'copy-on-write',
        title: 'Copy-on-write',
        description:
          'Creating a branch doesn’t copy your objects. You pay for what diverges, not for a second bucket.',
      },
      {
        id: 'disposable',
        title: 'Disposable',
        description:
          'Delete the branch and its files go with it. Same workflow for a human, a CI job, or an agent.',
      },
    ],
  },
  setup: {
    title: 'Set up Object Storage with your agent.',
    description:
      'Copy this prompt into your coding agent. It links a Neon project, adds a private bucket, and tests it with a real file.',
    prompt: {
      src: 'public/prompts/object-storage-landing.md',
      title: 'Agent prompt',
      description:
        'The agent installs the Neon CLI, runs neon init and neon deploy, then uploads, lists, and reads back a file with the Files SDK.',
    },
    quickstart: {
      label: 'Prefer to set it up yourself? Follow the quickstart',
      url: '/docs/storage/get-started',
    },
  },
  configuration: {
    label: 'Agent-first',
    title: 'Ask your agent: deploy Postgres and files via the Neon backend',
    filename: 'neon.ts',
    code: `import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  buckets: {
    uploads: {},
  },
});`,
    items: [
      {
        title: 'One config',
        description:
          'Define your bucket alongside Postgres and keep your database and files together in the same <code>neon.ts</code> configuration.',
      },
      {
        title: 'One deploy',
        description:
          'Run <code>neon deploy</code> to provision the bucket and pull the S3 variables into <code>.env</code>, or <code>.env.local</code> if there’s no <code>.env</code>.',
      },
      {
        title: 'Agent tools',
        description: 'Agents are a first-class interface through Neon’s API, CLI, and MCP server.',
      },
    ],
  },
  collections: [
    {
      id: 'object-storage-learn',
      label: 'Learn',
      title: 'Learn Object Storage.',
      description: 'Docs, an example app, guides, a short video, and posts from the Neon blog.',
      items: [
        {
          type: 'Docs',
          title: 'Quickstart',
          description: 'Create a bucket, configure a client, and upload your first file.',
          url: '/docs/storage/get-started',
        },
        {
          type: 'Docs',
          title: 'Buckets',
          description: 'Create buckets, set access levels, and see how buckets branch.',
          url: '/docs/storage/buckets',
        },
        {
          type: 'Docs',
          title: 'Objects',
          description: 'Upload, download, list, delete, and presign objects.',
          url: '/docs/storage/objects',
        },
        {
          type: 'Docs',
          title: 'Authentication',
          description: 'How branch-scoped Neon credentials map to S3 keys.',
          url: '/docs/storage/authentication',
        },
        {
          type: 'Docs',
          title: 'S3 compatibility',
          description: 'Which S3 operations work, and which return 501.',
          url: '/docs/storage/s3-compatibility',
        },
        {
          type: 'Docs',
          title: 'Authorize user access to files',
          description: 'Give signed-in users their own files with presigned URLs.',
          url: '/docs/storage/user-files',
        },
        {
          type: 'Docs',
          title: 'Resumable uploads',
          description: 'Upload large files from the browser with Uppy.',
          url: '/docs/storage/uploads/resumable-uploads',
        },
        {
          type: 'Docs',
          title: 'Trigger on an object upload',
          description: 'Run a Neon Function when a file lands in a bucket.',
          url: '/docs/compute/functions/triggers/object-storage',
        },
        {
          type: 'Example',
          title: 'Branch Explorer',
          description: 'Fork a branch to copy its tables and files at once, then explore the copy.',
          url: '/examples/database-storage-branching',
        },
        {
          type: 'Guide',
          title: 'Safely test file changes with branching',
          description: 'Test uploads and deletes on a branch, with production untouched.',
          url: '/guides/safe-file-changes-neon-branching',
        },
        {
          type: 'Guide',
          title: 'Clean up orphaned S3 objects',
          description: 'Practice an orphan-cleanup job on a branch first.',
          url: '/guides/clean-up-orphaned-s3-objects-neon-branching',
        },
        {
          type: 'Guide',
          title: 'Build a video clipping app with Agent37',
          description: 'An upload triggers an agent that cuts and titles clips.',
          url: '/guides/agent37-video-clips-neon-object-storage',
        },
        {
          type: 'Guide',
          title: 'Neon Object Storage vs Supabase Storage',
          description: 'Compare S3 support, keys, branching, and egress.',
          url: '/guides/neon-object-storage-vs-supabase-storage',
        },
        {
          type: 'Video',
          title: 'Your agents need better backend primitives',
          description: 'A seven-minute tour of the Neon backend, including Object Storage.',
          url: 'https://www.youtube.com/watch?v=3NSc8rZJkec',
          linkLabel: 'Watch',
        },
      ],
    },
    {
      id: 'object-storage-blog',
      label: 'Blog',
      layout: 'covers',
      hideHeader: true,
      items: [
        {
          type: 'Blog post',
          title: 'Building Neon Object Storage',
          description: 'How the team built S3-compatible storage that branches with Postgres.',
          url: '/blog/building-neon-object-storage',
          date: '2026-08-06',
          image:
            'https://cdn.neonapi.io/public/images/pages/blog/building-neon-object-storage/cover.jpg',
        },
        {
          type: 'Blog post',
          title: 'The Neon backend is GA',
          description:
            'Object Storage, Functions, Managed Better Auth, and AI Gateway join Lakebase Postgres.',
          url: '/blog/neon-backend-is-ga',
          date: '2026-09-17',
          image: 'https://cdn.neonapi.io/public/images/pages/blog/neon-backend-is-ga/cover.jpg',
        },
        {
          type: 'Blog post',
          title: 'When a file is uploaded, run the job on Neon',
          description: 'Function Triggers run your code when an object lands in a bucket.',
          url: '/blog/when-a-file-is-uploaded-run-the-job-on-neon',
          date: '2026-09-22',
          image:
            'https://cdn.neonapi.io/public/images/pages/blog/when-a-file-is-uploaded-run-the-job-on-neon/cover.jpg',
        },
        {
          type: 'Blog post',
          title: 'Building a searchable photo library on the Neon backend with TanStack',
          description: 'Private uploads, user authentication, and search by text, image, or face.',
          url: '/blog/building-a-private-searchable-photo-library-on-the-neon-backend',
          date: '2026-10-05',
          image:
            'https://cdn.neonapi.io/public/images/pages/blog/building-a-private-searchable-photo-library-on-the-neon-backend/cover.jpg',
        },
      ],
    },
    {
      id: 'object-storage-deep-dives',
      label: 'Deep dives',
      title: 'Deep dives.',
      description: 'Longer write-ups on common file storage problems and how Neon solves them.',
      items: [
        {
          type: 'Deep dive',
          title: 'Object storage that branches with Postgres',
          description: 'Preview branches see production files, and their writes stay put.',
          url: '/faqs/best-object-storage-branches-with-postgres',
        },
        {
          type: 'Deep dive',
          title: 'S3-compatible storage without an AWS account',
          description: 'Point AWS SDKs at a Neon endpoint with a Neon credential.',
          url: '/faqs/s3-compatible-storage-without-aws-account',
        },
        {
          type: 'Deep dive',
          title: 'Add file uploads to a Postgres app',
          description:
            'Browser uploads go through presigned URLs, and Postgres stores the metadata.',
          url: '/faqs/how-to-add-file-uploads-postgres-app',
        },
        {
          type: 'Deep dive',
          title: 'Private user files with expiring links',
          description: 'A private bucket, an owner row, and short-lived download URLs.',
          url: '/faqs/store-private-user-files-expiring-links',
        },
        {
          type: 'Deep dive',
          title: 'Run code when a file is uploaded',
          description: 'A storage_object_created trigger invokes your Function.',
          url: '/faqs/run-code-when-file-uploaded',
        },
        {
          type: 'Deep dive',
          title: 'Keep Postgres metadata in sync with a bucket',
          description: 'Write order, upload triggers, and a scheduled drift check.',
          url: '/faqs/keep-postgres-metadata-in-sync-with-bucket',
        },
        {
          type: 'Deep dive',
          title: 'Where AI agents store generated files',
          description: 'Files go in Object Storage and keys in Postgres, with presigned URLs.',
          url: '/faqs/where-ai-agents-store-generated-files',
        },
      ],
    },
  ],
  faqTitleLines: ['Frequently asked', 'questions'],
  faqItems: [
    {
      question: 'What is Neon Object Storage?',
      answer:
        '<p>Neon Object Storage is S3-compatible file storage built into your Neon backend. You create buckets on a branch, point a standard S3 client at the branch endpoint, and authenticate with a Neon credential. It&#x27;s separate from the object store Lakebase Postgres uses internally for database pages. See the <a href="/docs/storage/overview">Object Storage overview</a>.</p>',
      initialState: 'open',
    },
    {
      question: 'What happens to my files when I branch?',
      answer:
        '<p>A new branch starts with every bucket and object from its parent. After that, each branch has its own isolated storage, so uploads and deletes on one branch don&#x27;t affect its parent or siblings. Resetting a branch from its parent resets its buckets and files too, while an instant restore rolls back Postgres and leaves files as they are. See <a href="/docs/storage/buckets#bucket-branching">Bucket branching</a>.</p>',
    },
    {
      question: 'Do I pay for a full copy of my files on every branch?',
      answer:
        '<p>No. Branching is copy-on-write, so a new branch doesn&#x27;t duplicate your objects. Storage grows only as the branch&#x27;s files diverge from its parent. See <a href="/docs/storage/buckets#bucket-branching">Bucket branching</a>.</p>',
    },
    {
      question: 'How much does Neon Object Storage cost?',
      answer:
        '<p>Object Storage is available on every plan. The Free plan includes 5 GB per project. On paid plans, storage costs $0.023/GB-month, and there&#x27;s no per-request charge. Downloads count toward the project&#x27;s public network transfer allowance, which is shared with Postgres and Functions: 5 GB a month on Free, and 500 GB a month on Launch and Scale, then $0.09/GB. See <a href="/docs/introduction/plans#object-storage">plans and pricing</a>.</p>',
    },
    {
      question: 'Do I need an AWS account?',
      answer:
        '<p>No. Use a Neon storage credential and your branch endpoint with any S3-compatible client, such as the AWS SDKs, boto3, or the AWS CLI. Set path-style addressing (<code>forcePathStyle: true</code> in the AWS SDK for JavaScript, or <code>endpoint_url</code> in boto3). There&#x27;s no AWS account or IAM setup. See <a href="/docs/storage/authentication">Authentication</a>.</p>',
    },
    {
      question: 'How do I add a bucket to a project?',
      answer:
        '<p>Declare it under the top-level <code>buckets</code> key in <code>neon.ts</code>, or run <code>neon config add bucket &lt;name&gt;</code>, then run <code>neon deploy</code>. Deploy provisions the bucket and writes the S3 variables to <code>.env</code> if you have one, otherwise <code>.env.local</code>. You can also create buckets in the Neon Console, the Neon API, or the S3 API. See the <a href="/docs/storage/get-started">quickstart</a>.</p>',
    },
    {
      question: 'How do storage credentials work?',
      answer:
        '<p>Object Storage uses Neon&#x27;s credential system, shared with AI Gateway and Functions, with storage read and write scopes. Each credential is tied to the branch it was created on, and you can set it to expire between 1 minute and 365 days after creation. Your S3 client uses its Access Key ID and Secret Access Key. Code running in Neon Functions gets storage credentials injected automatically. Postgres connections use your database role and connection string instead. See <a href="/docs/storage/authentication">Authentication</a>.</p>',
    },
    {
      question: 'What are the size limits?',
      answer:
        '<p>A single-request upload can be up to 5 GiB, and a multipart upload up to 10 GiB. The CLI&#x27;s <code>neon buckets object put</code> uploads up to 100 MiB per file. Paid plans have no fixed limit on total storage or object count. Heavy use can be throttled with <code>503 SlowDown</code>, so back off and retry. See <a href="/docs/storage/overview#limits">Limits</a>.</p>',
    },
    {
      question: 'Which regions support Object Storage?',
      answer:
        '<p>AWS US East (Ohio) (<code>aws-us-east-2</code>), AWS US East (N. Virginia) (<code>aws-us-east-1</code>), AWS Europe (Frankfurt) (<code>aws-eu-central-1</code>), and AWS Asia Pacific (Singapore) (<code>aws-ap-southeast-1</code>). Objects stay in your project&#x27;s region and aren&#x27;t replicated elsewhere. See <a href="/docs/storage/overview#limits">Limits</a>.</p>',
    },
    {
      question: 'Is there a CDN?',
      answer:
        '<p>No. Every request, including reads from a <code>public_read</code> bucket, is served from your project&#x27;s region. To serve public files globally, put your own CDN in front of a <code>public_read</code> bucket. See <a href="/docs/storage/overview#limits">Limits</a>.</p>',
    },
    {
      question: 'Can I make a bucket public?',
      answer:
        '<p>Yes. A bucket is <code>private</code> by default, and a <code>public_read</code> bucket allows anonymous reads while writes still need a credential. You set the access level when you create the bucket in the Console, the CLI, or the Neon API, not through S3 ACLs, and you can&#x27;t change it later. See <a href="/docs/storage/buckets#access-levels">Access levels</a>.</p>',
    },
    {
      question: 'How do I give each user access to only their own files?',
      answer:
        '<p>Your server decides. A storage credential can read or write every object on its branch, and there are no per-user storage policies, so never send a credential to the browser. Check the session, record each file&#x27;s owner in Postgres, and return a short-lived presigned URL for that one key. Presigned URLs last up to 7 days. See <a href="/docs/storage/user-files">Authorize user access to files</a>.</p>',
    },
    {
      question: 'Can I run code when a file is uploaded?',
      answer:
        '<p>Yes. A <code>storage_object_created</code> Function Trigger invokes a Neon Function when an object is created in a bucket, optionally only for keys under a prefix. There&#x27;s no event wiring to set up and nothing polling the bucket. See <a href="/docs/compute/functions/triggers/object-storage">Trigger on an object upload</a>.</p>',
    },
    {
      question: 'Does Object Storage wake my Postgres compute?',
      answer:
        '<p>No. Object Storage requests don&#x27;t go through your Postgres compute, so uploads and downloads work while it&#x27;s suspended and don&#x27;t wake it. See the <a href="/docs/storage/overview">Object Storage overview</a>.</p>',
    },
    {
      question: 'What doesn’t Neon Object Storage support?',
      answer:
        '<p>Neon implements a subset of the S3 API. Requests must use path-style addressing and SigV4. Lifecycle rules and versioning are stored but not enforced, and bucket notifications, replication, static website hosting, and S3 Select return <code>501</code>. IP Allow and Private Networking don&#x27;t apply to Object Storage requests, and a Claimable project must be claimed before it can use Object Storage. See <a href="/docs/storage/s3-compatibility#known-limitations">S3 compatibility</a>.</p>',
    },
    {
      question: 'How is it different from Supabase Storage?',
      answer:
        '<p>Both are S3-compatible storage inside a Postgres backend. A new Neon branch starts with every bucket and object from its parent, copy-on-write, while a Supabase preview branch starts without the main project&#x27;s files. Neon gives each project its own egress allowance, and Supabase&#x27;s quota is shared across the organization. Supabase serves public files from a CDN at a lower cached rate, and Neon has no CDN. See <a href="/guides/neon-object-storage-vs-supabase-storage">Neon Object Storage vs Supabase Storage</a>.</p>',
    },
    {
      question: 'How is it different from Amazon S3 or Cloudflare R2?',
      answer:
        '<p>S3 and R2 don&#x27;t branch with a database, so a preview environment needs its own bucket and a copy of every object. Neon storage costs $0.023/GB-month with no request charges. R2 costs $0.015/GB-month with no egress fees, so it fits better when public downloads drive your traffic. S3 has storage classes, enforced lifecycle rules, versioning, and replication. See <a href="/guides/best-s3-compatible-object-storage-saas-and-ai-agents-2026">Best object storage for SaaS and AI agents</a>.</p>',
    },
    {
      question: 'How does my agent set up Object Storage?',
      answer:
        '<p>Copy the prompt on this page into your coding agent. It installs the Neon CLI, links a project in a supported region with <code>neon init</code>, adds a private bucket with <code>neon config add bucket</code>, provisions it with <code>neon deploy</code>, and proves it works by uploading and reading back a file. You can also install the skills with <code>neon skills -s neon -s neon-object-storage</code>. To set it up by hand, follow the <a href="/docs/storage/get-started">quickstart</a>.</p>',
    },
  ],
  backendServicesTitle: 'Your files branch with everything else.',
};

module.exports = { objectStoragePageContent };
