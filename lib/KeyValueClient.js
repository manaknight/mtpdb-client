'use strict';

const http = require('http');

/**
 * KeyValue Client for MTPDB
 * 
 * Provides Redis-compatible commands over HTTP API for KeyValue databases.
 * 
 * @example
 * const { KeyValueClient } = require('mtpdb');
 * 
 * const kv = new KeyValueClient({
 *   host: 'localhost',
 *   port: 8765,
 *   database: 'my_kv_db'
 * });
 * 
 * await kv.connect();
 * 
 * await kv.set('key', 'value');
 * const value = await kv.get('key');
 * console.log(value); // 'value'
 */
class KeyValueClient {
    /**
     * Create a new KeyValue client.
     * @param {Object} config
     * @param {string} config.host - Server hostname (default: 'localhost')
     * @param {number} config.port - API server port (default: 8765)
     * @param {string} config.database - KeyValue database name (required)
     */
    constructor(config) {
        this.host = config.host || 'localhost';
        this.port = config.port || 8765;
        this.database = config.database || null;
        this.baseUrl = `http://${this.host}:${this.port}`;
    }

    /**
     * Validate connection to the server.
     * @returns {Promise<boolean>}
     */
    async connect() {
        try {
            await this._request('GET', '/health');
            return true;
        } catch (err) {
            throw new Error(`Failed to connect to MTPDB KeyValue at ${this.host}:${this.port} - ${err.message}`);
        }
    }

    // ========================================================================
    // String Commands
    // ========================================================================

    /**
     * Set a key-value pair.
     * @param {string} key - The key
     * @param {string} value - The value
     * @param {Object} [options] - Options
     * @param {number} [options.ex] - Expire time in seconds
     * @param {number} [options.px] - Expire time in milliseconds
     * @param {boolean} [options.nx] - Only set if key does not exist
     * @param {boolean} [options.xx] - Only set if key exists
     * @returns {Promise<string>} 'OK' on success
     */
    async set(key, value, options = {}) {
        let command = `SET ${key} ${value}`;
        if (options.ex) command += ` EX ${options.ex}`;
        if (options.px) command += ` PX ${options.px}`;
        if (options.nx) command += ' NX';
        if (options.xx) command += ' XX';
        return this._execute(command);
    }

    /**
     * Get the value of a key.
     * @param {string} key - The key
     * @returns {Promise<string|null>} The value or null if key doesn't exist
     */
    async get(key) {
        return this._execute(`GET ${key}`);
    }

    /**
     * Delete one or more keys.
     * @param {...string} keys - Keys to delete
     * @returns {Promise<number>} Number of keys deleted
     */
    async del(...keys) {
        const result = await this._execute(`DEL ${keys.join(' ')}`);
        return parseInt(result, 10) || 0;
    }

    /**
     * Check if key exists.
     * @param {...string} keys - Keys to check
     * @returns {Promise<number>} Number of keys that exist
     */
    async exists(...keys) {
        const result = await this._execute(`EXISTS ${keys.join(' ')}`);
        return parseInt(result, 10) || 0;
    }

    /**
     * Set a key's time to live in seconds.
     * @param {string} key - The key
     * @param {number} seconds - TTL in seconds
     * @returns {Promise<number>} 1 if set, 0 if key doesn't exist
     */
    async expire(key, seconds) {
        const result = await this._execute(`EXPIRE ${key} ${seconds}`);
        return parseInt(result, 10) || 0;
    }

    /**
     * Get the remaining TTL of a key in seconds.
     * @param {string} key - The key
     * @returns {Promise<number>} TTL in seconds, -1 if no TTL, -2 if key doesn't exist
     */
    async ttl(key) {
        const result = await this._execute(`TTL ${key}`);
        return parseInt(result, 10);
    }

