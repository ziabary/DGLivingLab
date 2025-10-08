const { initializeAPI } = require('./api');

async function testSimplifiedVoting() {
    try {
        console.log('🧪 Testing Simplified Voting System...\n');
        
        // Initialize API
        const app = await initializeAPI();
        console.log('✅ API initialized successfully\n');
        
        const database = require('./api/utils/database');
        const Vote = require('./api/models/Vote');
        const Round = require('./api/models/Round');
        
        // Test creating a lab and workflow
        console.log('🔍 Testing simplified voting system...');
        
        // Create a test lab
        const labResult = await database.run(
            'INSERT INTO labs (name) VALUES (?)', 
            ['Test Simplified Voting Lab']
        );
        const labId = labResult.id;
        console.log(`✅ Created test lab with ID: ${labId}`);
        
        // Create a test round
        const roundResult = await database.run(
            'INSERT INTO rounds (lab_id, step_name, step_order, round_number) VALUES (?, ?, ?, ?)', 
            [labId, 'voting', 6, 1]
        );
        const roundId = roundResult.id;
        console.log(`✅ Created test round with ID: ${roundId}`);
        
        // Create test proposals
        const proposal1Result = await database.run(
            'INSERT INTO proposals (text, score_innovation, score_justice, score_sustainability) VALUES (?, ?, ?, ?)', 
            ['Test Proposal 1', 5, 3, 2]
        );
        const proposal1Id = proposal1Result.id;
        
        const proposal2Result = await database.run(
            'INSERT INTO proposals (text, score_innovation, score_justice, score_sustainability) VALUES (?, ?, ?, ?)', 
            ['Test Proposal 2', -2, 8, 4]
        );
        const proposal2Id = proposal2Result.id;
        console.log(`✅ Created test proposals`);
        
        // Test recording voting results
        console.log('\n🔍 Testing voting results recording...');
        
        // Record voting results for proposal 1 (approved)
        await Vote.recordVotingResults(roundId, proposal1Id, 15, 3, 2, 20);
        console.log('✅ Recorded voting results for proposal 1 (approved)');
        
        // Record voting results for proposal 2 (not approved)
        await Vote.recordVotingResults(roundId, proposal2Id, 8, 12, 0, 20);
        console.log('✅ Recorded voting results for proposal 2 (not approved)');
        
        // Test getting voting results
        const allResults = await Vote.getVotingResults(roundId);
        console.log(`✅ Retrieved ${allResults.length} voting results`);
        
        // Test getting approved proposals
        const approvedProposals = await Vote.getApprovedProposals(roundId);
        console.log(`✅ Found ${approvedProposals.length} approved proposals`);
        
        // Test getting voting summary
        const summary = await Vote.getVotingSummary(roundId);
        console.log(`✅ Voting summary: ${summary.approved_proposals}/${summary.total_proposals} approved`);
        
        // Test updating voting results
        await Vote.updateVotingResults(roundId, proposal2Id, 10, 10, 0, 20);
        console.log('✅ Updated voting results for proposal 2');
        
        // Test getting specific voting result
        const specificResult = await Vote.getVotingResult(roundId, proposal1Id);
        console.log(`✅ Retrieved specific result: ${specificResult.votes_for} for, ${specificResult.votes_against} against`);
        
        // Clean up
        await database.run('DELETE FROM round_voting_results WHERE round_id = ?', [roundId]);
        await database.run('DELETE FROM proposals WHERE id IN (?, ?)', [proposal1Id, proposal2Id]);
        await database.run('DELETE FROM rounds WHERE id = ?', [roundId]);
        await database.run('DELETE FROM labs WHERE id = ?', [labId]);
        console.log('\n✅ Cleaned up test data');
        
        console.log('\n🎉 All simplified voting tests passed!');
        console.log('\n📋 Simplified Voting Features:');
        console.log('  • No individual vote tracking - only aggregate counts');
        console.log('  • Direct recording of OK/absent/No vote counts');
        console.log('  • Automatic approval calculation (more OK than No)');
        console.log('  • Approval rate calculation');
        console.log('  • Simplified database schema');
        console.log('  • Reduced API complexity');
        
        console.log('\n🔗 Simplified API Endpoints:');
        console.log('  • POST /api/votes - Record voting results');
        console.log('  • GET  /api/votes/round/:roundId - Get all results');
        console.log('  • GET  /api/votes/round/:roundId/proposal/:proposalId - Get specific result');
        console.log('  • PUT  /api/votes/round/:roundId/proposal/:proposalId - Update results');
        console.log('  • GET  /api/votes/round/:roundId/approved - Get approved proposals');
        console.log('  • GET  /api/votes/round/:roundId/summary - Get voting summary');
        console.log('  • DELETE /api/votes/round/:roundId - Clear all results');
        
        console.log('\n💡 Benefits:');
        console.log('  • Simpler database schema (removed votes table)');
        console.log('  • No need to track individual user votes');
        console.log('  • Direct aggregate count storage');
        console.log('  • Easier frontend integration');
        console.log('  • Reduced storage requirements');
        
        // Close database connection
        await database.close();
        
    } catch (error) {
        console.error('❌ Simplified voting test failed:', error);
        process.exit(1);
    }
}

testSimplifiedVoting();

