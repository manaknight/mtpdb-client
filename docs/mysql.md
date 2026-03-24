# MTPDB - MySQL API

MTPDB provides a MySQL-compatible wire protocol for relational queries. This document covers the SQL client API.

## `mtpdb.createConnection(config)`

Create a new SQL connection. Config options:

| Option     | Default       | Description                  |
|------------|---------------|------------------------------|
| `host`     | `'localhost'` | Server hostname              |
| `port`     | `3306`        | Wire protocol port           |
| `user`     | `'root'`      | Username                     |
| `password` | `''`          | Password                     |
| `database` | `null`        | Default database to USE      |

## `connection.connect([callback])`

Establish connection and validate credentials.

## `connection.query(sql, [values], callback)`

Execute a SQL query. Supports `?` placeholders:

```js
connection.query(
  'SELECT * FROM users WHERE name = ?',
  ['Alice'],
  function(error, results, fields) {
    if (error) throw error;
    console.log(results);
  }
);
```

## `connection.end([callback])`

Close the connection gracefully.

## User Management (SQL)

MTPDB supports MySQL-style user management via standard queries:

```js
// Create a user
connection.query("CREATE USER 'app_user' IDENTIFIED BY 'secret123'", callback);

// Grant privileges
connection.query("GRANT ALL ON my_db.* TO 'app_user'", callback);

// Show users
connection.query("SHOW USERS", callback);

// Show grants
connection.query("SHOW GRANTS FOR 'app_user'", callback);

// Revoke privileges
connection.query("REVOKE ALL ON my_db.* FROM 'app_user'", callback);

// Drop user
connection.query("DROP USER 'app_user'", callback);
```

## Error Handling

```js
connection.query('SELECT * FROM nonexistent', (error, results) => {
  if (error) {
    console.error('Query failed:', error.message);
    console.error('Error code:', error.code);
    return;
  }
  console.log(results);
});
```