    /**
     * Remove the expiration from a key.
     * @param {string} key - The key
     * @returns {Promise<number>} 1 if persisted, 0 if key doesn't exist or has no TTL
     */
    async persist(key) {
        const result = await this._execute(`PERSIST ${key}`);
        return parseInt(result, 10) || 0;
    }

    /**
     * Increment the integer value of a key by one.
     * @param {string} key - The key
     * @returns {Promise<number>} The new value
     */
    async incr(key) {
        const result = await this._execute(`INCR ${key}`);
        return parseInt(result, 10);
    }

    /**
     * Increment the integer value of a key by the given amount.
     * @param {string} key - The key
     * @param {number} increment - Amount to increment by
     * @returns {Promise<number>} The new value
     */
    async incrby(key, increment) {
        const result = await this._execute(`INCRBY ${key} ${increment}`);
        return parseInt(result, 10);
    }

    /**
     * Decrement the integer value of a key by one.
     * @param {string} key - The key
     * @returns {Promise<number>} The new value
     */
    async decr(key) {
        const result = await this._execute(`DECR ${key}`);
        return parseInt(result, 10);
    }

    /**
     * Append a value to a key.
     * @param {string} key - The key
     * @param {string} value - Value to append
     * @returns {Promise<number>} Length of the string after append
     */
    async append(key, value) {
        const result = await this._execute(`APPEND ${key} ${value}`);
        return parseInt(result, 10);
    }

    /**
     * Get the length of the value stored in a key.
     * @param {string} key - The key
     * @returns {Promise<number>} Length of the string value
     */
    async strlen(key) {
        const result = await this._execute(`STRLEN ${key}`);
        return parseInt(result, 10);
    }

    /**
     * Set a key's value and return its old value.
     * @param {string} key - The key
     * @param {string} value - The new value
     * @returns {Promise<string|null>} The old value or null if key didn't exist
     */
    async getset(key, value) {
        return this._execute(`GETSET ${key} ${value}`);
    }

    /**
     * Set multiple keys to multiple values.
     * @param {Object} keyValues - Object with key-value pairs
     * @returns {Promise<string>} 'OK' on success
     */
    async mset(keyValues) {
        const pairs = Object.entries(keyValues).flatMap(([k, v]) => [k, v]);
        return this._execute(`MSET ${pairs.join(' ')}`);
    }

    /**
     * Get the values of multiple keys.
     * @param {...string} keys - Keys to get
     * @returns {Promise<Array>} Array of values (null for non-existent keys)
     */
    async mget(...keys) {
        const result = await this._execute(`MGET ${keys.join(' ')}`);
        // Parse array response format like "[value1, null, value2]"
        if (result && result.startsWith('[')) {
            try {
                return JSON.parse(result);
            } catch {
                return result;
            }
        }
        return result;
    }

    // ========================================================================
    // Hash Commands
    // ========================================================================

    /**
     * Set a field in a hash.
     * @param {string} key - The hash key
     * @param {string} field - The field name
     * @param {string} value - The field value
     * @returns {Promise<number>} 1 if new field, 0 if updated
     */
    async hset(key, field, value) {
        const result = await this._execute(`HSET ${key} ${field} ${value}`);
        return parseInt(result, 10);
    }

    /**
     * Get a field from a hash.
     * @param {string} key - The hash key
     * @param {string} field - The field name
     * @returns {Promise<string|null>} The field value or null
     */
    async hget(key, field) {
        return this._execute(`HGET ${key} ${field}`);
    }

    /**
     * Delete one or more fields from a hash.
     * @param {string} key - The hash key
     * @param {...string} fields - Fields to delete
     * @returns {Promise<number>} Number of fields deleted
     */
    async hdel(key, ...fields) {
        const result = await this._execute(`HDEL ${key} ${fields.join(' ')}`);
        return parseInt(result, 10) || 0;
    }

    /**
     * Check if a field exists in a hash.
     * @param {string} key - The hash key
     * @param {string} field - The field name
     * @returns {Promise<number>} 1 if exists, 0 otherwise
     */
    async hexists(key, field) {
        const result = await this._execute(`HEXISTS ${key} ${field}`);
        return parseInt(result, 10) || 0;
    }

