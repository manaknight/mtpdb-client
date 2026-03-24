/**
 * Basic SQL Operations Example
 * 
 * Demonstrates MySQL-compatible SQL queries with MTPDB.
 */

const mtpdb = require('../index');

const connection = mtpdb.createConnection({
    host: 'localhost',
    port: 3306,
    user: 'root',
    password: 'mtpdb_root',
    database: 'example_db'
});

connection.connect((err) => {
    if (err) {
        console.error('Connection failed:', err.message);
        process.exit(1);
    }
    console.log('Connected to MTPDB!\n');

    runExamples();
});

function runExamples() {
    // Create table
    connection.query(`
        CREATE TABLE IF NOT EXISTS users (
            id INT PRIMARY KEY AUTO_INCREMENT,
            name VARCHAR(100),
            email VARCHAR(100),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `, (err) => {
        if (err) {
            console.error('Create table failed:', err.message);
            connection.end();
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
        connection.query(
            'INSERT INTO users (name, email) VALUES (?, ?)',
            [name, email],
            (err, result) => {
                if (err) {
                    console.error('Insert failed:', err.message);
                    return;
                }
                console.log(`✓ Inserted ${name} with ID ${result.insertId || '?'}`);
                
                completed++;
                if (completed === users.length) {
                    selectUsers();
                }
            }
        );
    });
}

function selectUsers() {
    connection.query('SELECT * FROM users', (err, results) => {
        if (err) {
            console.error('Select failed:', err.message);
            connection.end();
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
    connection.query(
        'SELECT * FROM users WHERE name = ?',
        ['Alice'],
        (err, results) => {
            if (err) {
                console.error('Query failed:', err.message);
                connection.end();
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
    connection.query(
        'UPDATE users SET email = ? WHERE name = ?',
        ['alice.new@example.com', 'Alice'],
        (err, result) => {
            if (err) {
                console.error('Update failed:', err.message);
                connection.end();
                return;
            }
            
            console.log(`\n✓ Updated ${result.affectedRows || '?'} user(s)`);
            
            deleteUser();
        }
    );
}

function deleteUser() {
    connection.query(
        'DELETE FROM users WHERE name = ?',
        ['Charlie'],
        (err, result) => {
            if (err) {
                console.error('Delete failed:', err.message);
                connection.end();
                return;
            }
            
            console.log(`✓ Deleted ${result.affectedRows || '?'} user(s)`);
            
            // Final count
            connection.query('SELECT COUNT(*) as count FROM users', (err, results) => {
                if (!err && results.length > 0) {
                    console.log(`\n=== Total users: ${results[0].count} ===`);
                }
                
                console.log('\n✅ All SQL examples completed!');
                connection.end();
            });
        }
    );
}
