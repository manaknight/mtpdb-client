/**
 * Basic PostgreSQL Operations Example
 * 
 * Demonstrates PostgreSQL-compatible SQL queries with MTPDB.
 */

const mtpdb = require('../index');

const client = mtpdb.createPostgresClient({
    host: 'localhost',
    port: 5432,
    user: 'postgres',
    password: '',
    database: 'postgres'
});

client.connect((err) => {
    if (err) {
        console.error('Connection failed:', err.message);
        process.exit(1);
    }
    console.log('Connected to MTPDB (PostgreSQL)!\n');

    runExamples();
});

function runExamples() {
    // Create table
    client.query(`
        CREATE TABLE IF NOT EXISTS pg_users (
            id SERIAL PRIMARY KEY,
            name VARCHAR(100),
            email VARCHAR(100),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `, (err) => {
        if (err) {
            console.error('Create table failed:', err.message);
            client.end();
            return;
        }
        console.log('✓ Table created');

        // Insert users
        insertUsers();
    });
}

function insertUsers() {
    const users = [
        ['Alice', 'alice@example.com'],
        ['Bob', 'bob@example.com'],
        ['Charlie', 'charlie@example.com']
    ];

    let completed = 0;
    users.forEach(([name, email]) => {
        // PG uses $1, $2, etc. for parameterized queries
        client.query(
            'INSERT INTO pg_users (name, email) VALUES ($1, $2) RETURNING id',
            [name, email],
            (err, result) => {
                if (err) {
                    console.error('Insert failed:', err.message);
                    return;
                }

                // Get the generated ID
                const id = result && result.length > 0 ? result[0].id : '?';
                console.log(`✓ Inserted ${name} with ID ${id}`);

                completed++;
                if (completed === users.length) {
                    selectUsers();
                }
            }
        );
    });
}

function selectUsers() {
    client.query('SELECT * FROM pg_users', (err, results) => {
        if (err) {
            console.error('Select failed:', err.message);
            client.end();
            return;
        }

        console.log('\n=== All Users ===');
        results.forEach(row => {
            console.log(`  ${row.id}: ${row.name} (${row.email})`);
        });

        parameterizedQuery();
    });
}

function parameterizedQuery() {
    client.query(
        'SELECT * FROM pg_users WHERE name = $1',
        ['Alice'],
        (err, results) => {
            if (err) {
                console.error('Query failed:', err.message);
                client.end();
                return;
            }

            console.log('\n=== Query: name = Alice ===');
            results.forEach(row => {
                console.log(`  ${row.id}: ${row.name} (${row.email})`);
            });

            updateUser();
        }
    );
}

function updateUser() {
    client.query(
        'UPDATE pg_users SET email = $1 WHERE name = $2',
        ['alice.new@example.com', 'Alice'],
        (err, result) => {
            if (err) {
                console.error('Update failed:', err.message);
                client.end();
                return;
            }

            console.log(`\n✓ Updated ${result && result.affectedRows ? result.affectedRows : '?'} user(s)`);

            deleteUser();
        }
    );
}

function deleteUser() {
    client.query(
        'DELETE FROM pg_users WHERE name = $1',
        ['Charlie'],
        (err, result) => {
            if (err) {
                console.error('Delete failed:', err.message);
                client.end();
                return;
            }

            console.log(`✓ Deleted ${result && result.affectedRows ? result.affectedRows : '?'} user(s)`);

            // Final count
            client.query('SELECT COUNT(*) as count FROM pg_users', (err, results) => {
                if (!err && results.length > 0) {
                    console.log(`\n=== Total users: ${results[0].count} ===`);
                }

                console.log('\n✅ All PostgreSQL examples completed!');
                client.end();
            });
        }
    );
}
