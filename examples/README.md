# MTPDB Client Examples

This directory contains example usage of the MTPDB Node.js client.

## Prerequisites

Make sure MTPDB server is running:

```bash
# Default ports:
# - SQL Wire Protocol: 3306
# - HTTP API (KeyValue): 8765
```

## Running Examples

### KeyValue Example

```bash
cd mtpdb
node examples/basic_kv.js
```

This demonstrates:
- String operations (SET, GET, INCR, TTL)
- Hash operations (HSET, HGET, HGETALL)
- List operations (LPUSH, RPOP, LRANGE)
- Set operations (SADD, SMEMBERS, SISMEMBER)
- Sorted Set operations (ZADD, ZRANGE, ZRANK)
- Key commands (KEYS, TYPE, DBSIZE)

### SQL Example

```bash
cd mtpdb
node examples/basic_sql.js
```

This demonstrates:
- Creating tables
- Inserting data with parameterized queries
- Selecting data
- Updating records
- Deleting records

## Creating Your Own Example

### KeyValue Client

```javascript
const mtpdb = require('mtpdb');

async function main() {
    const kv = mtpdb.createKeyValueClient({
        host: 'localhost',
        port: 8765,
        database: 'my_kv_db'
    });

    await kv.connect();
    
    // Your code here
    await kv.set('key', 'value');
    const value = await kv.get('key');
    console.log(value);
}

main().catch(console.error);
```

### SQL Connection

```javascript
const mtpdb = require('mtpdb');

const connection = mtpdb.createConnection({
    host: 'localhost',
    port: 3306,
    user: 'root',
    password: 'mtpdb_root',
    database: 'my_db'
});

connection.connect();

connection.query('SELECT * FROM users', (err, results) => {
    if (err) throw err;
    console.log(results);
    connection.end();
});
```