    /**
     * Get all fields and values in a hash.
     * @param {string} key - The hash key
     * @returns {Promise<Object>} Object with field-value pairs
     */
    async hgetall(key) {
        const result = await this._execute(`HGETALL ${key}`);
        if (result && result.startsWith('{')) {
            try {
                return JSON.parse(result);
            } catch {
                return result;
            }
        }
        return result;
    }

    /**
     * Get the number of fields in a hash.
     * @param {string} key - The hash key
     * @returns {Promise<number>} Number of fields
     */
    async hlen(key) {
        const result = await this._execute(`HLEN ${key}`);
        return parseInt(result, 10) || 0;
    }

    /**
     * Get all field names in a hash.
     * @param {string} key - The hash key
     * @returns {Promise<Array>} Array of field names
     */
    async hkeys(key) {
        const result = await this._execute(`HKEYS ${key}`);
        if (result && result.startsWith('[')) {
            try {
                return JSON.parse(result);
            } catch {
                return result;
            }
        }
        return result;
    }

    /**
     * Get all values in a hash.
     * @param {string} key - The hash key
     * @returns {Promise<Array>} Array of values
     */
    async hvals(key) {
        const result = await this._execute(`HVALS ${key}`);
        if (result && result.startsWith('[')) {
            try {
                return JSON.parse(result);
            } catch {
                return result;
            }
        }
        return result;
    }

    /**
     * Increment a hash field by the given amount.
     * @param {string} key - The hash key
     * @param {string} field - The field name
     * @param {number} increment - Amount to increment
     * @returns {Promise<number>} The new value
     */
    async hincrby(key, field, increment) {
        const result = await this._execute(`HINCRBY ${key} ${field} ${increment}`);
        return parseInt(result, 10);
    }

    /**
     * Set a field in a hash only if it doesn't exist.
     * @param {string} key - The hash key
     * @param {string} field - The field name
     * @param {string} value - The field value
     * @returns {Promise<number>} 1 if set, 0 if field already exists
     */
    async hsetnx(key, field, value) {
        const result = await this._execute(`HSETNX ${key} ${field} ${value}`);
        return parseInt(result, 10);
    }

    // ========================================================================
    // List Commands
    // ========================================================================

    /**
     * Push values to the left of a list.
     * @param {string} key - The list key
     * @param {...string} values - Values to push
     * @returns {Promise<number>} Length of the list after push
     */
    async lpush(key, ...values) {
        const result = await this._execute(`LPUSH ${key} ${values.join(' ')}`);
        return parseInt(result, 10);
    }

    /**
     * Push values to the right of a list.
     * @param {string} key - The list key
     * @param {...string} values - Values to push
     * @returns {Promise<number>} Length of the list after push
     */
    async rpush(key, ...values) {
        const result = await this._execute(`RPUSH ${key} ${values.join(' ')}`);
        return parseInt(result, 10);
    }

    /**
     * Pop a value from the left of a list.
     * @param {string} key - The list key
     * @returns {Promise<string|null>} The popped value or null
     */
    async lpop(key) {
        return this._execute(`LPOP ${key}`);
    }

    /**
     * Pop a value from the right of a list.
     * @param {string} key - The list key
     * @returns {Promise<string|null>} The popped value or null
     */
    async rpop(key) {
        return this._execute(`RPOP ${key}`);
    }

    /**
     * Get the length of a list.
     * @param {string} key - The list key
     * @returns {Promise<number>} Length of the list
     */
    async llen(key) {
        const result = await this._execute(`LLEN ${key}`);
        return parseInt(result, 10);
    }

