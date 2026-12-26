#!/usr/bin/env node
/**
 * Deploy all of Bheed to AWS (ap-south-1, Mumbai) with only the AWS CLI:
 *
 *   1. build the API and refresh Lambdas (esbuild)
 *   2. package infra/template.yaml (uploads the Lambda code to an artifacts bucket)
 *   3. deploy the CloudFormation stack: HTTP API + Lambda, DynamoDB, scheduler, alarms, budget,
 *      and the website's S3 bucket + CloudFront distribution
 *   4. export the website statically, pointed at the stack's API, and upload it to S3
 *   5. invalidate CloudFront
 *
 *   node scripts/aws.mjs --email you@example.com [--stack bheed] [--region ap-south-1]
 *                        [--ig-token ... --ig-user ...] [--skip-web] [--no-website]
 *
 * --skip-web    keep the stack's website as it is and only skip building/uploading it (API-only update).
 * --no-website  deploy the stack WITHOUT the website bucket and CloudFront (for accounts AWS has not
 *               yet verified for CloudFront). Running this on a stack that has a website deletes it.
 * --analytics-key K  secret for the /insights page; defaults to the git-ignored infra/.analytics-key.
 * --amplify     like --no-website, but host the website on AWS Amplify Hosting instead (app
 *               "<stack>-web", branch main, https://main.<id>.amplifyapp.com).
 *
 * The SAM transform runs inside CloudFormation, so the SAM CLI is not needed.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const WEB = join(REPO, 'apps', 'web');
const win = process.platform === 'win32';

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const has = (name) => args.includes(`--${name}`);

const STACK = flag('stack', 'bheed');
const REGION = flag('region', 'ap-south-1');
const EMAIL = flag('email', process.env.BHEED_ALERT_EMAIL);
const AWS =
  process.env.AWS_CLI ??
  (existsSync('D:\\aws-tools\\cli\\Amazon\\AWSCLIV2\\aws.exe')
    ? 'D:\\aws-tools\\cli\\Amazon\\AWSCLIV2\\aws.exe'
    : 'aws');

function run(cmd, list, opts = {}) {
  console.log(
    `\n> ${[cmd, ...list].join(' ').replace(/(IgToken|InstagramToken|AnalyticsKey|TomTomKey|TomTomTilesKey)=\S+/g, '$1=***')}`,
  );
  const result = spawnSync(cmd, list, {
    stdio: opts.capture ? ['ignore', 'pipe', 'inherit'] : 'inherit',
    shell: win && !cmd.endsWith('.exe'),
    cwd: opts.cwd ?? REPO,
    env: { ...process.env, ...opts.env },
    encoding: 'utf8',
  });
  if (result.status !== 0 && !opts.allowFail)
    throw new Error(`${cmd} exited with ${result.status}`);
  return { ok: result.status === 0, out: (result.stdout ?? '').trim() };
}
const aws = (list, opts) => run(AWS, [...list, '--region', REGION], opts);

if (!EMAIL) throw new Error('Pass --email for the budget and alarm notifications.');

// 0. Who are we deploying as (fails fast without credentials).
const account = aws(['sts', 'get-caller-identity', '--query', 'Account', '--output', 'text'], {
  capture: true,
}).out;
console.log(`Deploying stack "${STACK}" to account ${account} in ${REGION}`);

// 1. Lambdas.
run('pnpm', ['--filter', '@bheed/api', 'build']);

// 2. Artifacts bucket + package.
const artifacts = `bheed-artifacts-${account}-${REGION}`;
if (!aws(['s3api', 'head-bucket', '--bucket', artifacts], { allowFail: true }).ok) {
  aws([
    's3api',
    'create-bucket',
    '--bucket',
    artifacts,
    '--create-bucket-configuration',
    `LocationConstraint=${REGION}`,
  ]);
  aws([
    's3api',
    'put-public-access-block',
    '--bucket',
    artifacts,
    '--public-access-block-configuration',
    'BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true',
  ]);
}
const packaged = join(REPO, 'infra', '.packaged.yaml');
aws([
  'cloudformation',
  'package',
  '--template-file',
  join(REPO, 'infra', 'template.yaml'),
  '--s3-bucket',
  artifacts,
  '--s3-prefix',
  STACK,
  '--output-template-file',
  packaged,
]);

// 3. Deploy.
const AMPLIFY = has('amplify');
const NO_WEBSITE = has('no-website') || AMPLIFY;
const overrides = [`AlertEmail=${EMAIL}`, `EnableWebsite=${NO_WEBSITE ? 'false' : 'true'}`];
// Page-view analytics key: --analytics-key, else the git-ignored infra/.analytics-key.
const keyFile = join(REPO, 'infra', '.analytics-key');
const analyticsKey =
  flag('analytics-key') ?? (existsSync(keyFile) ? readFileSync(keyFile, 'utf8').trim() : '');
if (analyticsKey) overrides.push(`AnalyticsKey=${analyticsKey}`);
if (flag('tomtom-key')) overrides.push(`TomTomKey=${flag('tomtom-key')}`);
if (flag('tomtom-tiles-key')) overrides.push(`TomTomTilesKey=${flag('tomtom-tiles-key')}`);
if (flag('ig-token')) overrides.push(`InstagramToken=${flag('ig-token')}`);
if (flag('ig-user')) overrides.push(`InstagramUserId=${flag('ig-user')}`);
aws([
  'cloudformation',
  'deploy',
  '--stack-name',
  STACK,
  '--template-file',
  packaged,
  '--capabilities',
  'CAPABILITY_IAM',
  'CAPABILITY_AUTO_EXPAND',
  '--no-fail-on-empty-changeset',
  '--parameter-overrides',
  ...overrides,
]);

const outputs = Object.fromEntries(
  JSON.parse(
    aws(
      [
        'cloudformation',
        'describe-stacks',
        '--stack-name',
        STACK,
        '--query',
        'Stacks[0].Outputs',
        '--output',
        'json',
      ],
      { capture: true },
    ).out,
  ).map((o) => [o.OutputKey, o.OutputValue]),
);
console.log('\nStack outputs:', outputs);

/** Static export of the website, pointed at the stack's API, into apps/web/out. */
function buildStatic(siteUrl) {
  const api = join(WEB, 'src', 'app', 'api');
  const aside = join(WEB, '.api-aside');
  if (existsSync(aside)) throw new Error(`${aside} exists: restore it to src/app/api first.`);
  renameSync(api, aside);
  try {
    run('node', ['scripts/copy-map-worker.mjs'], { cwd: WEB });
    run('pnpm', ['exec', 'next', 'build'], {
      cwd: WEB,
      env: {
        BHEED_TARGET: 'static',
        NEXT_PUBLIC_API_URL: outputs.ApiUrl,
        NEXT_PUBLIC_SITE_URL: siteUrl,
      },
    });
  } finally {
    renameSync(aside, api);
  }
  return join(WEB, 'out');
}

