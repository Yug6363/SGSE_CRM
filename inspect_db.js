const mongoose = require('mongoose');
require('dotenv').config();
const models = require('./models');

const MONGODB_URI = process.env.MONGODB_URI;

async function checkData() {
    try {
        await mongoose.connect(MONGODB_URI);
        console.log('Connected to MongoDB');
        
        const transactions = await models.Transaction.find({});
        console.log(`Found ${transactions.length} transactions:`);
        
        transactions.forEach(t => {
            const raw = t.toObject();
            if (raw.paymentMethod === 'UPI' || raw.paymentMethod === 'Cheque') {
                console.log('--- UPI/Cheque ---');
                console.log(JSON.stringify(raw, null, 2));
            }
        });
        
        process.exit(0);
    } catch (err) {
        console.error('Error:', err);
        process.exit(1);
    }
}

checkData();