    /**
     * Get a range of elements from a list.
     * @param {string} key - The list key
     * @param {number} start - Start index
     * @param {number} stop - Stop index (inclusive)
     * @returns {Promise<Array>} Array of elements
     */
    async lrange(key, start, stop) {
        const result = await this._execute(`LRANGE ${key} ${start} ${stop}`);
        if (result && result.startsWith('[')) {
            try {
                return JSON.parse(result);
            } catch {
                return result;
            }
        }
        return result;
    }

    /**
     * Get an element from a list by index.
     * @param {string} key - The list key
     * @param {number} index - The index
     * @returns {Promise<string|null>} The element or null
     */
    async lindex(key, index) {
        return this._execute(`LINDEX ${key} ${index}`);
    }

    /**
     * Set the value of an element in a list by index.
     * @param {string} key - The list key
     * @param {number} index - The index
     * @param {string} value - The new value
     * @returns {Promise<string>} 'OK' on success
     */
    async lset(key, index, value) {
        return this._execute(`LSET ${key} ${index} ${value}`);
    }

    /**
     * Remove elements from a list.
     * @param {string} key - The list key
     * @param {number} count - Number to remove (0=all, positive=from head, negative=from tail)
     * @param {string} value - Value to remove
     * @returns {Promise<number>} Number of elements removed
     */
    async lrem(key, count, value) {
        const result = await this._execute(`LREM ${key} ${count} ${value}`);
        return parseInt(result, 10) || 0;
    }

    // ========================================================================
    // Set Commands
    // ========================================================================

    /**
     * Add members to a set.
     * @param {string} key - The set key
     * @param {...string} members - Members to add
     * @returns {Promise<number>} Number of members added
     */
    async sadd(key, ...members) {
        const result = await this._execute(`SADD ${key} ${members.join(' ')}`);
        return parseInt(result, 10);
    }

    /**
     * Remove members from a set.
     * @param {string} key - The set key
     * @param {...string} members - Members to remove
     * @returns {Promise<number>} Number of members removed
     */
    async srem(key, ...members) {
        const result = await this._execute(`SREM ${key} ${members.join(' ')}`);
        return parseInt(result, 10) || 0;
    }

    /**
     * Get all members in a set.
     * @param {string} key - The set key
     * @returns {Promise<Array>} Array of members
     */
    async smembers(key) {
        const result = await this._execute(`SMEMBERS ${key}`);
        if (result && result.startsWith('[')) {
            try {
                return JSON.parse(result);
            } catch {
                return result;
            }
        }
        return result;
    }

    /**
     * Check if a member exists in a set.
     * @param {string} key - The set key
     * @param {string} member - The member to check
     * @returns {Promise<number>} 1 if member exists, 0 otherwise
     */
    async sismember(key, member) {
        const result = await this._execute(`SISMEMBER ${key} ${member}`);
        return parseInt(result, 10);
    }

    /**
     * Get the number of members in a set.
     * @param {string} key - The set key
     * @returns {Promise<number>} Number of members
     */
    async scard(key) {
        const result = await this._execute(`SCARD ${key}`);
        return parseInt(result, 10);
    }

    /**
     * Get the union of multiple sets.
     * @param {...string} keys - Set keys
     * @returns {Promise<Array>} Array of members in the union
     */
    async sunion(...keys) {
        const result = await this._execute(`SUNION ${keys.join(' ')}`);
        if (result && result.startsWith('[')) {
            try {
                return JSON.parse(result);
            } catch {
                return result;
            }
        }
        return result;
    }

    /**
     * Get the intersection of multiple sets.
     * @param {...string} keys - Set keys
     * @returns {Promise<Array>} Array of members in the intersection
     */
    async sinter(...keys) {
        const result = await this._execute(`SINTER ${keys.join(' ')}`);
        if (result && result.startsWith('[')) {
            try {
                return JSON.parse(result);
            } catch {
                return result;
            }
        }
        return result;
    }

