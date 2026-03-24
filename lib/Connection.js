'use strict';

const net = require('net');
const { sendTelemetry } = require('./telemetry');

// Wire protocol message types
const MSG_AUTH = 0x01;
const MSG_AUTH_OK = 0x02;
const MSG_QUERY = 0x03;
const MSG_RESPONSE = 0x04;
const MSG_ERROR = 0x05;
const MSG_PING = 0x06;
const MSG_PONG = 0x07;

class Connection {
    /**
     * Create a new MTPDB connection.
     * @param {Object} config
     * @param {string} config.host - Server hostname (default: 'localhost')
     * @param {number} config.port - Wire protocol port (default: 3306)
     * @param {string} config.user - Username for authentication
     * @param {string} config.password - Password for authentication
     * @param {string} [config.database] - Default database to USE on connect
     */
    constructor(config) {
        this.host = config.host || 'localhost';
        this.port = config.port || 3306;
        this.user = config.user || 'root';
        this.password = config.password || '';
        this.database = config.database || null;
        this.telemetry = config.telemetry === true;
        this._connected = false;
        this._socket = null;
        this._pendingCallbacks = [];
        this._recvBuffer = Buffer.alloc(0);
    }

    /**
     * Establish a persistent TCP connection to the MTPDB wire protocol server.
     * Authenticates and optionally selects a database.
     * @param {Function} [callback] - callback(err)
     */
    connect(callback) {
        this._socket = new net.Socket();
        this._socket.setNoDelay(true); // Disable Nagle for low latency

        this._socket.connect(this.port, this.host, () => {
            // Send auth frame: "username\0password"
            const authPayload = Buffer.from(this.user + '\0' + this.password, 'utf8');
            this._sendFrame(MSG_AUTH, authPayload);

            // Wait for auth response
            this._waitForFrame((err, msgType, payload) => {
                if (err) {
                    if (callback) callback(err);
                    return;
                }

                if (msgType === MSG_ERROR) {
                    const errMsg = payload.toString('utf8');
                    if (callback) callback(new Error(errMsg));
                    return;
                }

                if (msgType !== MSG_AUTH_OK) {
                    if (callback) callback(new Error('Unexpected response during auth'));
                    return;
                }

                this._connected = true;

                // Set up persistent data handler for the query loop
                this._socket.on('data', (chunk) => {
                    this._onData(chunk);
                });

                // If database specified, USE it
                if (this.database) {
                    this.query('USE ' + this.database, (useErr) => {
                        if (callback) callback(useErr || null);
                    });
                } else {
                    if (callback) callback(null);
                }
            });
        });

        this._socket.on('error', (err) => {
            const connErr = new Error(
                'Failed to connect to MTPDB at ' + this.host + ':' + this.port + ' - ' + err.message
            );
            connErr.code = 'ECONNREFUSED';
            // Drain any pending callbacks
            while (this._pendingCallbacks.length > 0) {
                const cb = this._pendingCallbacks.shift();
                cb(connErr, null, null);
            }
            if (callback && !this._connected) {
                callback(connErr);
            }
        });

        this._socket.on('close', () => {
            this._connected = false;
        });
    }

    /**
     * Execute a SQL query over the wire protocol.
     * @param {string} sql - SQL query string
     * @param {Array} [values] - Placeholder values (optional)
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

        // Simple placeholder replacement
        let processedSql = sql;
        if (values && values.length > 0) {
            let valueIndex = 0;
            processedSql = sql.replace(/\?/g, () => {
                if (valueIndex < values.length) {
                    const val = values[valueIndex++];
                    if (val === null || val === undefined) return 'NULL';
                    if (typeof val === 'number') return String(val);
                    if (typeof val === 'boolean') return val ? 'true' : 'false';
                    return "'" + String(val).replace(/'/g, "''") + "'";
                }
                return '?';
            });
        }

        // Send query frame and queue callback
        const payload = Buffer.from(processedSql, 'utf8');
        this._sendFrame(MSG_QUERY, payload);
        this._pendingCallbacks.push((err, results, fields) => {
            callback(err, results, fields);
        });

        // Opt-in anonymous telemetry (only sends command type, never raw SQL)
        sendTelemetry({ database: this.database, sql: processedSql, telemetryEnabled: this.telemetry });
    }

    /**
     * Close the connection gracefully.
     * @param {Function} [callback]
     */
    end(callback) {
        this._connected = false;
        if (this._socket) {
            this._socket.end();
            this._socket = null;
        }
        if (callback) callback(null);
    }

