const mongoose = require('mongoose');

const leadSchema = new mongoose.Schema({
    id: { type: String, required: true, unique: true },
    name: String,
    email: String,
    address: String,
    phone: String,
    source: String,
    requirementKw: String,
    assignee: String,
    status: { type: String, default: 'new' },
    lastContact: Date,
    notes: String,
    date: String,
    createdAt: { type: Date, default: Date.now }
});

const employeeSchema = new mongoose.Schema({
    id: { type: String, required: true, unique: true },
    name: String,
    email: { type: String, required: true, unique: true },
    phone: String,
    department: String,
    designation: String,
    joinDate: Date,
    status: { type: String, default: 'active' },
    salary: Number
});

const userSchema = new mongoose.Schema({
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, default: 'user' }
});

const taskSchema = new mongoose.Schema({
    id: { type: String, required: true, unique: true },
    title: String,
    description: String,
    assignedTo: String,
    dueDate: Date,
    status: { type: String, default: 'pending' },
    priority: String,
    createdAt: { type: Date, default: Date.now }
});

const projectSchema = new mongoose.Schema({
    id: { type: String, required: true, unique: true },
    name: String,
    client: String,
    department: String,
    city: String,
    state: String,
    status: { type: String, default: 'planning' },
    start: String,
    end: String,
    kw: Number,
    projectType: String,
    budget: mongoose.Schema.Types.Mixed,
    description: String,
    lead: String,
    clientPhone: String,
    statusHistory: Array,
    createdAt: { type: Date, default: Date.now }
});

const leaveSchema = new mongoose.Schema({
    id: { type: String, required: true, unique: true },
    employeeId: String,
    type: String,
    startDate: Date,
    endDate: Date,
    reason: String,
    status: { type: String, default: 'pending' }
});

const payrollSchema = new mongoose.Schema({
    id: { type: String, required: true, unique: true },
    employeeId: String,
    month: String,
    year: Number,
    basic: Number,
    allowances: Number,
    deductions: Number,
    netPay: Number,
    status: { type: String, default: 'pending' }
});

const supportSchema = new mongoose.Schema({
    id: { type: String, required: true, unique: true },
    subject: String,
    customerName: String,
    description: String,
    priority: String,
    status: { type: String, default: 'open' },
    createdAt: { type: Date, default: Date.now }
});

const roleSchema = new mongoose.Schema({
    id: { type: String },
    department: { type: String, required: true, unique: true },
    allowedViews: [String]
});

const followupSchema = new mongoose.Schema({
    id: { type: String, required: true, unique: true },
    leadId: String,
    date: String, // Storing as string YYYY-MM-DD for simpler sync with UI
    time: String,
    type: String,
    priority: { type: String, default: 'medium' },
    notes: String,
    status: { type: String, default: 'pending' },
    rescheduledCount: { type: Number, default: 0 },
    updatedAt: { type: Date, default: Date.now },
    history: [{
        oldDate: String,
        oldTime: String,
        newDate: String,
        newTime: String,
        reason: String,
        updatedAt: { type: Date, default: Date.now }
    }]
});

const transactionSchema = new mongoose.Schema({
    id: { type: String, required: true, unique: true },
    projectId: { type: String, required: true },
    amount: Number,
    date: String,
    paymentMethod: { type: String, default: 'Cash' },
    referenceNumber: String,
    notes: String,
    createdAt: { type: Date, default: Date.now }
}, { strict: true });

module.exports = {
    Lead: mongoose.model('Lead', leadSchema),
    Employee: mongoose.model('Employee', employeeSchema),
    User: mongoose.model('User', userSchema),
    Task: mongoose.model('Task', taskSchema),
    Project: mongoose.model('Project', projectSchema),
    Leave: mongoose.model('Leave', leaveSchema),
    Payroll: mongoose.model('Payroll', payrollSchema),
    Support: mongoose.model('Support', supportSchema),
    Role: mongoose.model('Role', roleSchema),
    Followup: mongoose.model('Followup', followupSchema),
    Transaction: mongoose.model('Transaction', transactionSchema)
};
