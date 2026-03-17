const mongoose = require('mongoose');
require('dotenv').config();
const models = require('./models');

const MONGODB_URI = process.env.MONGODB_URI;

async function checkProjects() {
    try {
        await mongoose.connect(MONGODB_URI);
        console.log('Connected to MongoDB');
        
        const projects = await models.Project.find({});
        console.log(`Found ${projects.length} projects:`);
        
        projects.forEach(p => {
            const raw = p.toObject();
            console.log(`- Project: ${raw.name}, ID: ${raw.id}, Client: ${raw.client}, Phone: ${raw.clientPhone || 'MISSING'}`);
        });
        
        process.exit(0);
    } catch (err) {
        console.error('Error:', err);
        process.exit(1);
    }
}

checkProjects();