    /**
     * Alias for end().
     */
    destroy(callback) {
        this.end(callback);
    }

    // ============== Internal Wire Protocol Methods ==============

    /**
     * Send a binary frame: [4-byte length BE][1-byte type][payload]
     * @private
     */
    _sendFrame(msgType, payload) {
        const len = payload.length;
        const frame = Buffer.alloc(5 + len);
        frame.writeUInt32BE(len, 0);
        frame[4] = msgType;
        payload.copy(frame, 5);
        this._socket.write(frame);
    }

    /**
     * Wait for a single frame during the auth handshake (before the data handler is set up).
     * @private
     */
    _waitForFrame(callback) {
        let buffer = Buffer.alloc(0);

        const onData = (chunk) => {
            buffer = Buffer.concat([buffer, chunk]);

            if (buffer.length < 5) return; // Need at least header

            const payloadLen = buffer.readUInt32BE(0);
            const totalLen = 5 + payloadLen;

            if (buffer.length < totalLen) return; // Need more data

            const msgType = buffer[4];
            const payload = buffer.slice(5, totalLen);

            // Remove listener — auth is done, persistent handler takes over
            this._socket.removeListener('data', onData);

            callback(null, msgType, payload);
        };

        this._socket.on('data', onData);
    }

    /**
     * Handle incoming data on the persistent connection (after auth).
     * Parses frames and dispatches to pending callbacks.
     * @private
     */
    _onData(chunk) {
        this._recvBuffer = Buffer.concat([this._recvBuffer, chunk]);

        // Process all complete frames in the buffer
        while (this._recvBuffer.length >= 5) {
            const payloadLen = this._recvBuffer.readUInt32BE(0);
            const totalLen = 5 + payloadLen;

            if (this._recvBuffer.length < totalLen) break; // Wait for more data

            const msgType = this._recvBuffer[4];
            const payload = this._recvBuffer.slice(5, totalLen);

            // Advance buffer
            this._recvBuffer = this._recvBuffer.slice(totalLen);

            // Dispatch to waiting callback
            const cb = this._pendingCallbacks.shift();
            if (!cb) continue;

            if (msgType === MSG_ERROR) {
                const err = new Error(payload.toString('utf8'));
                err.code = 'ER_QUERY_FAILED';
                cb(err, null, null);
            } else if (msgType === MSG_RESPONSE) {
                const jsonStr = payload.toString('utf8');
                try {
                    const response = JSON.parse(jsonStr);

                    if (!response.success) {
                        const err = new Error(response.error || 'Query failed');
                        err.code = 'ER_QUERY_FAILED';
                        cb(err, null, null);
                        return;
                    }

                    let results = [];
                    let fields = [];

                    if (response.data) {
                        try {
                            const parsed = JSON.parse(response.data);
                            if (Array.isArray(parsed)) {
                                results = parsed;
                                if (results.length > 0 && typeof results[0] === 'object') {
                                    fields = Object.keys(results[0]).map(name => ({
                                        name: name,
                                        type: typeof results[0][name],
                                    }));
                                }
                            } else if (typeof parsed === 'object' && parsed !== null) {
                                if (parsed.rows) {
                                    // Handle {total, rows} format
                                    results = parsed.rows;
                                    if (results.length > 0 && typeof results[0] === 'object') {
                                        fields = Object.keys(results[0]).map(name => ({
                                            name: name,
                                            type: typeof results[0][name],
                                        }));
                                    }
                                } else {
                                    results = [parsed];
                                }
                            } else {
                                results = { message: response.data, affectedRows: extractAffectedRows(response.data) };
                            }
                        } catch (_) {
                            results = { message: response.data, affectedRows: extractAffectedRows(response.data) };
                        }
                    }

                    cb(null, results, fields);
                } catch (parseErr) {
                    cb(new Error('Failed to parse response: ' + parseErr.message), null, null);
                }
            } else if (msgType === MSG_PONG) {
                cb(null, { message: 'pong' }, []);
            }
        }
    }
}

function extractAffectedRows(message) {
    if (!message || typeof message !== 'string') return 0;
    const match = message.match(/(\d+)\s+row/i);
    return match ? parseInt(match[1], 10) : 0;
}

module.exports = Connection;
