require('dotenv').config();
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const models = require('./models');

const MONGODB_URI = process.env.MONGODB_URI;

async function migrate() {
    try {
        await mongoose.connect(MONGODB_URI);
        console.log('Connected to MongoDB for migration...');

        const filesToMigrate = [
            { file: 'users.json', model: models.User, name: 'Users', key: 'email' },
            { file: 'employees.json', model: models.Employee, name: 'Employees', key: 'id' },
            { file: 'leads.json', model: models.Lead, name: 'Leads', key: 'id' },
            { file: 'tasks.json', model: models.Task, name: 'Tasks', key: 'id' },
            { file: 'projects.json', model: models.Project, name: 'Projects', key: 'id' },
            { file: 'leaves.json', model: models.Leave, name: 'Leaves', key: 'id' },
            { file: 'payroll.json', model: models.Payroll, name: 'Payroll', key: 'id' },
            { file: 'support.json', model: models.Support, name: 'Support', key: 'id' },
            { file: 'roles.json', model: models.Role, name: 'Roles', key: 'department' },
            { file: 'followups.json', model: models.Followup, name: 'Followups', key: 'id' }
        ];

        for (const item of filesToMigrate) {
            const filePath = path.join(__dirname, item.file);
            if (fs.existsSync(filePath)) {
                console.log(`Migrating ${item.name}...`);
                const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
                
                if (Array.isArray(data) && data.length > 0) {
                    for (const entry of data) {
                        try {
                            const query = {};
                            query[item.key] = entry[item.key];
                            await item.model.findOneAndUpdate(query, entry, { upsert: true, runValidators: true });
                        } catch (e) {
                            console.error(`  Error migrating item in ${item.name}:`, e.message);
                        }
                    }
                    console.log(`Successfully processed ${item.name}`);
                } else if (!Array.isArray(data) && Object.keys(data).length > 0) {
                    try {
                        const query = {};
                        query[item.key] = data[item.key];
                        await item.model.findOneAndUpdate(query, data, { upsert: true, runValidators: true });
                        console.log(`Successfully processed ${item.name}`);
                    } catch (e) {
                         console.error(`  Error migrating ${item.name}:`, e.message);
                    }
                } else {
                    console.log(`No data to migrate for ${item.name}`);
                }
            } else {
                console.log(`File ${item.file} not found, skipping.`);
            }
        }

        console.log('Migration complete!');
        process.exit(0);
    } catch (err) {
        console.error('Migration error:', err);
        process.exit(1);
    }
}

migrate();
