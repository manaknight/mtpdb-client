# MTPDB - Redis (KeyValue) API

MTPDB provides Redis-compatible commands over an HTTP API for KeyValue databases.

## `mtpdb.createKeyValueClient(config)`

Create a new KeyValue client. Config options:

| Option     | Default       | Description                    |
|------------|---------------|--------------------------------|
| `host`     | `'localhost'` | Server hostname                |
| `port`     | `8765`        | HTTP API port                  |
| `database` | required      | KeyValue database name         |

## `await kv.connect()`

Validate connection to the server. Returns `true` on success.

---

## String Commands

### `await kv.set(key, value, [options])`

Set a key-value pair.

**Options:**
- `ex` - Expire time in seconds
- `px` - Expire time in milliseconds
- `nx` - Only set if key does not exist
- `xx` - Only set if key exists

```js
await kv.set('key', 'value');
await kv.set('key', 'value', { ex: 60 });     // Expires in 60 seconds
await kv.set('key', 'value', { px: 1000 });   // Expires in 1000ms
await kv.set('key', 'value', { nx: true });   // Only if not exists
await kv.set('key', 'value', { xx: true });   // Only if exists
```

### `await kv.get(key)`

Get the value of a key. Returns `null` if key doesn't exist.

```js
const value = await kv.get('key');
```

### `await kv.del(...keys)`

Delete one or more keys. Returns number of keys deleted.

```js
await kv.del('key1');
await kv.del('key1', 'key2', 'key3');
```

### `await kv.exists(...keys)`

Check if keys exist. Returns number of keys that exist.

```js
const count = await kv.exists('key1', 'key2');
```

### `await kv.expire(key, seconds)`

Set a key's time to live in seconds.

```js
await kv.expire('key', 60);  // Expires in 60 seconds
```

### `await kv.ttl(key)`

Get the remaining TTL of a key in seconds.
- Returns positive number: seconds until expiration
- Returns `-1`: Key exists but has no TTL
- Returns `-2`: Key doesn't exist

```js
const seconds = await kv.ttl('key');
```

### `await kv.persist(key)`

Remove the expiration from a key.

```js
await kv.persist('key');
```

### `await kv.incr(key)`, `await kv.decr(key)`

Increment or decrement the integer value of a key by one.

```js
await kv.set('counter', '10');
await kv.incr('counter');  // 11
await kv.decr('counter');  // 10
```

### `await kv.incrby(key, increment)`

Increment the integer value of a key by the given amount.

```js
await kv.incrby('counter', 5);
```

### `await kv.append(key, value)`

Append a value to a key. Returns length of the string after append.

```js
await kv.set('key', 'Hello');
await kv.append('key', ' World');  // Returns 11
await kv.get('key');  // 'Hello World'
```

### `await kv.strlen(key)`

Get the length of the value stored in a key.

```js
const len = await kv.strlen('key');
```

### `await kv.getset(key, value)`

Set a key's value and return its old value.

```js
const oldValue = await kv.getset('key', 'new_value');
```

### `await kv.mset(keyValues)`

Set multiple keys to multiple values.

```js
await kv.mset({ key1: 'value1', key2: 'value2' });
```

### `await kv.mget(...keys)`

Get the values of multiple keys.

```js
const values = await kv.mget('key1', 'key2', 'key3');
// Returns: ['value1', 'value2', null]
```

---

## Hash Commands

### `await kv.hset(key, field, value)`

Set a field in a hash. Returns `1` if new field, `0` if updated.

```js
await kv.hset('user:1', 'name', 'Alice');
await kv.hset('user:1', 'age', '30');
```

### `await kv.hget(key, field)`

Get a field from a hash.

```js
const name = await kv.hget('user:1', 'name');
```

### `await kv.hdel(key, ...fields)`

Delete one or more fields from a hash.

```js
await kv.hdel('user:1', 'age');
```

### `await kv.hexists(key, field)`

Check if a field exists in a hash.

```js
const exists = await kv.hexists('user:1', 'name');  // 1 or 0
```

### `await kv.hgetall(key)`

Get all fields and values in a hash. Returns an object.

```js
const user = await kv.hgetall('user:1');
// Returns: { name: 'Alice', age: '30' }
```

### `await kv.hlen(key)`

Get the number of fields in a hash.

```js
const fieldCount = await kv.hlen('user:1');
```

### `await kv.hkeys(key)`

Get all field names in a hash.

```js
const fields = await kv.hkeys('user:1');
// Returns: ['name', 'age']
```

### `await kv.hvals(key)`

Get all values in a hash.

```js
const values = await kv.hvals('user:1');
// Returns: ['Alice', '30']
```

### `await kv.hincrby(key, field, increment)`

Increment a hash field by the given amount.

```js
await kv.hincrby('user:1', 'visits', 1);
```

### `await kv.hsetnx(key, field, value)`

Set a field in a hash only if it doesn't exist.

```js
await kv.hsetnx('user:1', 'created', '2024-01-01');
```

---

## List Commands

### `await kv.lpush(key, ...values)`, `await kv.rpush(key, ...values)`

Push values to the left or right of a list. Returns length after push.

```js
await kv.rpush('queue', 'task1', 'task2');
await kv.lpush('queue', 'urgent_task');
```