const awsJson = (list) => JSON.parse(aws([...list, '--output', 'json'], { capture: true }).out);

// 4a. Website on Amplify Hosting (https on *.amplifyapp.com, no CloudFront of our own).
if (AMPLIFY && !has('skip-web')) {
  const name = `${STACK}-web`;
  let app = awsJson(['amplify', 'list-apps']).apps.find((a) => a.name === name);
  if (!app) {
    app = awsJson([
      'amplify',
      'create-app',
      '--name',
      name,
      '--platform',
      'WEB',
      '--custom-rules',
      JSON.stringify([{ source: '/<*>', target: '/404.html', status: '404' }]),
    ]).app;
  }
  const BRANCH = 'main';
  if (
    !aws(['amplify', 'get-branch', '--app-id', app.appId, '--branch-name', BRANCH], {
      allowFail: true,
      capture: true,
    }).ok
  ) {
    aws(
      [
        'amplify',
        'create-branch',
        '--app-id',
        app.appId,
        '--branch-name',
        BRANCH,
        '--stage',
        'PRODUCTION',
      ],
      {
        capture: true,
      },
    );
  }
  outputs.WebUrl = `https://${BRANCH}.${app.defaultDomain}`;

  const out = buildStatic(outputs.WebUrl);
  const zip = join(REPO, 'infra', '.web.zip');
  if (existsSync(zip)) rmSync(zip);
  // bsdtar (Windows tar.exe) writes a zip from the extension; Info-ZIP elsewhere. Both use "/" in
  // entry names, unlike Windows PowerShell's Compress-Archive, which Amplify can't unpack.
  // Top-level names, not ".", so entries are "index.html" rather than "./index.html".
  const entries = readdirSync(out);
  if (win) run('tar.exe', ['-a', '-c', '-f', zip, '-C', out, ...entries]);
  else run('zip', ['-r', '-q', zip, ...entries], { cwd: out });

  const deployment = awsJson([
    'amplify',
    'create-deployment',
    '--app-id',
    app.appId,
    '--branch-name',
    BRANCH,
  ]);
  console.log(`\n> PUT ${zip} -> Amplify (job ${deployment.jobId})`);
  const put = await fetch(deployment.zipUploadUrl, {
    method: 'PUT',
    headers: { 'content-type': 'application/zip' },
    body: readFileSync(zip),
  });
  if (!put.ok) throw new Error(`Amplify upload failed: ${put.status} ${await put.text()}`);
  aws(
    [
      'amplify',
      'start-deployment',
      '--app-id',
      app.appId,
      '--branch-name',
      BRANCH,
      '--job-id',
      deployment.jobId,
    ],
    {
      capture: true,
    },
  );
  for (;;) {
    await new Promise((r) => setTimeout(r, 5000));
    const status = awsJson([
      'amplify',
      'get-job',
      '--app-id',
      app.appId,
      '--branch-name',
      BRANCH,
      '--job-id',
      deployment.jobId,
    ]).job.summary.status;
    console.log(`  Amplify job ${deployment.jobId}: ${status}`);
    if (status === 'SUCCEED') break;
    if (['FAILED', 'CANCELLED'].includes(status)) throw new Error(`Amplify deployment ${status}`);
  }
}

// 4b. Website on the stack's S3 bucket + CloudFront.
if (!has('skip-web') && !NO_WEBSITE) {
  const out = buildStatic(outputs.WebUrl);
  const bucket = `s3://${outputs.WebBucketName}`;
  // Hashed assets forever; everything else revalidated so a deploy shows up at once.
  aws([
    's3',
    'sync',
    join(out, '_next', 'static'),
    `${bucket}/_next/static`,
    '--cache-control',
    'public,max-age=31536000,immutable',
  ]);
  aws([
    's3',
    'sync',
    out,
    bucket,
    '--delete',
    '--exclude',
    '_next/static/*',
    '--cache-control',
    'public,max-age=0,must-revalidate',
  ]);
  aws([
    'cloudfront',
    'create-invalidation',
    '--distribution-id',
    outputs.WebDistributionId,
    '--paths',
    '/*',
  ]);
}

console.log(
  `\nDone.\n  API:     ${outputs.ApiUrl}\n  Website: ${outputs.WebUrl ?? '(not deployed: --no-website)'}${AMPLIFY ? ' (Amplify)' : ''}`,
);
console.log(
  `  Android: cd apps/web && BHEED_API_URL=${outputs.ApiUrl} BHEED_SITE_URL=${outputs.WebUrl} pnpm mobile:apk`,
);
