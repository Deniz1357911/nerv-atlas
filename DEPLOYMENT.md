# Deployment

## Local development

The app continues to use `data.json` when `DATABASE_URL` is not set:

```powershell
$env:SESSION_SECRET="local-session-secret"
$env:ADMIN_PASSWORD="local-admin-password"
$env:NERV_PASSWORD="local-nerv-password"
$env:SEELE_PASSWORD="local-seele-password"
npm start
```

## PostgreSQL deployment

1. Create a PostgreSQL database with your hosting provider.
2. Copy its connection string into `DATABASE_URL`.
3. Configure `SESSION_SECRET`, `ADMIN_PASSWORD`, `NERV_PASSWORD`, `SEELE_PASSWORD`, `DATABASE_URL`, and `NODE_ENV=production` as server environment variables. `NERV_PASSWORD` and `SEELE_PASSWORD` override the corresponding passwords in `data.json`; if omitted, the `data.json` values are used.
4. Deploy the repository with `npm install` followed by `npm start`.
5. On the first start with an empty database, the server creates `app_state` and imports `data.json`.
6. After confirming the database contains the data, keep `data.json` only as a local-development seed file.

The application stores its existing data structure in one PostgreSQL `JSONB` record, while session cookies are stored in PostgreSQL through `connect-pg-simple`. This avoids losing data when the server restarts and supports multiple server instances.

Never commit real passwords, connection strings, or session secrets.