### `await kv.lpop(key)`, `await kv.rpop(key)`

Pop a value from the left or right of a list.

```js
const task = await kv.lpop('queue');
```

### `await kv.llen(key)`

Get the length of a list.

```js
const length = await kv.llen('queue');
```

### `await kv.lrange(key, start, stop)`

Get a range of elements from a list.

```js
const items = await kv.lrange('queue', 0, -1);  // All elements
const firstThree = await kv.lrange('queue', 0, 2);
```

### `await kv.lindex(key, index)`

Get an element from a list by index.

```js
const item = await kv.lindex('queue', 0);
```

### `await kv.lset(key, index, value)`

Set the value of an element in a list by index.

```js
await kv.lset('queue', 0, 'updated_task');
```

### `await kv.lrem(key, count, value)`

Remove elements from a list.

```js
await kv.lrem('queue', 1, 'task1');  // Remove 1 occurrence from head
await kv.lrem('queue', 0, 'task1');  // Remove all occurrences
```

---

## Set Commands

### `await kv.sadd(key, ...members)`

Add members to a set. Returns number of members added.

```js
await kv.sadd('tags', 'nodejs', 'javascript', 'database');
```

### `await kv.srem(key, ...members)`

Remove members from a set.

```js
await kv.srem('tags', 'database');
```

### `await kv.smembers(key)`

Get all members in a set.

```js
const tags = await kv.smembers('tags');
// Returns: ['nodejs', 'javascript']
```

### `await kv.sismember(key, member)`

Check if a member exists in a set.

```js
const isMember = await kv.sismember('tags', 'nodejs');  // 1 or 0
```

### `await kv.scard(key)`

Get the number of members in a set.

```js
const count = await kv.scard('tags');
```

### `await kv.sunion(...keys)`, `await kv.sinter(...keys)`, `await kv.sdiff(key, ...keys)`

Set operations: union, intersection, difference.

```js
await kv.sadd('set1', 'a', 'b', 'c');
await kv.sadd('set2', 'b', 'c', 'd');

const union = await kv.sunion('set1', 'set2');      // ['a', 'b', 'c', 'd']
const inter = await kv.sinter('set1', 'set2');      // ['b', 'c']
const diff = await kv.sdiff('set1', 'set2');        // ['a']
```

---

## Sorted Set Commands

### `await kv.zadd(key, scoreMembers)`

Add members with scores to a sorted set.

```js
await kv.zadd('leaderboard', { 'player1': 100, 'player2': 200 });
```

### `await kv.zrem(key, ...members)`

Remove members from a sorted set.

```js
await kv.zrem('leaderboard', 'player1');
```

### `await kv.zscore(key, member)`

Get the score of a member.

```js
const score = await kv.zscore('leaderboard', 'player1');
```

### `await kv.zrank(key, member)`

Get the rank (0-based index) of a member.

```js
const rank = await kv.zrank('leaderboard', 'player1');  // 0 = first
```

### `await kv.zrange(key, start, stop)`

Get members by rank range (lowest to highest score).

```js
const topThree = await kv.zrange('leaderboard', 0, 2);
```

### `await kv.zrangebyscore(key, min, max)`

Get members by score range.

```js
const midRange = await kv.zrangebyscore('leaderboard', 100, 500);
```

### `await kv.zcard(key)`

Get the number of members in a sorted set.

```js
const count = await kv.zcard('leaderboard');
```

---

## Key Commands

### `await kv.keys(pattern)`

Find keys matching a pattern (supports `*`, `?`, `[...]`).

```js
const allKeys = await kv.keys('*');
const userKeys = await kv.keys('user:*');
```

### `await kv.scan(cursor, [options])`

Incrementally iterate over keys.

```js
// First iteration
let result = await kv.scan(0, { match: 'user:*', count: 10 });
console.log(result.keys);

// Continue until cursor is 0
while (result.cursor !== 0) {
  result = await kv.scan(result.cursor, { match: 'user:*', count: 10 });
  console.log(result.keys);
}
```

### `await kv.rename(key, newKey)`

Rename a key.

```js
await kv.rename('old_name', 'new_name');
```

### `await kv.renamenx(key, newKey)`

Rename a key only if the new key doesn't exist.

```js
const renamed = await kv.renamenx('key1', 'key2');  // 1 or 0
```

### `await kv.type(key)`

Get the type of a key's value.

```js
const type = await kv.type('mykey');
// Returns: 'string', 'hash', 'list', 'set', 'zset', or 'none'
```

### `await kv.dbsize()`

Get the number of keys in the database.

```js
const count = await kv.dbsize();
```

### `await kv.flushdb()`

Delete all keys in the database. **Use with caution!**

```js
await kv.flushdb();
```

---

## Pub/Sub Commands

### `await kv.publish(channel, message)`

Publish a message to a channel. Returns number of subscribers.

```js
const subscribers = await kv.publish('notifications', 'New order received!');
```

---

## Raw Command Execution

### `await kv.execute(command)`

Execute a raw Redis-style command string.

```js
const result = await kv.execute('SET mykey myvalue EX 60');
```

---

## Error Handling

```js
try {
  await kv.set('key', 'value');
} catch (error) {
  console.error('KV operation failed:', error.message);
}
```
