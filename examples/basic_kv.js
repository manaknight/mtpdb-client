/**
 * Basic KeyValue Operations Example
 * 
 * Demonstrates common Redis-compatible commands with MTPDB KeyValue client.
 */

const mtpdb = require('../index');

async function main() {
    // Create KeyValue client
    const kv = mtpdb.createKeyValueClient({
        host: 'localhost',
        port: 8765,
        database: 'example_kv'
    });

    console.log('Connecting to MTPDB...');
    await kv.connect();
    console.log('Connected!\n');

    // Clean up any existing data
    await kv.flushdb();
    console.log('✓ Database flushed\n');

    // ===== String Operations =====
    console.log('=== String Operations ===');
    
    await kv.set('name', 'Alice');
    console.log(`SET name Alice`);
    
    const name = await kv.get('name');
    console.log(`GET name -> ${name}`);
    
    await kv.set('temp', 'value', { ex: 60 });
    console.log(`SET temp value EX 60`);
    
    const ttl = await kv.ttl('temp');
    console.log(`TTL temp -> ${ttl} seconds\n`);

    // ===== Counter Operations =====
    console.log('=== Counter Operations ===');
    
    await kv.set('views', '0');
    await kv.incr('views');
    await kv.incrby('views', 5);
    const views = await kv.get('views');
    console.log(`INCR views + INCRBY views 5 -> ${views}\n`);

    // ===== Hash Operations =====
    console.log('=== Hash Operations ===');
    
    await kv.hset('user:1', 'name', 'Bob');
    await kv.hset('user:1', 'email', 'bob@example.com');
    await kv.hset('user:1', 'age', '25');
    console.log(`HSET user:1 name Bob email bob@example.com age 25`);
    
    const user = await kv.hgetall('user:1');
    console.log(`HGETALL user:1 -> ${JSON.stringify(user)}`);
    
    const userName = await kv.hget('user:1', 'name');
    console.log(`HGET user:1 name -> ${userName}`);
    
    const fieldCount = await kv.hlen('user:1');
    console.log(`HLEN user:1 -> ${fieldCount} fields\n`);

    // ===== List Operations =====
    console.log('=== List Operations ===');
    
    await kv.rpush('tasks', 'task1', 'task2', 'task3');
    console.log(`RPUSH tasks task1 task2 task3`);
    
    const tasks = await kv.lrange('tasks', 0, -1);
    console.log(`LRANGE tasks 0 -1 -> ${JSON.stringify(tasks)}`);
    
    const nextTask = await kv.lpop('tasks');
    console.log(`LPOP tasks -> ${nextTask}`);
    
    const remainingTasks = await kv.llen('tasks');
    console.log(`LLEN tasks -> ${remainingTasks}\n`);

    // ===== Set Operations =====
    console.log('=== Set Operations ===');
    
    await kv.sadd('tags', 'nodejs', 'database', 'sql');
    console.log(`SADD tags nodejs database sql`);
    
    const tags = await kv.smembers('tags');
    console.log(`SMEMBERS tags -> ${JSON.stringify(tags)}`);
    
    const hasNodejs = await kv.sismember('tags', 'nodejs');
    console.log(`SISMEMBER tags nodejs -> ${hasNodejs}`);
    
    const tagCount = await kv.scard('tags');
    console.log(`SCARD tags -> ${tagCount}\n`);

    // ===== Sorted Set Operations =====
    console.log('=== Sorted Set Operations ===');
    
    await kv.zadd('leaderboard', { 'alice': 100, 'bob': 150, 'charlie': 75 });
    console.log(`ZADD leaderboard alice 100 bob 150 charlie 75`);
    
    const topPlayers = await kv.zrange('leaderboard', 0, 2);
    console.log(`ZRANGE leaderboard 0 2 -> ${JSON.stringify(topPlayers)}`);
    
    const bobRank = await kv.zrank('leaderboard', 'bob');
    console.log(`ZRANK leaderboard bob -> ${bobRank}`);
    
    const bobScore = await kv.zscore('leaderboard', 'bob');
    console.log(`ZSCORE leaderboard bob -> ${bobScore}\n`);

    // ===== Key Commands =====
    console.log('=== Key Commands ===');
    
    const allKeys = await kv.keys('*');
    console.log(`KEYS * -> Found ${allKeys.length} keys`);
    
    const userKeys = await kv.keys('user:*');
    console.log(`KEYS user:* -> ${JSON.stringify(userKeys)}`);
    
    const keyType = await kv.type('user:1');
    console.log(`TYPE user:1 -> ${keyType}`);
    
    const dbSize = await kv.dbsize();
    console.log(`DBSIZE -> ${dbSize} keys\n`);

    // ===== Cleanup =====
    console.log('=== Cleanup ===');
    await kv.del('name', 'views', 'user:1', 'tasks', 'tags', 'leaderboard', 'temp');
    console.log('✓ All test keys deleted');

    console.log('\n✅ All examples completed successfully!');
}

main().catch(err => {
    console.error('Error:', err.message);
    process.exit(1);
});
