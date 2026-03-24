# MTPDB - PostgreSQL API

MTPDB provides PostgreSQL support via a lightweight wrapper around the `pg` driver, presenting a unified API consistent with other MTPDB clients.

## `mtpdb.createPostgresClient(config)`

Create a new PostgreSQL client. Config options:

| Option     | Default       | Description                  |
|------------|---------------|------------------------------|
| `host`     | `'localhost'` | Server hostname              |
| `port`     | `5432`        | Wire protocol port           |
| `user`     | `'postgres'`  | Username                     |
| `password` | `''`          | Password                     |
| `database` | `'postgres'`  | Default database             |
| `max`      | `10`          | Max pool connections         |

## `client.connect([callback])`

Initialize the connection pool and verify the connection via a test connect.

## `client.query(sql, [values], callback)`

Execute a SQL query using parameterized input. PostgreSQL uses `$1`, `$2`, etc. as placeholders.

```js
client.query(
  'SELECT * FROM users WHERE email = $1',
  ['alice@example.com'],
  function(error, results, fields) {
    if (error) throw error;
    
    // Result payload
    console.log(results);
    
    // Column details
    console.log(fields);
  }
);
```

> Note: For `INSERT/UPDATE/DELETE` operations, `results` will include an `affectedRows` property.

## `client.end([callback])`

Close the connection pool cleanly.

## Error Handling

Standard PostgreSQL errors will be surfaced to your callbacks:

```js
client.query('SELECT * FROM nonexistent', (error, results) => {
  if (error) {
    console.error('Query failed:', error.message);
    return;
  }
  console.log(results);
});
```
