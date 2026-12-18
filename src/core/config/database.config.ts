export function databaseUrl() {
  const url = new URL(process.env.DATABASE_URL ?? '');
  if (
    !['postgresql:', 'postgres:'].includes(url.protocol) ||
    !url.username ||
    !url.password ||
    url.pathname.length < 2
  )
    throw Error('Invalid DATABASE_URL');
  return url.href;
}