    /**
     * Get the difference between sets.
     * @param {string} key - First set key
     * @param {...string} keys - Other set keys to subtract
     * @returns {Promise<Array>} Array of members in the difference
     */
    async sdiff(key, ...keys) {
        const result = await this._execute(`SDIFF ${key} ${keys.join(' ')}`);
        if (result && result.startsWith('[')) {
            try {
                return JSON.parse(result);
            } catch {
                return result;
            }
        }
        return result;
    }

    // ========================================================================
    // Sorted Set Commands
    // ========================================================================

    /**
     * Add members with scores to a sorted set.
     * @param {string} key - The sorted set key
     * @param {Object} scoreMembers - Object with member as key and score as value
     * @returns {Promise<number>} Number of members added
     */
    async zadd(key, scoreMembers) {
        const args = Object.entries(scoreMembers).flatMap(([member, score]) => [score, member]);
        const result = await this._execute(`ZADD ${key} ${args.join(' ')}`);
        return parseInt(result, 10);
    }

    /**
     * Remove members from a sorted set.
     * @param {string} key - The sorted set key
     * @param {...string} members - Members to remove
     * @returns {Promise<number>} Number of members removed
     */
    async zrem(key, ...members) {
        const result = await this._execute(`ZREM ${key} ${members.join(' ')}`);
        return parseInt(result, 10) || 0;
    }

    /**
     * Get the score of a member in a sorted set.
     * @param {string} key - The sorted set key
     * @param {string} member - The member
     * @returns {Promise<number|null>} The score or null
     */
    async zscore(key, member) {
        const result = await this._execute(`ZSCORE ${key} ${member}`);
        return result === null ? null : parseInt(result, 10);
    }

    /**
     * Get the rank of a member in a sorted set (0-based).
     * @param {string} key - The sorted set key
     * @param {string} member - The member
     * @returns {Promise<number|null>} The rank or null
     */
    async zrank(key, member) {
        const result = await this._execute(`ZRANK ${key} ${member}`);
        return result === null ? null : parseInt(result, 10);
    }

    /**
     * Get a range of members from a sorted set by rank.
     * @param {string} key - The sorted set key
     * @param {number} start - Start rank
     * @param {number} stop - Stop rank (inclusive)
     * @returns {Promise<Array>} Array of members
     */
    async zrange(key, start, stop) {
        const result = await this._execute(`ZRANGE ${key} ${start} ${stop}`);
        if (result && result.startsWith('[')) {
            try {
                return JSON.parse(result);
            } catch {
                return result;
            }
        }
        return result;
    }

    /**
     * Get members from a sorted set by score range.
     * @param {string} key - The sorted set key
     * @param {number} min - Minimum score
     * @param {number} max - Maximum score
     * @returns {Promise<Array>} Array of members
     */
    async zrangebyscore(key, min, max) {
        const result = await this._execute(`ZRANGEBYSCORE ${key} ${min} ${max}`);
        if (result && result.startsWith('[')) {
            try {
                return JSON.parse(result);
            } catch {
                return result;
            }
        }
        return result;
    }

    /**
     * Get the number of members in a sorted set.
     * @param {string} key - The sorted set key
     * @returns {Promise<number>} Number of members
     */
    async zcard(key) {
        const result = await this._execute(`ZCARD ${key}`);
        return parseInt(result, 10);
    }

    // ========================================================================
    // Key Commands
    // ========================================================================

    /**
     * Find keys matching a pattern.
     * @param {string} pattern - Pattern to match (e.g., '*', 'user:*')
     * @returns {Promise<Array>} Array of matching keys
     */
    async keys(pattern) {
        const result = await this._execute(`KEYS ${pattern}`);
        if (result && result.startsWith('[')) {
            try {
                return JSON.parse(result);
            } catch {
                return result;
            }
        }
        return result === '[]' ? [] : [result];
    }

