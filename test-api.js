const { initializeAPI } = require('./api');

async function testAPI() {
    try {
        console.log('🧪 Testing DG-LivingLab API...\n');
        
        // Initialize API
        const app = await initializeAPI();
        console.log('✅ API initialized successfully\n');
        
        // Test database connection
        const database = require('./api/utils/database');
        
        // Test basic queries
        console.log('🔍 Testing database queries...');
        
        // Test groups
        const groups = await database.all('SELECT * FROM groups');
        console.log(`✅ Found ${groups.length} groups:`, groups.map(g => g.name));
        
        // Test subgroups
        const subgroups = await database.all('SELECT * FROM subgroups');
        console.log(`✅ Found ${subgroups.length} subgroups`);
        
        // Test creating a user
        const userResult = await database.run(
            'INSERT INTO users (name, email) VALUES (?, ?)', 
            ['Test User', 'test@example.com']
        );
        console.log(`✅ Created test user with ID: ${userResult.id}`);
        
        // Test creating a lab
        const labResult = await database.run(
            'INSERT INTO labs (name) VALUES (?)', 
            ['Test Lab']
        );
        console.log(`✅ Created test lab with ID: ${labResult.id}`);
        
        // Test adding user to lab
        await database.run(
            'INSERT INTO lab_participants (lab_id, user_id) VALUES (?, ?)', 
            [labResult.id, userResult.id]
        );
        console.log(`✅ Added user to lab`);
        
        // Test creating a round
        const roundResult = await database.run(
            'INSERT INTO rounds (lab_id, round_number, status) VALUES (?, ?, ?)', 
            [labResult.id, 1, 'pending']
        );
        console.log(`✅ Created test round with ID: ${roundResult.id}`);
        
        // Clean up test data
        await database.run('DELETE FROM rounds WHERE id = ?', [roundResult.id]);
        await database.run('DELETE FROM lab_participants WHERE lab_id = ?', [labResult.id]);
        await database.run('DELETE FROM labs WHERE id = ?', [labResult.id]);
        await database.run('DELETE FROM users WHERE id = ?', [userResult.id]);
        console.log(`✅ Cleaned up test data\n`);
        
        console.log('🎉 All API tests passed!');
        console.log('\n📋 API Features:');
        console.log('  • Lab session management');
        console.log('  • Multi-round workflow support');
        console.log('  • Subgroup-based participant assignments');
        console.log('  • Proposal voting system');
        console.log('  • Event and impact card system');
        console.log('  • Automated scoring calculations');
        console.log('  • Society event management');
        
        console.log('\n🔗 Available API Endpoints:');
        console.log('  • GET  /api/labs - Lab management');
        console.log('  • GET  /api/rounds - Round management');
        console.log('  • POST /api/votes - Voting system');
        console.log('  • GET  /api/users - User management');
        console.log('  • GET  /api/proposals - Proposal management');
        console.log('  • GET  /api/cards - Card system');
        console.log('  • GET  /api/subgroups - Subgroup management');
        console.log('  • GET  /api/health - Health check');
        
        // Close database connection
        await database.close();
        
    } catch (error) {
        console.error('❌ API test failed:', error);
        process.exit(1);
    }
}

testAPI();

