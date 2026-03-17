const mongoose = require('mongoose');
require('dotenv').config();
const models = require('./models');

const MONGODB_URI = process.env.MONGODB_URI;

async function testInsert() {
    try {
        await mongoose.connect(MONGODB_URI);
        console.log('Connected to MongoDB');
        
        const testData = {
            id: 'TEST-' + Date.now(),
            projectId: 'PRJ-DEBUG',
            amount: 500,
            date: '2023-11-01',
            paymentMethod: 'UPI',
            referenceNumber: 'MANUAL-TEST-UTR-123',
            notes: 'Manual insert test'
        };
        
        console.log('Inserting:', testData);
        const item = await models.Transaction.create(testData);
        console.log('Created Model Keys:', Object.keys(item.toObject()));
        console.log('Created Reference Number:', item.referenceNumber);
        
        const found = await models.Transaction.findOne({ id: testData.id });
        console.log('Found in DB Keys:', Object.keys(found.toObject()));
        console.log('Found Reference Number:', found.referenceNumber);
        
        if (found.referenceNumber === testData.referenceNumber) {
            console.log('✅ SUCCESS: Mongoose saved and retrieved referenceNumber');
        } else {
            console.log('❌ FAILURE: referenceNumber was NOT saved or retrieved correctly');
        }
        
        process.exit(0);
    } catch (err) {
        console.error('Error:', err);
        process.exit(1);
    }
}

testInsert();
