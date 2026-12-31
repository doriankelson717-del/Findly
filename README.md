# Findly

Findly is a campus lost-and-found web application. Students can report lost and found items, browse and search listings, submit claims, and report suspicious listings. Item owners can review claims, while administrators can review reports and remove inappropriate listings.

## Tech stack

- Frontend: HTML, CSS, JavaScript
- Backend: Node.js + Express
- Database: PostgreSQL
- Database access: Knex.js + `pg`
- Authentication: JWT + bcrypt
- Uploads: Multer

## Local setup

### Prerequisites

- Node.js 18 or newer
- PostgreSQL

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy the example environment file and fill in your local values:

```bash
cp .env.example .env
```

Important local variables:

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=findly
DB_USER=postgres
DB_PASSWORD=your_postgres_password
JWT_SECRET=replace_with_a_long_random_secret
PORT=3000
NODE_ENV=development
```

Never commit your real `.env` file or production secrets.

### 3. Create the database and schema

Create a PostgreSQL database, then run the schema files in this order:

```text
database/schema/users-schema.sql
database/schema/categories-schema.sql
database/schema/items-schema.sql
database/schema/claims-schema.sql
database/schema/reports-schema.sql
```

Run them in `psql`, for example:

```bash
psql -U postgres -d findly -f database/schema/users-schema.sql
psql -U postgres -d findly -f database/schema/categories-schema.sql
psql -U postgres -d findly -f database/schema/items-schema.sql
psql -U postgres -d findly -f database/schema/claims-schema.sql
psql -U postgres -d findly -f database/schema/reports-schema.sql
```

Seed the categories:

```bash
psql -U postgres -d findly -f database/seeds/categories-seed.sql
```

### 4. Create an admin user

Registration always creates a student account. To create the first admin, generate a bcrypt hash first:

```bash
node -e "require('bcrypt').hash('ADMIN_PASSWORD', 10).then(console.log)"
```

Replace `ADMIN_PASSWORD` with your chosen local admin password and paste the resulting hash into this SQL:

```sql
INSERT INTO users (name, email, password_hash, role)
VALUES ('Findly Admin', 'admin@example.com', 'PASTE_GENERATED_HASH', 'admin')
ON CONFLICT (email)
DO UPDATE SET role = 'admin';
```

### 5. Run the app

```bash
npm start
```

Open:

```text
http://localhost:3000
```

### 6. Run smoke tests

```bash
npm test
```

## Deployment notes

For hosted deployments, set these environment variables on the platform:

```env
DATABASE_URL=postgres://user:password@host:5432/database-name
JWT_SECRET=a_long_random_production_secret
PORT=3000
NODE_ENV=production
```

Notes:

- When `DATABASE_URL` is set, the app uses it instead of the separate `DB_HOST`/`DB_PORT`/`DB_NAME`/`DB_USER`/`DB_PASSWORD` values.
- In production, the database connection uses SSL with `rejectUnauthorized: false`, which is commonly required by hosted PostgreSQL providers.
- Create the database schema and seed categories on a fresh deployment database before first use.
- Create the first admin account in the deployment database as described above.
- Uploaded images are stored in the local `uploads/` folder. On many hosting platforms the filesystem is ephemeral, so uploaded images may not persist across restarts/redeploys. Use persistent disk or object storage for production uploads if persistence is required.
- Do not commit `.env` or real secrets.

## Main routes

Frontend pages:

- `/` — home
- `/login.html`
- `/register.html`
- `/lost-items.html`
- `/found-items.html`
- `/item-detail.html?type=lost|found&id=<id>`
- `/report-item.html?type=lost|found`
- `/my-items.html`
- `/claims.html`
- `/admin.html`

API groups:

- `/api/auth`
- `/api/categories`
- `/api/lost-items`
- `/api/found-items`
- `/api/claims`
- `/api/reports`
- `/health`
