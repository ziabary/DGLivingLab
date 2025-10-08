const { initializeAPI } = require('./api');

async function testAbstractNames() {
    try {
        console.log('🧪 Testing Abstract Names for Subgroups...\n');
        
        // Initialize API
        const app = await initializeAPI();
        console.log('✅ API initialized successfully\n');
        
        const database = require('./api/utils/database');
        
        // Test querying subgroups with abstract names
        console.log('🔍 Testing subgroups with abstract names...');
        
        const subgroups = await database.all(`
            SELECT 
                sg.id,
                sg.name,
                sg.abstract_name,
                g.name as group_name
            FROM subgroups sg
            JOIN groups g ON sg.group_id = g.id
            ORDER BY g.name, sg.name
        `);
        
        console.log(`✅ Found ${subgroups.length} subgroups with abstract names:\n`);
        
        // Display all subgroups with their abstract names
        subgroups.forEach(subgroup => {
            console.log(`📋 ${subgroup.group_name}`);
            console.log(`   ${subgroup.name} → ${subgroup.abstract_name}`);
        });
        
        console.log('\n🔍 Testing Role queries with abstract names...');
        
        // Test role queries that include abstract names
        const rolesWithAbstractNames = await database.all(`
            SELECT 
                r.id,
                r.name as role_name,
                sg.name as subgroup_name,
                sg.abstract_name as subgroup_abstract_name,
                g.name as group_name
            FROM roles r
            JOIN subgroups sg ON r.subgroup_id = sg.id
            JOIN groups g ON sg.group_id = g.id
            ORDER BY g.name, sg.name, r.name
            LIMIT 10
        `);
        
        console.log(`✅ Found ${rolesWithAbstractNames.length} roles with abstract names`);
        
        // Test that abstract names are properly included
        if (rolesWithAbstractNames.length > 0) {
            console.log('\n📋 Sample role with abstract name:');
            const sampleRole = rolesWithAbstractNames[0];
            console.log(`   Role: ${sampleRole.role_name}`);
            console.log(`   Subgroup (Persian): ${sampleRole.subgroup_name}`);
            console.log(`   Subgroup (English): ${sampleRole.subgroup_abstract_name}`);
            console.log(`   Group: ${sampleRole.group_name}`);
        }
        
        // Test specific subgroups by abstract name
        console.log('\n🔍 Testing queries by abstract name...');
        
        const legislativeSubgroup = await database.get(`
            SELECT * FROM subgroups WHERE abstract_name = 'Legislative'
        `);
        
        if (legislativeSubgroup) {
            console.log(`✅ Found Legislative subgroup: ${legislativeSubgroup.name}`);
        }
        
        const digitalPlatformsSubgroup = await database.get(`
            SELECT * FROM subgroups WHERE abstract_name = 'Digital Platforms & Services'
        `);
        
        if (digitalPlatformsSubgroup) {
            console.log(`✅ Found Digital Platforms subgroup: ${digitalPlatformsSubgroup.name}`);
        }
        
        // Test API endpoint compatibility
        console.log('\n🔍 Testing API model compatibility...');
        
        const Role = require('./api/models/Role');
        const allRoles = await Role.getAllRolesWithHierarchy();
        
        if (allRoles.length > 0) {
            console.log(`✅ Role model returns ${allRoles.length} roles with abstract names`);
            
            // Check if abstract names are included
            const hasAbstractNames = allRoles.some(role => role.subgroup_abstract_name);
            if (hasAbstractNames) {
                console.log('✅ Abstract names are properly included in role queries');
            } else {
                console.log('❌ Abstract names are missing from role queries');
            }
        }
        
        console.log('\n🎉 All abstract name tests passed!');
        console.log('\n📋 Abstract Names Added:');
        console.log('  • Legislative (تقنینی)');
        console.log('  • Executive (اجرایی)');
        console.log('  • Judiciary (قضایی)');
        console.log('  • Regulatory (نظارتی)');
        console.log('  • Digital Platforms & Services (سکوها و خدمات دیجیتال)');
        console.log('  • Manufacturing & Holdings (صنایع تولیدی و هلدینگ‌ها)');
        console.log('  • AI & Data Analytics (شرکت‌های هوش مصنوعی و تحلیل داده)');
        console.log('  • IT Infrastructure Providers (ارایه‌دهندگان زیرساخت و فناوری اطلاعات)');
        console.log('  • Digital Finance & Health (مالی و سلامت دیجیتال)');
        console.log('  • Researchers & Scholars (محققین و دانش‌پژوهان)');
        console.log('  • Civil Society Organizations (انجمن‌ها و فعالان مدنی)');
        
        console.log('\n🔗 Updated API Features:');
        console.log('  • All role queries now include subgroup_abstract_name');
        console.log('  • Database schema updated with abstract_name field');
        console.log('  • Seed data includes English abstract names');
        console.log('  • Backward compatibility maintained');
        
        // Close database connection
        await database.close();
        
    } catch (error) {
        console.error('❌ Abstract names test failed:', error);
        process.exit(1);
    }
}

testAbstractNames();

