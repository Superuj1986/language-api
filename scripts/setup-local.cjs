const fs = require('node:fs');
const { randomBytes } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { parseEnv } = require('node:util');
const config = parseEnv(fs.readFileSync('.env', 'utf8'));
const {
  DB_HOST: host,
  DB_PORT: port,
  DB_USERNAME: user,
  DB_PASSWORD: password,
} = config;
if (
  !['localhost', '127.0.0.1'].includes(host) ||
  !/^\d+$/.test(port) ||
  !user ||
  !password
)
  throw Error(
    'Provide local DB_HOST, DB_PORT, DB_USERNAME and DB_PASSWORD in .env',
  );
const dbs = ['language', 'language_test'];
const paths = [
  '.env.bootstrap',
  '.env.migrate',
  '.env.test',
  '.env.test.migrate',
];
if (paths.some((p) => fs.existsSync(p)) || config.DATABASE_URL)
  throw Error('Local configuration already exists');
function sql(database, input) {
  const result = spawnSync(
    process.env.PSQL || 'psql',
    ['-X', '-w', '-qAt', '-v', 'ON_ERROR_STOP=1'],
    {
      input,
      encoding: 'utf8',
      env: {
        ...process.env,
        PGHOST: host,
        PGPORT: port,
        PGUSER: user,
        PGPASSWORD: password,
        PGDATABASE: database,
      },
    },
  );
  if (result.status !== 0)
    throw Error(
      'Local setup failed. Check psql, permissions and existing databases. ' +
        (result.error?.code || ''),
    );
  return result.stdout.trim();
}
for (const db of dbs) {
  if (
    sql(
      'postgres',
      "SELECT 1 FROM pg_database WHERE datname='" +
        db +
        "' UNION SELECT 1 FROM pg_roles WHERE rolname IN ('" +
        db +
        "_app','" +
        db +
        "_owner')",
    )
  )
    throw Error('Refusing to replace existing database or role: ' + db);
}
const files = {};
for (const db of dbs) {
  const base = db === 'language' ? '.env' : '.env.test';
  for (const kind of ['owner', 'app']) {
    const role = db + '_' + kind;
    const secret = randomBytes(32).toString('hex');
    files[base + (kind === 'owner' ? '.migrate' : '')] =
      'DATABASE_URL=postgresql://' +
      role +
      ':' +
      secret +
      '@' +
      host +
      ':' +
      port +
      '/' +
      db +
      '\n';
    sql(
      'postgres',
      'CREATE ROLE ' + role + " LOGIN PASSWORD '" + secret + "';",
    );
  }
  sql(
    'postgres',
    'CREATE DATABASE ' +
      db +
      ' OWNER ' +
      db +
      '_owner; REVOKE ALL ON DATABASE ' +
      db +
      ' FROM PUBLIC; GRANT CONNECT ON DATABASE ' +
      db +
      ' TO ' +
      db +
      '_app;',
  );
  sql(
    db,
    'REVOKE CREATE ON SCHEMA public FROM PUBLIC; GRANT USAGE ON SCHEMA public TO ' +
      db +
      '_app;',
  );
}
fs.copyFileSync('.env', '.env.bootstrap', fs.constants.COPYFILE_EXCL);
for (const [path, body] of Object.entries(files)) {
  fs.writeFileSync(
    path,
    body +
      (path === '.env'
        ? 'PORT=3000\nNODE_ENV=development\nLOCAL_EMAIL_PREVIEW=true\n'
        : ''),
    { mode: 0o600 },
  );
}
console.log(
  'Created language and language_test with separate application and migration logins.',
);