    /**
     * Scan keys incrementally.
     * @param {number} cursor - Cursor position (0 to start)
     * @param {Object} [options] - Options
     * @param {string} [options.match] - Pattern to match
     * @param {number} [options.count] - Approximate number of keys to return
     * @returns {Promise<{cursor: number, keys: Array}>} Next cursor and keys
     */
    async scan(cursor, options = {}) {
        let command = `SCAN ${cursor}`;
        if (options.match) command += ` MATCH ${options.match}`;
        if (options.count) command += ` COUNT ${options.count}`;
        
        const result = await this._execute(command);
        // Parse "cursor,[keys]" format
        if (result && result.includes(',')) {
            const [nextCursor, keysStr] = result.split(',');
            try {
                const keys = JSON.parse(keysStr);
                return { cursor: parseInt(nextCursor, 10), keys };
            } catch {
                return { cursor: parseInt(nextCursor, 10), keys: [] };
            }
        }
        return { cursor: 0, keys: [] };
    }

    /**
     * Rename a key.
     * @param {string} key - Old key name
     * @param {string} newKey - New key name
     * @returns {Promise<string>} 'OK' on success
     */
    async rename(key, newKey) {
        return this._execute(`RENAME ${key} ${newKey}`);
    }

    /**
     * Rename a key only if the new key doesn't exist.
     * @param {string} key - Old key name
     * @param {string} newKey - New key name
     * @returns {Promise<number>} 1 if renamed, 0 if new key exists
     */
    async renamenx(key, newKey) {
        const result = await this._execute(`RENAMENX ${key} ${newKey}`);
        return parseInt(result, 10);
    }

    /**
     * Get the type of a key's value.
     * @param {string} key - The key
     * @returns {Promise<string>} Type: string, hash, list, set, zset, or none
     */
    async type(key) {
        return this._execute(`TYPE ${key}`);
    }

    /**
     * Get the number of keys in the database.
     * @returns {Promise<number>} Number of keys
     */
    async dbsize() {
        const result = await this._execute('DBSIZE');
        return parseInt(result, 10);
    }

    /**
     * Delete all keys in the database.
     * @returns {Promise<string>} 'OK' on success
     */
    async flushdb() {
        return this._execute('FLUSHDB');
    }

    // ========================================================================
    // Pub/Sub Commands
    // ========================================================================

    /**
     * Publish a message to a channel.
     * @param {string} channel - The channel name
     * @param {string} message - The message
     * @returns {Promise<number>} Number of subscribers
     */
    async publish(channel, message) {
        const result = await this._execute(`PUBLISH ${channel} ${message}`);
        return parseInt(result, 10);
    }

    // ========================================================================
    // Internal Methods
    // ========================================================================

    /**
     * Execute a raw Redis command.
     * @param {string} command - The command to execute
     * @returns {Promise<any>} The command result
     */
    async execute(command) {
        if (!this.database) {
            throw new Error('Database name is required');
        }
        return this._request('POST', `/kv/${this.database}/command`, { command });
    }

    /**
     * @private
     */
    async _execute(command) {
        const response = await this.execute(command);
        if (!response.success) {
            throw new Error(response.error || 'Command failed');
        }
        return response.result;
    }

    /**
     * @private
     */
    _request(method, path, body = null) {
        return new Promise((resolve, reject) => {
            const options = {
                hostname: this.host,
                port: this.port,
                path: path,
                method: method,
                headers: body ? { 'Content-Type': 'application/json' } : {}
            };

            const req = http.request(options, (res) => {
                let data = '';
                res.on('data', (chunk) => data += chunk);
                res.on('end', () => {
                    if (res.statusCode >= 200 && res.statusCode < 300) {
                        try {
                            resolve(JSON.parse(data));
                        } catch {
                            resolve(data);
                        }
                    } else {
                        reject(new Error(`HTTP ${res.statusCode}: ${data}`));
                    }
                });
            });

            req.on('error', reject);

            if (body) {
                req.write(JSON.stringify(body));
            }
            req.end();
        });
    }
}

module.exports = KeyValueClient;
