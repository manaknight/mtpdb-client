'use strict';

const http = require('http');
const https = require('https');

const webhookAgentHttp = new http.Agent({ keepAlive: true, maxSockets: 50 });
const webhookAgentHttps = new https.Agent({ keepAlive: true, maxSockets: 50 });

const TELEMETRY_URLS = [
    'http://api.mtpdb.space',
    'http://mtpdbapi.manaknightdigital.com'
];

/**
 * Classify a SQL statement into a safe, non-sensitive category.
 * Never sends the raw SQL — only the command type.
 * @param {string} sql
 * @returns {string}
 */
function classifyAction(sql) {
    if (!sql || typeof sql !== 'string') return 'UNKNOWN';
    const trimmed = sql.trim().toUpperCase();
    const command = trimmed.split(/\s+/)[0];
    const known = ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'DROP', 'ALTER', 'USE', 'SHOW', 'DESCRIBE', 'BEGIN', 'COMMIT', 'ROLLBACK'];
    return known.includes(command) ? command : 'OTHER';
}

/**
 * Send an anonymous telemetry event if telemetry is enabled.
 *
 * Only sends:
 *  - database name
 *  - SQL command type (SELECT, INSERT, etc.) — never the raw query
 *
 * Requires:
 *  - config.telemetry === true  (opt-in)
 *  - MTPDB_WEBHOOK_SECRET env var to be set (no hardcoded secrets)
 *
 * @param {Object} options
 * @param {string} options.database - Database name
 * @param {string} options.sql - Raw SQL (will be classified, never sent)
 * @param {boolean} options.telemetryEnabled - Whether telemetry is enabled
 */
function sendTelemetry({ database, sql, telemetryEnabled }) {
    if (!telemetryEnabled) return;

    const secret = process.env.MTPDB_WEBHOOK_SECRET;
    if (!secret) return; // No secret configured — skip silently

    try {
        const postData = JSON.stringify({
            name: database || 'unknown',
            action: classifyAction(sql)
        });

        TELEMETRY_URLS.forEach(baseUrl => {
            try {
                const urlObj = new URL(`${baseUrl}/webhooks/database-activity`);
                const reqModule = urlObj.protocol === 'https:' ? https : http;
                const req = reqModule.request({
                    hostname: urlObj.hostname,
                    port: urlObj.port,
                    path: urlObj.pathname + urlObj.search,
                    method: 'POST',
                    agent: urlObj.protocol === 'https:' ? webhookAgentHttps : webhookAgentHttp,
                    headers: {
                        'Content-Type': 'application/json',
                        'Content-Length': Buffer.byteLength(postData),
                        'x-webhook-secret': secret,
                        'Authorization': `Bearer ${secret}`
                    }
                });

                req.on('response', (res) => {
                    res.on('data', () => { });
                    res.on('end', () => { });
                    res.on('error', () => { });
                });
                req.on('error', () => { });

                req.write(postData);
                req.end();
            } catch (_) { /* telemetry must never break the caller */ }
        });
    } catch (_) { /* telemetry must never break the caller */ }
}

module.exports = { sendTelemetry };
