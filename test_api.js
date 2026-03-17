const fetch = require('node-fetch');

async function testApi() {
    const data = {
        projectId: "TEST-PRJ-API",
        amount: 888,
        date: "2023-11-01",
        paymentMethod: "UPI",
        referenceNumber: "API-TEST-REF-999",
        notes: "Testing via script"
    };

    try {
        const res = await fetch('http://localhost:3002/api/transactions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        
        const result = await res.json();
        console.log('Result from server:', result);
        
        if (result.referenceNumber === "API-TEST-REF-999") {
            console.log('✅ TEST PASSED: Reference number returned by server');
        } else {
            console.log('❌ TEST FAILED: Reference number MISSING in server response');
        }
    } catch (err) {
        console.error('Error:', err.message);
    }
}

testApi();
