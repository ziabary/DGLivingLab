const fs = require('fs');
const path = require('path');
const { initializeAPI } = require('./api');

function listExistingBackups() {
    const dataDir = path.join(__dirname, 'data');
    if (!fs.existsSync(dataDir)) {
        return [];
    }
    
    const files = fs.readdirSync(dataDir);
    const backupFiles = files
        .filter(file => file.startsWith('living_lab_backup_') && file.endsWith('.db'))
        .map(file => ({
            name: file,
            path: path.join(dataDir, file),
            created: fs.statSync(path.join(dataDir, file)).birthtime
        }))
        .sort((a, b) => b.created - a.created); // Sort by creation time, newest first
    
    return backupFiles;
}

async function recreateDatabase() {
    try {
        console.log('🔄 Starting database recreation process...');
        
        // Show existing backups
        const existingBackups = listExistingBackups();
        if (existingBackups.length > 0) {
            console.log(`\n📋 Found ${existingBackups.length} existing backup(s):`);
            existingBackups.slice(0, 5).forEach((backup, index) => {
                console.log(`   ${index + 1}. ${backup.name} (${backup.created.toLocaleString()})`);
            });
            if (existingBackups.length > 5) {
                console.log(`   ... and ${existingBackups.length - 5} more`);
            }
        }
        
        // Create backup of existing database
        const dbPath = path.join(__dirname, 'data', 'living_lab.db');
        if (fs.existsSync(dbPath)) {
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
            const backupPath = path.join(__dirname, 'data', `living_lab_backup_${timestamp}.db`);
            
            console.log('\n💾 Creating backup of existing database...');
            fs.copyFileSync(dbPath, backupPath);
            console.log(`✅ Database backed up to: ${backupPath}`);
            console.log(`📅 Backup created at: ${new Date().toLocaleString()}`);
            
            // Delete original database file
            fs.unlinkSync(dbPath);
            console.log('🗑️  Original database deleted');
        } else {
            console.log('\nℹ️  No existing database found - no backup needed');
        }
        
        // Ensure data directory exists
        const dataDir = path.join(__dirname, 'data');
        if (!fs.existsSync(dataDir)) {
            fs.mkdirSync(dataDir, { recursive: true });
            console.log('📁 Created data directory');
        }
        
        console.log('\n🔄 Recreating database with new schema and data...');
        
        // Initialize API (this will create the database and seed data)
        const app = await initializeAPI();
        console.log('✅ Database recreated successfully');
        
        // Test the database by querying some data
        console.log('\n🧪 Testing database with sample queries...');
        
        const database = require('./api/utils/database');
        
        // Test groups
        const groups = await database.all('SELECT * FROM groups');
        console.log(`✅ Found ${groups.length} groups`);
        
        // Test subgroups
        const subgroups = await database.all('SELECT * FROM subgroups');
        console.log(`✅ Found ${subgroups.length} subgroups`);
        
        // Test proposals
        const proposals = await database.all('SELECT * FROM proposals');
        console.log(`✅ Found ${proposals.length} proposals`);
        
        // Test satisfactions
        const satisfactions = await database.all('SELECT * FROM subgroup_proposal_satisfactions');
        console.log(`✅ Found ${satisfactions.length} subgroup-proposal satisfactions`);
        
        // Test event cards
        const eventCards = await database.all('SELECT * FROM event_cards');
        console.log(`✅ Found ${eventCards.length} event cards`);
        
        // Test impact cards
        const impactCards = await database.all('SELECT * FROM impact_cards');
        console.log(`✅ Found ${impactCards.length} impact cards`);
        
        // Test society events
        const societyEvents = await database.all('SELECT * FROM society_events');
        console.log(`✅ Found ${societyEvents.length} society events`);
        
        // Test some specific data
        console.log('\n📊 Sample data verification:');
        
        // Show first proposal
        const firstProposal = await database.get('SELECT * FROM proposals LIMIT 1');
        if (firstProposal) {
            console.log(`   First proposal: ${firstProposal.text || 'Empty text'} (Innovation: ${firstProposal.score_innovation})`);
        }
        
        // Show subgroup with abstract name
        const firstSubgroup = await database.get('SELECT * FROM subgroups WHERE abstract_name IS NOT NULL LIMIT 1');
        if (firstSubgroup) {
            console.log(`   Subgroup: ${firstSubgroup.name} → ${firstSubgroup.abstract_name}`);
        }
        
        // Show event card
        const firstEventCard = await database.get('SELECT * FROM event_cards LIMIT 1');
        if (firstEventCard) {
            console.log(`   Event card: ${firstEventCard.text.substring(0, 50)}...`);
        }
        
        // Show society event
        const firstSocietyEvent = await database.get('SELECT * FROM society_events LIMIT 1');
        if (firstSocietyEvent) {
            console.log(`   Society event: ${firstSocietyEvent.name} - ${firstSocietyEvent.description}`);
        }
        
        console.log('\n🎉 Database recreation completed successfully!');
        console.log('\n📋 Summary of seeded data:');
        console.log(`   • ${groups.length} groups`);
        console.log(`   • ${subgroups.length} subgroups (with abstract names)`);
        console.log(`   • ${proposals.length} proposals`);
        console.log(`   • ${satisfactions.length} subgroup-proposal satisfactions`);
        console.log(`   • ${eventCards.length} event cards`);
        console.log(`   • ${impactCards.length} impact cards`);
        console.log(`   • ${societyEvents.length} society events`);
        
        // Show final backup status
        const finalBackups = listExistingBackups();
        if (finalBackups.length > 0) {
            console.log('\n💾 Backup information:');
            console.log(`   • Total backups: ${finalBackups.length}`);
            console.log(`   • Latest backup: ${finalBackups[0].name}`);
            console.log(`   • Backup location: ${path.join(__dirname, 'data')}`);
        }
        
        // Close database connection
        await database.close();
        
    } catch (error) {
        console.error('❌ Database recreation failed:', error);
        process.exit(1);
    }
}

recreateDatabase();
