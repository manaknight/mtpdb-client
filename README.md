# mtpdb

A unified Node.js client for [MTPDB](https://github.com/manaknight/manaknightdb) — supporting **MySQL-compatible SQL**, **Redis-compatible KeyValue**, and **PostgreSQL-compatible** operations.

## Installation

```bash
npm install mtpdb
```

## Documentation

Full API documentation for each client type is available in the `docs` directory:

- 📖 **[MySQL (SQL) Documentation](./docs/mysql.md)**
- 📖 **[Redis (KeyValue) Documentation](./docs/redis.md)**
- 📖 **[PostgreSQL Documentation](./docs/postgres.md)**

---

## Quick Start

### 1. MySQL Database

Uses the standard MySQL Wire Protocol (port 3306).

```js
const mtpdb = require('mtpdb');

// Create MySQL connection
const connection = mtpdb.createConnection({
  host     : 'localhost',
  port     : 3306,
  user     : 'root',
  password : 'mtpdb_root',
  database : 'my_db'
});

connection.connect();

connection.query('SELECT 1 + 1 AS solution', function (error, results, fields) {
  if (error) throw error;
  console.log('The solution is: ', results[0].solution);
  connection.end();
});
```

### 2. Redis KeyValue Database

Uses Redis-compatible commands over a high-performance HTTP API (port 8765).

```js
const mtpdb = require('mtpdb');

async function main() {
  const kv = mtpdb.createKeyValueClient({
    host     : 'localhost',
    port     : 8765,
    database : 'my_kv_db'
  });

  await kv.connect();

  await kv.set('name', 'Alice', { ex: 60 });
  const name = await kv.get('name');
  console.log(name); // 'Alice'
}

main().catch(console.error);
```

### 3. PostgreSQL Database

Uses the standard PostgreSQL Wire Protocol (port 5432).

```js
const mtpdb = require('mtpdb');

// Create PostgreSQL connection pool
const pgClient = mtpdb.createPostgresClient({
  host     : 'localhost',
  port     : 5432,
  user     : 'postgres',
  password : '',
  database : 'postgres'
});

pgClient.connect((err) => {
  if (err) throw err;
  
  pgClient.query('SELECT $1::text as message', ['Hello World!'], (error, results) => {
    if (error) throw error;
    console.log(results[0].message); // 'Hello World!'
    pgClient.end();
  });
});
```

## Telemetry

MTPDB includes **optional, opt-in** anonymous telemetry to help us understand usage patterns. It is **disabled by default**.

### What is collected

When enabled, only the **SQL command type** (e.g. `SELECT`, `INSERT`) and the database name are sent. **Raw queries, parameters, and results are never transmitted.**

### How to enable

1. Set `telemetry: true` in your connection config:

```js
const connection = mtpdb.createConnection({
  host: 'localhost',
  user: 'root',
  password: 'password',
  database: 'my_db',
  telemetry: true   // opt-in
});
```

2. Set the `MTPDB_WEBHOOK_SECRET` environment variable (telemetry is silently skipped if this is not set):

```bash
export MTPDB_WEBHOOK_SECRET="your-secret-here"
```

Both conditions must be met for telemetry to activate. If either is missing, **no data is sent**.

## License

MIT
