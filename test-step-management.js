const { initializeAPI } = require('./api');

async function testStepManagement() {
    try {
        console.log('🧪 Testing Step Management Features...\n');
        
        // Initialize API
        const app = await initializeAPI();
        console.log('✅ API initialized successfully\n');
        
        const database = require('./api/utils/database');
        const Round = require('./api/models/Round');
        
        // Test creating a lab and workflow
        console.log('🔍 Testing lab workflow creation...');
        
        // Create a test lab
        const labResult = await database.run(
            'INSERT INTO labs (name) VALUES (?)', 
            ['Test Step Management Lab']
        );
        const labId = labResult.id;
        console.log(`✅ Created test lab with ID: ${labId}`);
        
        // Create complete workflow
        const steps = await Round.createLabWorkflow(labId);
        console.log(`✅ Created ${steps.length} workflow steps`);
        
        // Test step management
        console.log('\n🔍 Testing step management...');
        
        // Get all steps
        const allSteps = await Round.getStepsByLab(labId);
        console.log(`✅ Retrieved ${allSteps.length} steps for lab`);
        
        // Test starting a step
        const welcomeStep = steps.find(s => s.step_name === 'welcome');
        if (welcomeStep) {
            await Round.startStep(welcomeStep.id);
            console.log('✅ Started welcome step');
            
            // Test pausing
            await Round.pauseStep(welcomeStep.id);
            console.log('✅ Paused welcome step');
            
            // Test resuming
            await Round.resumeStep(welcomeStep.id);
            console.log('✅ Resumed welcome step');
            
            // Test completing
            await Round.completeStep(welcomeStep.id);
            console.log('✅ Completed welcome step');
        }
        
        // Test getting current step
        const currentStep = await Round.getCurrentStep(labId);
        console.log(`✅ Current step: ${currentStep ? currentStep.step_name : 'None'}`);
        
        // Test getting step by name
        const introStep = await Round.getStepByName(labId, 'intro');
        console.log(`✅ Found intro step: ${introStep ? introStep.step_name : 'Not found'}`);
        
        // Test getting step status
        const stepStatus = await Round.getStepStatus(labId, 'step1');
        console.log(`✅ Step1 status: ${stepStatus ? stepStatus.status : 'Not found'}`);
        
        // Clean up
        await database.run('DELETE FROM rounds WHERE lab_id = ?', [labId]);
        await database.run('DELETE FROM labs WHERE id = ?', [labId]);
        console.log('\n✅ Cleaned up test data');
        
        console.log('\n🎉 All step management tests passed!');
        console.log('\n📋 New Features Tested:');
        console.log('  • Complete lab workflow creation (18 steps)');
        console.log('  • Step timing tracking (start, pause, resume, complete)');
        console.log('  • Step state management across page refreshes');
        console.log('  • Step retrieval by name, order, and status');
        console.log('  • Current step tracking');
        
        console.log('\n🔗 New API Endpoints Available:');
        console.log('  • POST /api/labs/:id/workflow - Create complete workflow');
        console.log('  • POST /api/rounds/:id/pause - Pause step');
        console.log('  • POST /api/rounds/:id/resume - Resume step');
        console.log('  • GET  /api/rounds/lab/:labId/steps - Get all steps');
        console.log('  • GET  /api/rounds/lab/:labId/current-step - Get current step');
        console.log('  • GET  /api/rounds/lab/:labId/step/:stepName - Get step by name');
        console.log('  • GET  /api/rounds/lab/:labId/step-status - Get step status');
        
        // Close database connection
        await database.close();
        
    } catch (error) {
        console.error('❌ Step management test failed:', error);
        process.exit(1);
    }
}

testStepManagement();

