'use strict';

const Connection = require('./lib/Connection');
const KeyValueClient = require('./lib/KeyValueClient');
const PostgresClient = require('./lib/PostgresClient');

/**
 * MTPDB Node.js Client
 * 
 * Provides MySQL-compatible SQL interface, Redis-compatible KeyValue operations, 
 * and PostgreSQL-compatible client operations.
 * 
 * @module mtpdb
 * @example
 * const mtpdb = require('mtpdb');
 * 
 * // MySQL Connection
 * const connection = mtpdb.createConnection({
 *   host: 'localhost',
 *   port: 3306,
 *   user: 'root',
 *   password: 'mtpdb_root',
 *   database: 'my_db'
 * });
 * 
 * connection.connect();
 * connection.query('SELECT * FROM users', (err, results) => {
 *   console.log(results);
 * });
 * 
 * // KeyValue Client
 * const kv = mtpdb.createKeyValueClient({
 *   host: 'localhost',
 *   port: 8765,
 *   database: 'my_kv_db'
 * });
 * 
 * await kv.connect();
 * await kv.set('key', 'value');
 * const value = await kv.get('key');
 * 
 * // PostgreSQL Client
 * const pgClient = mtpdb.createPostgresClient({
 *   host: 'localhost',
 *   port: 5432,
 *   user: 'postgres',
 *   password: '',
 *   database: 'postgres'
 * });
 * 
 * pgClient.connect();
 * pgClient.query('SELECT $1::text as message', ['Hello World!'], (err, results) => {
 *   console.log(results);
 * });
 */

/**
 * Create a new SQL connection (MySQL wire protocol).
 *
 * @param {Object} config
 * @param {string} config.host - Server hostname (default: 'localhost')
 * @param {number} config.port - Wire protocol port (default: 3306)
 * @param {string} config.user - Username
 * @param {string} config.password - Password
 * @param {string} [config.database] - Default database
 * @returns {Connection}
 */
exports.createConnection = function createConnection(config) {
    return new Connection(config || {});
};

/**
 * Create a new KeyValue client (HTTP API).
 *
 * @param {Object} config
 * @param {string} config.host - Server hostname (default: 'localhost')
 * @param {number} config.port - API server port (default: 8765)
 * @param {string} config.database - KeyValue database name (required)
 * @returns {KeyValueClient}
 */
exports.createKeyValueClient = function createKeyValueClient(config) {
    return new KeyValueClient(config || {});
};

/**
 * Create a new PostgreSQL connection (PostgreSQL wire protocol).
 *
 * @param {Object} config
 * @param {string} config.host - Server hostname (default: 'localhost')
 * @param {number} config.port - Wire protocol port (default: 5432)
 * @param {string} config.user - Username
 * @param {string} config.password - Password
 * @param {string} [config.database] - Default database
 * @returns {PostgresClient}
 */
exports.createPostgresClient = function createPostgresClient(config) {
    return new PostgresClient(config || {});
};

/**
 * KeyValue Client class for advanced usage.
 * @type {KeyValueClient}
 */
exports.KeyValueClient = KeyValueClient;

/**
 * Connection class for MySQL queries.
 * @type {Connection}
 */
exports.Connection = Connection;

/**
 * PostgresClient class for PostgreSQL queries.
 * @type {PostgresClient}
 */
exports.PostgresClient = PostgresClient;
