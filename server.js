require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const cors = require('cors');
const fs = require('fs');
const models = require('./models');

const app = express();
const SERVER_PORT = process.env.PORT || 3002;
const MONGODB_URI = process.env.MONGODB_URI;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

// MongoDB Connection
mongoose.connect(MONGODB_URI)
    .then(() => console.log('✅ Connected to MongoDB'))
    .catch(err => console.error('❌ MongoDB connection error:', err));

// Mapping module names to Mongoose models
const modelMap = {
    'tasks': models.Task,
    'employees': models.Employee,
    'leads': models.Lead,
    'leaves': models.Leave,
    'payroll': models.Payroll,
    'projects': models.Project,
    'support': models.Support,
    'roles': models.Role,
    'followups': models.Followup,
    'transactions': models.Transaction
};

// ─── Authentication Logic ──────────────────────────────────────────
app.post('/api/login', async (req, res) => {
    const { email, password } = req.body;
    console.log(`Login attempt for: ${email}`);
    
    try {
        let user = null;
        let roles = [];
        let dbConnected = true;

        try {
            // 1. Check User model in MongoDB
            user = await models.User.findOne({ email, password });
            roles = await models.Role.find({});
        } catch (dbErr) {
            console.error('⚠️ MongoDB reachable error:', dbErr.message);
            dbConnected = false;
        }
        
        if (user) {
            const userRoleStr = (user.role || 'user').toLowerCase();
            console.log(`User found in DB with role: ${user.role}`);
            
            if (userRoleStr === 'admin') {
                const adminRole = roles.find(r => r.department === 'Admin');
                return res.json({ 
                    success: true, 
                    message: 'Admin login successful', 
                    role: 'admin',
                    allowedViews: adminRole ? adminRole.allowedViews : [] 
                });
            } else {
                const deptName = user.role; 
                const departmentRole = roles.find(r => r.department === deptName);
                return res.json({ 
                    success: true, 
                    message: 'User login successful', 
                    role: userRoleStr, 
                    allowedViews: departmentRole ? departmentRole.allowedViews : ['dashboard']
                });
            }
        }

        // ─── Local JSON Fallback ──────────────────────────────────────
        const usersPath = path.join(__dirname, 'users.json');
        const rolesPath = path.join(__dirname, 'roles.json');

        if (fs.existsSync(usersPath)) {
            const localUsers = JSON.parse(fs.readFileSync(usersPath, 'utf8'));
            const localUser = localUsers.find(u => u.email === email && u.password === password);

            if (localUser) {
                console.log(`✅ Local user found: ${email} (Fallback)`);
                let allowedViews = ['dashboard'];
                
                if (fs.existsSync(rolesPath)) {
                    const localRoles = JSON.parse(fs.readFileSync(rolesPath, 'utf8'));
                    const userRole = localRoles.find(r => 
                        r.department.toLowerCase() === localUser.role.toLowerCase() ||
                        (localUser.role.toLowerCase() === 'admin' && r.department === 'Admin')
                    );
                    if (userRole) allowedViews = userRole.allowedViews;
                }

                return res.json({ 
                    success: true, 
                    message: 'Local authentication successful', 
                    role: localUser.role.toLowerCase(),
                    allowedViews: allowedViews 
                });
            }
        }

        // 2. Check Employee model (Alternative fallback)
        if (dbConnected) {
            const employee = await models.Employee.findOne({ email, password: 'Pass@123' });
            if (employee) {
                console.log(`Employee found: ${employee.name} in Dept: ${employee.department}`);
                const departmentRole = roles.find(r => r.department === employee.department);
                const allowedViews = departmentRole ? departmentRole.allowedViews : ['dashboard']; 
                
                return res.json({ 
                    success: true, 
                    message: 'Employee login successful', 
                    role: 'employee', 
                    department: employee.department,
                    allowedViews: allowedViews 
                });
            }
        }

        console.log(`❌ Login failed for: ${email}`);
        res.status(401).json({ success: false, message: 'Invalid credentials or database unreachable' });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

app.post('/api/change-password', async (req, res) => {
    const { email, currentPassword, newPassword } = req.body;
    try {
        const user = await models.User.findOneAndUpdate(
            { email, password: currentPassword },
            { password: newPassword },
            { new: true }
        );
        
        if (!user) {
            return res.status(401).json({ success: false, message: 'Incorrect current password' });
        }

        res.json({ success: true, message: 'Password updated successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// ─── Generic CRUD factory ──────────────────────────────────────────
function makeId(prefix) {
    return prefix + '-' + Math.floor(Math.random() * 90000 + 10000);
}

function crudRoutes(name, prefix) {
    const Model = modelMap[name];

    // GET all
    app.get(`/api/${name}`, async (req, res) => {
        try {
            const items = await Model.find({});
            res.json(items);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    // GET single
    app.get(`/api/${name}/:id`, async (req, res) => {
        try {
            const item = await Model.findOne({ id: req.params.id });
            item ? res.json(item) : res.status(404).json({ error: 'Not found' });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    // POST create
    app.post(`/api/${name}`, async (req, res) => {
        try {
            const itemData = { ...req.body };
            if (!itemData.id) itemData.id = makeId(prefix);
            if (!itemData.createdAt) itemData.createdAt = new Date().toISOString();
            const item = await Model.create(itemData);
            res.status(201).json(item);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    // PUT update
    app.put(`/api/${name}/:id`, async (req, res) => {
        try {
            const updateData = { ...req.body };
            delete updateData._id; // prevent immutable field error
            const item = await Model.findOneAndUpdate(
                { id: req.params.id },
                { $set: updateData },
                { new: true, strict: false }
            );
            if (!item) return res.status(404).json({ error: 'Not found' });
            res.json(item);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    // DELETE
    app.delete(`/api/${name}/:id`, async (req, res) => {
        try {
            await Model.findOneAndDelete({ id: req.params.id });
            res.json({ success: true });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });
}

// ─── Register all modules ──────────────────────────────────────────
crudRoutes('tasks',      'TSK');
crudRoutes('employees',  'EMP');
crudRoutes('leads',      'LED');
crudRoutes('leaves',     'LVE');
crudRoutes('payroll',    'PAY');
crudRoutes('projects',   'PRJ');
crudRoutes('support',    'TKT');
crudRoutes('roles',      'ROL');
crudRoutes('followups',  'FOL');
crudRoutes('transactions', 'TRN');

// Special PUT for roles (to update by department)
app.put('/api/roles/department/:dept', async (req, res) => {
    try {
        const role = await models.Role.findOneAndUpdate(
            { department: req.params.dept },
            { allowedViews: req.body.allowedViews },
            { new: true, upsert: true, setDefaultsOnInsert: true }
        );
        
        if (!role.id) {
            role.id = makeId('ROL');
            await role.save();
        }
        
        res.json(role);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ─── Dashboard aggregate ───────────────────────────────────────────
app.get('/api/dashboard', async (req, res) => {
    try {
        const [tasks, employees, leads, projects, support, leaves] = await Promise.all([
            models.Task.find({}),
            models.Employee.find({}),
            models.Lead.find({}),
            models.Project.find({}),
            models.Support.find({}),
            models.Leave.find({})
        ]);

        res.json({
            totalTasks:       tasks.length,
            completedTasks:   tasks.filter(t => t.status === 'completed').length,
            inProgressTasks:  tasks.filter(t => t.status === 'in-progress').length,
            pendingTasks:     tasks.filter(t => t.status === 'pending' || !t.status).length,
            totalEmployees:   employees.length,
            activeEmployees:  employees.filter(e => e.status === 'active').length,
            totalLeads:       leads.length,
            wonLeads:         leads.filter(l => l.status === 'won').length,
            totalProjects:    projects.length,
            activeProjects:   projects.filter(p => p.status === 'in-progress').length,
            openTickets:      support.filter(s => s.status === 'open').length,
            pendingLeaves:    leaves.filter(l => l.status === 'pending').length,
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.listen(SERVER_PORT, () => {
    console.log(`✅ CRM Backend with MongoDB running at http://localhost:${SERVER_PORT}`);
});
