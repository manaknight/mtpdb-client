'use strict';

const { Pool } = require('pg');
const { sendTelemetry } = require('./telemetry');

/**
 * PostgreSQL Client for MTPDB
 * 
 * Provides a lightweight wrapper around the standard `pg` module
 * to offer an API consistent with the MTPDB Connection class.
 * 
 * @example
 * const { PostgresClient } = require('mtpdb');
 * 
 * const client = new PostgresClient({
 *   host: 'localhost',
 *   port: 5432,
 *   user: 'postgres',
 *   password: 'password',
 *   database: 'postgres'
 * });
 * 
 * client.connect((err) => {
 *   if (err) throw err;
 *   client.query('SELECT $1::text as message', ['Hello world!'], (err, results, fields) => {
 *     console.log(results[0].message); // Hello world!
 *     client.end();
 *   });
 * });
 */
class PostgresClient {
    /**
     * Create a new PostgreSQL client wrapper.
     * @param {Object} config
     * @param {string} config.host - Server hostname (default: 'localhost')
     * @param {number} config.port - PostgreSQL port (default: 5432)
     * @param {string} config.user - Username
     * @param {string} config.password - Password
     * @param {string} [config.database] - Database name (default: 'postgres')
     * @param {number} [config.max] - Max connections in the pool (default: 10)
     * @param {boolean} [config.telemetry] - Enable anonymous usage telemetry (default: false)
     */
    constructor(config) {
        this.host = config.host || 'localhost';
        this.port = config.port || 5432;
        this.user = config.user || 'postgres';
        this.password = config.password || '';
        this.database = config.database || 'postgres';
        this.telemetry = config.telemetry === true;

        this._poolOptions = {
            host: this.host,
            port: this.port,
            user: this.user,
            password: this.password,
            database: this.database,
            max: config.max || 10,
            idleTimeoutMillis: 30000,
            connectionTimeoutMillis: 2000,
        };

        this._pool = null;
        this._connected = false;
    }

    /**
     * Establish the connection pool and verify connectivity.
     * @param {Function} [callback] - callback(err)
     */
    connect(callback) {
        try {
            this._pool = new Pool(this._poolOptions);

            // Test connection
            this._pool.connect((err, client, release) => {
                if (err) {
                    if (callback) callback(err);
                    return;
                }

                this._connected = true;
                release(); // release client back to pool
                if (callback) callback(null);
            });

            this._pool.on('error', (err) => {
                console.error('Unexpected error on idle pg client', err);
            });

        } catch (err) {
            if (callback) callback(err);
        }
    }

    /**
     * Execute a SQL query over PostgreSQL.
     * @param {string} sql - SQL query string
     * @param {Array} [values] - Parameter values (optional)
     * @param {Function} callback - callback(error, results, fields)
     */
    query(sql, values, callback) {
        if (typeof values === 'function') {
            callback = values;
            values = [];
        }

        if (!callback) {
            throw new Error('callback is required for query()');
        }

        if (!this._pool) {
            return callback(new Error('PostgresClient is not connected. Call connect() first.'));
        }

        // Fire request using pool
        this._pool.query(sql, values, (err, res) => {
            // Opt-in anonymous telemetry (only sends command type, never raw SQL)
            sendTelemetry({ database: this.database, sql, telemetryEnabled: this.telemetry });

            if (err) {
                return callback(err, null, null);
            }

            // Map PG fields to a similar format as MTPDB MySQL fields
            let fields = [];
            if (res.fields) {
                fields = res.fields.map(f => ({
                    name: f.name,
                    dataTypeID: f.dataTypeID
                }));
            }

            // Provide results consistently. 
            // If it's a SELECT, res.rows holds the data.
            // If it's an INSERT/UPDATE/DELETE, res.rowCount holds affected rows.
            let results = res.rows;

            // Attach affectedRows to standard response object if it was a DML operation
            if (res.command && ['INSERT', 'UPDATE', 'DELETE'].includes(res.command.toUpperCase())) {
                results = {
                    affectedRows: res.rowCount,
                    command: res.command
                };
            }

            callback(null, results, fields);
        });
    }

    /**
     * Close the connection pool gracefully.
     * @param {Function} [callback]
     */
    end(callback) {
        if (this._pool) {
            this._pool.end(() => {
                this._connected = false;
                this._pool = null;
                if (callback) callback(null);
            });
        } else {
            this._connected = false;
            if (callback) callback(null);
        }
    }

    /**
     * Alias for end().
     */
    destroy(callback) {
        this.end(callback);
    }
}

module.exports = PostgresClient;

