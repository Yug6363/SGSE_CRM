// --- Global Scoped Functions (available early) ---
function formatDate(dateStr) {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}
window.formatDate = formatDate;

// --- Helper for loading states ---
function setBtnLoading(btn, isLoading, loadingText = 'Processing...') {
    if (!btn || !btn.classList) return;
    if (isLoading) {
        btn.classList.add('btn-loading');
        btn.disabled = true;
        btn.dataset.originalContent = btn.innerHTML;
        btn.innerHTML = `<i class="ri-loader-4-line ri-spin"></i> ${loadingText}`;
    } else {
        btn.classList.remove('btn-loading');
        btn.disabled = false;
        if (btn.dataset.originalContent) {
            btn.innerHTML = btn.dataset.originalContent;
        }
    }
}
window.setBtnLoading = setBtnLoading;

window.updateLeadStatus = async (id, status) => {
    if (status === 'won') {
        const modal = document.getElementById('leadToProjectModal');
        if (modal) {
            document.getElementById('convertLeadId').value = id;
            document.getElementById('convertProjectStart').value = '';
            document.getElementById('convertProjectEnd').value = '';
            document.getElementById('convertProjectNotes').value = '';
            modal.style.display = 'flex';
        }
        return;
    }

    try {
        const res = await fetch(`http://localhost:3002/api/leads/${id}`);
        const lead = await res.json();
        lead.status = status;
        
        await fetch(`http://localhost:3002/api/leads/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(lead)
        });
        
        if (typeof loadLeads === 'function') loadLeads();
        if (typeof refreshDashboardData === 'function') refreshDashboardData();
    } catch (e) {
        console.error('Error updating status:', e);
    }
};

window.scheduleLeadFollowup = function(leadId) {
    // First reset form
    const form = document.getElementById('followupForm');
    if (form) form.reset();
    const idEl = document.getElementById('followupId');
    if (idEl) idEl.value = '';
    const rescheduleSection = document.getElementById('rescheduleReasonSection');
    if (rescheduleSection) rescheduleSection.style.display = 'none';
    const historySection = document.getElementById('followupHistorySection');
    if (historySection) historySection.style.display = 'none';

    // Populate leads dropdown then pre-select this lead
    const select = document.getElementById('followupLeadId');
    if (select && window.allLeads && window.allLeads.length) {
        select.innerHTML = '<option value="">Choose a lead to follow up with...</option>' +
            window.allLeads.map(l => `<option value="${l.id}">${l.name} (${l.phone || 'No Phone'})</option>`).join('');
        select.value = leadId;
    }

    // Update modal heading
    const title = document.getElementById('followupModalTitle');
    if (title) title.innerHTML = '<i class="ri-phone-line"></i> Schedule Follow-Up';
    const saveBtn = document.getElementById('saveFollowupBtn');
    if (saveBtn) saveBtn.innerHTML = '<i class="ri-check-line"></i> Schedule Follow-Up';

    // Open modal
    const modal = document.getElementById('followupModal');
    if (modal) modal.style.display = 'flex';
};


window.deleteLead = async (id) => {
    if (!confirm('Are you sure you want to delete this lead?')) return;
    try {
        const res = await fetch(`http://localhost:3002/api/leads/${id}`, { method: 'DELETE' });
        if (res.ok) {
            if (typeof loadLeads === 'function') loadLeads();
            if (typeof refreshDashboardData === 'function') refreshDashboardData();
        }
    } catch (e) {
        alert('Error deleting lead');
    }
};

document.addEventListener('DOMContentLoaded', () => {
    const tabs = document.querySelectorAll('.tab');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const container = tab.closest('.bi-tabs, .reports-tabs, .manual-tabs-header');
            if (container) {
                container.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
                tab.classList.add('active');

                // If it's a dashboard tab
                const dashTab = tab.getAttribute('data-dash-tab');
                if (dashTab) {
                    const panes = document.querySelectorAll('.dash-tab-pane');
                    panes.forEach(p => p.classList.remove('active'));
                    const targetPane = document.getElementById(`dash-${dashTab}`);
                    if (targetPane) targetPane.classList.add('active');
                }
            }
        });
    });

    // Initial Dashboard Load
    window.refreshDashboardData = refreshDashboardData;
    refreshDashboardData();

    // --- Role-Based Access Control (RBAC) ---
    const userRole = sessionStorage.getItem('userRole') || 'user';
    const allowedViewsRaw = sessionStorage.getItem('allowedViews');
    let allowedViews = allowedViewsRaw ? JSON.parse(allowedViewsRaw) : ['dashboard'];
    
    // Admin has access to everything
    if (userRole !== 'admin') {
        const allProtectableViews = ['tasks', 'taskPerformance', 'leads', 'projects', 'finance', 'support', 'dailyAttendance', 'manualAttendance', 'attendanceReports', 'payroll', 'leave', 'employees', 'addEmployee', 'teamAccess'];
        
        // Determine which views are restricted (all protectable minus allowed)
        const restrictedViews = allProtectableViews.filter(v => !allowedViews.includes(v));

        // Hide restricted navigation items
        document.querySelectorAll('.nav-item').forEach(item => {
            const view = item.getAttribute('data-view');
            if (restrictedViews.includes(view)) {
                // Hide the parent menu item if it's the only one, or hide the sub-item
                const parentLi = item.closest('.has-submenu');
                if (parentLi) {
                    const allSubItems = Array.from(parentLi.querySelectorAll('.nav-item')).map(i => i.getAttribute('data-view'));
                    if (allSubItems.every(v => restrictedViews.includes(v))) {
                        parentLi.style.display = 'none';
                    } else {
                        item.style.display = 'none';
                    }
                } else {
                    item.style.display = 'none';
                }
            }
        });

        // Hide Create Task button in header if tasks is not allowed
        if (!allowedViews.includes('tasks')) {
            const btnCreateTask = document.querySelector('.btn-create-task');
            if (btnCreateTask) btnCreateTask.style.display = 'none';
        }
    }

    // Sidebar submenu toggling (simple version)
    const menuItems = document.querySelectorAll('.has-submenu > a');
    menuItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const parent = item.parentElement;
            parent.classList.toggle('open');
            const chevron = item.querySelector('.chevron');
            if (chevron) {
                chevron.classList.toggle('ri-arrow-down-s-line');
                chevron.classList.toggle('ri-arrow-up-s-line');
            }
        });
    });

    // Sidebar collapse logic
    const collapseBtn = document.querySelector('.collapse-btn');
    const sidebar = document.querySelector('.sidebar');
    if (collapseBtn && sidebar) {
        collapseBtn.addEventListener('click', () => {
            sidebar.classList.toggle('collapsed');
            const icon = collapseBtn.querySelector('i');
            if (sidebar.classList.contains('collapsed')) {
                icon.className = 'ri-arrow-right-s-line';
            } else {
                icon.className = 'ri-arrow-left-s-line';
            }
        });
    }

    // Responsive sidebar toggle
    const closeSidebar = document.querySelector('.close-sidebar');
    if (closeSidebar) {
        closeSidebar.addEventListener('click', () => {
            sidebar.style.left = '-260px';
        });
    }

    // User Profile Dropdown Toggle
    const userProfileTrigger = document.getElementById('userProfileTrigger');
    if (userProfileTrigger) {
        userProfileTrigger.addEventListener('click', (e) => {
            e.stopPropagation();
            userProfileTrigger.classList.toggle('active');
        });
    }

    // Close dropdown on outside click
    document.addEventListener('click', (e) => {
        if (userProfileTrigger && userProfileTrigger.classList.contains('active')) {
            if (!userProfileTrigger.contains(e.target)) {
                userProfileTrigger.classList.remove('active');
            }
        }
    });

    // Handle logout click
    const logoutBtn = document.querySelector('.dropdown-item.logout');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            alert('Signing out...');
        });
    }

    // Initial month setup
    const monthInput = document.getElementById('payrollMonthYear');
    if (monthInput) {
        const now = new Date();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        monthInput.value = `${now.getFullYear()}-${month}`;
    }

    // ---------------------------------------------------
    //  TEAM ACCESS CONTROL
    // ---------------------------------------------------
    
    // Define the full list of selectable modules (matching data-view attributes)
    const availableModules = [
        { id: 'dashboard', name: 'Dashboard' },
        { id: 'tasks', name: 'Tasks' },
        { id: 'taskPerformance', name: 'Task Performance' },
        { id: 'leads', name: 'Leads' },
        { id: 'projects', name: 'Projects' },
        { id: 'finance', name: 'Finance' },
        { id: 'support', name: 'Support' },
        { id: 'dailyAttendance', name: 'Daily Attendance' },
        { id: 'manualAttendance', name: 'Manual Attendance' },
        { id: 'attendanceReports', name: 'Attendance Reports' },
        { id: 'payroll', name: 'Payroll' },
        { id: 'leave', name: 'Leave' },
        { id: 'employees', name: 'Employees' }
    ];

    async function loadTeamAccess() {
        try {
            const res = await fetch('http://localhost:3002/api/roles');
            const roles = await res.json();
            renderTeamAccessTable(roles);
        } catch (e) {
            console.error('Error loading roles:', e);
            document.querySelector('#teamAccessTable tbody').innerHTML = '<tr><td colspan="2" style="text-align:center; padding: 20px; color:red;">Error loading roles.</td></tr>';
        }
    }

    function renderTeamAccessTable(roles) {
        const tbody = document.querySelector('#teamAccessTable tbody');
        if (!tbody) return;

        // Ensure Admin role is always visible, though we won't let them disable Dashboard
        const departments = ['Admin', 'Sales', 'Fabrication', 'Installation', 'MSEB Documentation', 'Net Metering', 'Maintenance'];
        
        // Merge fetched roles with default departments if missing
        const fullRolesList = departments.map(dept => {
            const existing = roles.find(r => r.department === dept);
            return existing || { department: dept, allowedViews: ['dashboard'] }; // default access
        });

        tbody.innerHTML = fullRolesList.map(role => {
            const isSuperAdmin = role.department === 'Admin';
            
            const checkboxes = availableModules.map(mod => {
                const isChecked = role.allowedViews.includes(mod.id);
                // Dashboard is always required, Admin has everything required
                const isDisabled = mod.id === 'dashboard' || isSuperAdmin;
                
                return `
                    <label style="display:inline-flex; align-items:center; margin-right:15px; margin-bottom:10px; cursor:${isDisabled ? 'not-allowed' : 'pointer'}">
                        <input type="checkbox" 
                               class="role-cb-${role.department.replace(/\s+/g, '')}" 
                               value="${mod.id}" 
                               ${isChecked || isSuperAdmin ? 'checked' : ''} 
                               ${isDisabled ? 'disabled' : ''}
                               style="margin-right:5px; transform:scale(1.2);">
                        ${mod.name}
                    </label>
                `;
            }).join('');

            return `
                <tr>
                    <td style="font-weight:600; font-size:15px;">
                        <div style="display:flex; align-items:center; gap:10px;">
                            <div style="width:30px; height:30px; border-radius:50%; background:#f3e8ff; color:#9333ea; display:flex; align-items:center; justify-content:center; font-weight:700; font-size:12px;">
                                ${role.department.substring(0, 2).toUpperCase()}
                            </div>
                            ${role.department}
                        </div>
                    </td>
                    <td>
                        <div style="display:flex; flex-wrap:wrap; padding: 10px 0;">
                            ${checkboxes}
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    }

    const btnSaveTeamAccess = document.getElementById('btnSaveTeamAccess');
    if (btnSaveTeamAccess) {
        btnSaveTeamAccess.addEventListener('click', async () => {
            const btn = btnSaveTeamAccess;
            setBtnLoading(btn, true, 'Saving...');

            const departments = ['Admin', 'Sales', 'Fabrication', 'Installation', 'MSEB Documentation', 'Net Metering', 'Maintenance'];
            
            try {
                // Save each department
                for (const dept of departments) {
                    // Skip Admin saving since it's hardcoded to everything on the backend logic anyway, but good to save if needed
                    const safeDeptClass = dept.replace(/\s+/g, '');
                    const checkboxes = document.querySelectorAll(`.role-cb-${safeDeptClass}`);
                    
                    if (checkboxes.length === 0) continue; // Table not rendered yet
                    
                    const allowedViews = Array.from(checkboxes)
                                              .filter(cb => cb.checked || cb.disabled) // include disabled checked ones (like dashboard)
                                              .map(cb => cb.value);
                                              
                    // Add dashboard explicitly just in case
                    if (!allowedViews.includes('dashboard')) allowedViews.push('dashboard');

                    await fetch(`http://localhost:3002/api/roles/department/${encodeURIComponent(dept)}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ allowedViews })
                    });
                }
                
                alert('Team Access Permissions saved successfully!');
                
                // If the user changed their own department permissions, advise reload
                const currentUserDept = sessionStorage.getItem('userRole'); // Remember we stored roles as lowercase admin/sales from users.json, but employees.json has capitalized. 
                // For safety:
                alert('If you changed permissions that affect your current session, you should log out and log back in.');
            } catch (e) {
                console.error('Error saving team access:', e);
                alert('Error saving permissions. Check console for details.');
            } finally {
                setBtnLoading(btn, false);
            }
        });
    }

    // View Switching Logic
    const views = document.querySelectorAll('.view');
    const pageTitle = document.getElementById('pageTitle');
    const navItems = document.querySelectorAll('.nav-item');

    window.showView = (viewId) => {
        const viewName = viewId.replace('View', '');
        
        // --- Access Protection ---
        const userRoleLocal = sessionStorage.getItem('userRole') || 'user';
        const viewsRaw = sessionStorage.getItem('allowedViews');
        const allowed = viewsRaw ? JSON.parse(viewsRaw) : ['dashboard'];
        const allProtectable = ['tasks', 'taskPerformance', 'leads', 'projects', 'projectPerformance', 'finance', 'financeAnalytics', 'support', 'dailyAttendance', 'manualAttendance', 'attendanceReports', 'payroll', 'leave', 'employees', 'addEmployee', 'teamAccess'];
        
        // Specialized view (Finance) inherits project permissions
        const permissionCheckName = viewName === 'projectFinance' ? 'projects' : viewName;

        if (userRoleLocal !== 'admin' && allProtectable.includes(permissionCheckName) && !allowed.includes(permissionCheckName)) {
            alert('Access Denied: You do not have permission to view this section.');
            return;
        }

        // Update active state of nav
        navItems.forEach(i => i.classList.remove('active'));
        const activeNav = document.querySelector(`.nav-item[data-view="${permissionCheckName}"]`);
        if (activeNav) activeNav.classList.add('active');

        // Switch views
        views.forEach(v => v.classList.remove('active'));
        const targetView = document.getElementById(viewId.endsWith('View') ? viewId : `${viewId}View`);
        if (targetView) {
            targetView.classList.add('active');
            
            // Trigger view-specific loads
            if (viewName === 'dashboard') refreshDashboardData();
            else if (viewName === 'employees') loadEmployees();
            else if (viewName === 'leads') loadLeads();
            else if (viewName === 'projects') loadProjects();
            else if (viewName === 'projectPerformance') loadProjectPerformance();
            else if (viewName === 'projectFinance' && currentFinanceProjectId) renderTransactions(currentFinanceProjectId);
            else if (viewName === 'leave') loadLeaves();
            else if (viewName === 'payroll') loadPayroll();
            else if (viewName === 'support') loadTickets();
            else if (viewName === 'tasks') loadTasks();
            else if (viewName === 'taskPerformance') loadTaskPerformance();
            else if (viewName === 'teamAccess') loadTeamAccess();
            else if (viewName === 'finance') {
                if (window.renderFinanceView) window.renderFinanceView();
            }
            else if (viewName === 'financeAnalytics') {
                if (window.loadFinanceAnalytics) window.loadFinanceAnalytics();
            }
            
            if (['tasks', 'projects', 'payroll', 'support', 'leads'].includes(viewName)) {
                populateAllEmployeeDropdowns();
            }
        }

        if (pageTitle) {
            pageTitle.textContent = viewName.charAt(0).toUpperCase() + viewName.slice(1).replace(/([A-Z])/g, ' $1');
        }
    };

    navItems.forEach(item => {
        item.addEventListener('click', () => {
            const viewName = item.getAttribute('data-view');
            if (viewName) showView(`${viewName}View`);
        });
    });

    // Add Leads Header Navigation Button
    const addLeadsNavBtn = document.querySelector('.btn-add-leads-nav');
    if (addLeadsNavBtn) {
        addLeadsNavBtn.addEventListener('click', () => {
            const leadsNavItem = document.querySelector('.nav-item[data-view="leads"]');
            if (leadsNavItem) {
                leadsNavItem.click();
            }
        });
    }

    // ---------------------------------------------------
    //  GENERIC MODULE HELPER
    // ---------------------------------------------------
    
    function setupModuleModal(modalId, openBtnId, closeBtnId, cancelBtnId) {
        const modal = document.getElementById(modalId);
        const openBtn = document.getElementById(openBtnId);
        const closeBtn = document.getElementById(closeBtnId);
        const cancelBtn = document.getElementById(cancelBtnId);

        if (openBtn && modal) {
            openBtn.addEventListener('click', () => {
                modal.style.display = 'flex';
                // Reset form if it exists
                const form = modal.querySelector('form');
                if (form) form.reset();
                const idField = modal.querySelector('input[type="hidden"]');
                if (idField) idField.value = '';
            });
        }

        const hideModal = () => { if (modal) modal.style.display = 'none'; };
        if (closeBtn) closeBtn.addEventListener('click', hideModal);
        if (cancelBtn) cancelBtn.addEventListener('click', hideModal);
        if (modal) {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) hideModal();
            });
        }
        return hideModal;
    }

    // ---------------------------------------------------
    //  CHANGE PASSWORD LOGIC
    // ---------------------------------------------------
    const changePasswordModal = document.getElementById('changePasswordModal');
    const changePasswordDropdownBtn = document.getElementById('changePasswordDropdownBtn');
    const changePasswordSidebarBtn = document.getElementById('changePasswordSidebarBtn');
    const closeChangePasswordModal = document.getElementById('closeChangePasswordModal');
    const cancelChangePasswordModal = document.getElementById('cancelChangePasswordModal');
    const changePasswordForm = document.getElementById('changePasswordForm');

    const openChangePasswordModal = (e) => {
        e.preventDefault();
        changePasswordModal.style.display = 'flex';
        // Close profile dropdown if it was opened from there
        const profileDropdown = document.getElementById('profileDropdown');
        if (profileDropdown) profileDropdown.classList.remove('active');
    };

    if (changePasswordDropdownBtn) changePasswordDropdownBtn.addEventListener('click', openChangePasswordModal);
    if (changePasswordSidebarBtn) changePasswordSidebarBtn.addEventListener('click', openChangePasswordModal);

    const hideChangePasswordModal = () => {
        changePasswordModal.style.display = 'none';
        changePasswordForm.reset();
    };

    if (closeChangePasswordModal) closeChangePasswordModal.addEventListener('click', hideChangePasswordModal);
    if (cancelChangePasswordModal) cancelChangePasswordModal.addEventListener('click', hideChangePasswordModal);
    if (changePasswordModal) {
        changePasswordModal.addEventListener('click', (e) => {
            if (e.target === changePasswordModal) hideChangePasswordModal();
        });
    }

    if (changePasswordForm) {
        changePasswordForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const currentPassword = document.getElementById('currentPassword').value;
            const newPassword = document.getElementById('newPassword').value;
            const confirmPassword = document.getElementById('confirmPassword').value;
            
            if (newPassword !== confirmPassword) {
                alert('New password and confirmation do not match.');
                return;
            }
            
            const userEmail = sessionStorage.getItem('userEmail') || 'admin@smartgrid.com';

            try {
                const submitBtn = document.getElementById('submitChangePasswordBtn');
                setBtnLoading(submitBtn, true, 'Processing...');

const res = await fetch('http://localhost:3002/api/change-password', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({ email: userEmail, currentPassword, newPassword })
});

const data = await res.json();

if (res.ok && data.success) {
alert('Password changed successfully! Please log in again.');
sessionStorage.removeItem('isLoggedIn');
window.location.href = 'login.html';
} else {
alert(data.message || 'Failed to change password. Please check your current password.');
}
} catch (err) {
console.error('Change password error:', err);
alert('Connection error. Is the server running?');
} finally {
const submitBtn = document.getElementById('submitChangePasswordBtn');
setBtnLoading(submitBtn, false);
}
        });
    }

    // --- Dynamic Employee Linking ---
    async function populateAllEmployeeDropdowns() {
        try {
            const res = await fetch('http://localhost:3002/api/employees');
            const employees = await res.json();
            allEmployees = employees;
            
            const populate = (ids, includeAll = false, placeholder = 'Select Employee...') => {
                ids.forEach(id => {
                    const el = document.getElementById(id);
                    if (!el) return;
                    
                    const currentValue = el.value;
                    el.innerHTML = includeAll ? `<option value="">All Employees</option>` : `<option value="">${placeholder}</option>`;
                    
                    employees.forEach(emp => {
                        const opt = document.createElement('option');
                        opt.value = emp.name; // Using name for consistency with existing filter logic
                        opt.textContent = `${emp.name} (${emp.department})`;
                        el.appendChild(opt);
                    });
                    
                    // Restore value if still valid
                    if (currentValue) el.value = currentValue;
                });
            };

            // Populate Filter Dropdowns
            populate(['taskEmpFilter'], true);
            
            // Populate Entry Dropdowns (Placeholder customized per module)
            populate(['payrollEmpSelect'], false, 'Select Employee...');
            populate(['projectLead'], false, 'Select Team Lead...');
            populate(['ticketSubmitter'], false, 'Select Submitter...');
            populate(['ticketAssignee'], false, 'Select Agent...');
            
            // Special case for Lead Assignee
            const leadAssigneeSelect = document.getElementById('leadAssignee');
            if (leadAssigneeSelect) {
                const current = leadAssigneeSelect.value;
                leadAssigneeSelect.innerHTML = '<option value="">Select employees to assign...</option>' + 
                    employees.map(emp => `<option value="${emp.id}">${emp.name} (${emp.department})</option>`).join('') +
                    '<option value="manual">-- Manual Entry --</option>';
                if (current) leadAssigneeSelect.value = current;
            }

            // Populate Lead Assignee Filter
            const leadAssigneeFilter = document.getElementById('leadAssigneeFilter');
            if (leadAssigneeFilter) {
                const current = leadAssigneeFilter.value;
                leadAssigneeFilter.innerHTML = '<option value="">All Owners</option>' + 
                    employees.map(emp => `<option value="${emp.id}">${emp.name}</option>`).join('');
                if (current) leadAssigneeFilter.value = current;
            }

        } catch (e) {
            console.error('Error populating employee dropdowns:', e);
        }
    }

    // Call on load
    populateAllEmployeeDropdowns();

    async function loadTasks() {
        try {
            const res = await fetch('http://localhost:3002/api/tasks');
            let tasks = await res.json();
            
            // Get current filter values
            const statusFilter = document.getElementById('taskStatusFilter')?.value;
            const priorityFilter = document.getElementById('taskPriorityFilter')?.value;
            const deptFilter = document.getElementById('taskDeptFilter')?.value;
            const empFilter = document.getElementById('taskEmpFilter')?.value;
            const searchQuery = document.getElementById('taskSearchInput')?.value.toLowerCase();
            
            // Filter tasks
            if (statusFilter && statusFilter !== 'All Status') {
                tasks = tasks.filter(t => (t.status || 'pending').toLowerCase() === statusFilter.toLowerCase());
            }
            if (priorityFilter && priorityFilter !== 'All Priority') {
                tasks = tasks.filter(t => (t.priority || 'medium').toLowerCase() === priorityFilter.toLowerCase());
            }
            if (deptFilter && deptFilter !== 'All Departments') {
                tasks = tasks.filter(t => t.department?.toLowerCase() === deptFilter.toLowerCase());
            }
            if (empFilter && empFilter !== 'All Employees') {
                tasks = tasks.filter(t => (t.assignedEmployees || []).some(e => e.name === empFilter));
            }
            if (searchQuery) {
                tasks = tasks.filter(t => 
                    (t.title && t.title.toLowerCase().includes(searchQuery)) || 
                    (t.description && t.description.toLowerCase().includes(searchQuery)) ||
                    (t.id && t.id.toLowerCase().includes(searchQuery))
                );
            }

            // Sort tasks
            const sortBy = document.getElementById('taskSortBy')?.value || 'createdDate-desc';
            const [sortField, sortDir] = sortBy.split('-');
            const getVal = (t, f) => {
                if (f === 'createdDate') return t.createdAt || t.createdDate || '';
                if (f === 'team') return (t.assignedEmployees?.[0]?.name || '').toLowerCase();
                return (t[f] ?? '').toString().toLowerCase();
            };
            tasks = [...tasks].sort((a, b) => {
                let va = getVal(a, sortField), vb = getVal(b, sortField);
                if (sortField === 'endDate' || sortField === 'createdDate') {
                    va = new Date(va || 0).getTime();
                    vb = new Date(vb || 0).getTime();
                }
                const cmp = va < vb ? -1 : va > vb ? 1 : 0;
                return sortDir === 'desc' ? -cmp : cmp;
            });

            renderTasksTable(tasks);
            updateTaskMiniStats(tasks);
        } catch (e) {
            console.error('Error loading tasks:', e);
        }
    }

    // Add Filter Listeners
    ['taskStatusFilter', 'taskPriorityFilter', 'taskDeptFilter', 'taskEmpFilter', 'taskSortBy'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('change', loadTasks);
    });

    const taskSearchInput = document.getElementById('taskSearchInput');
    if (taskSearchInput) {
        taskSearchInput.addEventListener('input', loadTasks);
    }

    // ---------------------------------------------------
    //  EMPLOYEE MANAGEMENT
    // ---------------------------------------------------
    
    const hideEmpModal = setupModuleModal('employeeModal', 'openAddEmployeeModal', 'closeEmpModal', 'cancelEmpModal');
    
    async function loadEmployees() {
        try {
            const res = await fetch('http://localhost:3002/api/employees');
            const data = await res.json();
            renderEmployeeTable(data);
        } catch (e) {
            console.error('Error loading employees:', e);
        }
    }

    function renderEmployeeTable(employees) {
        const tbody = document.getElementById('empTableBody');
        if (!tbody) return;

        if (employees.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:20px;">No employees found</td></tr>';
            return;
        }

        tbody.innerHTML = employees.map((emp, i) => `
            <tr>
                <td>${i + 1}</td>
                <td>
                    <div style="display:flex; align-items:center; gap:10px;">
                        <div style="width:30px; height:30px; border-radius:50%; background:#eef2ff; color:#4f46e5; display:flex; align-items:center; justify-content:center; font-weight:700; font-size:12px;">${emp.name[0].toUpperCase()}</div>
                        <span style="font-weight:600;">${emp.name}</span>
                    </div>
                </td>
                <td>${emp.department || 'N/A'}</td>
                <td>${emp.role || 'N/A'}</td>
                <td>${emp.phone || 'N/A'}</td>
                <td>${emp.email || 'N/A'}</td>
                <td><span class="badge ${emp.status}">${emp.status}</span></td>
                <td>
                    <div style="display:flex; gap:5px;">
                        <button class="tbl-btn edit" onclick="editEmployee('${emp.id}')"><i class="ri-edit-line"></i></button>
                        <button class="tbl-btn delete" onclick="deleteEmployee('${emp.id}')"><i class="ri-delete-bin-line"></i></button>
                    </div>
                </td>
            </tr>
        `).join('');
    }

    // --- Employee Management Expansion ---
    window.handleNewEmpFile = (input, dropZoneId) => {
        const dropZone = document.getElementById(dropZoneId);
        if (input.files && input.files[0]) {
            dropZone.classList.add('success');
            const span = dropZone.querySelector('span');
            if (span) span.textContent = input.files[0].name;
            const icon = dropZone.querySelector('i');
            if (icon) icon.className = 'ri-checkbox-circle-line';
        }
    };

    const btnAddEmployeeNav = document.getElementById('btnAddEmployeeNav');
    if (btnAddEmployeeNav) {
        btnAddEmployeeNav.addEventListener('click', () => {
            const addEmpLink = document.getElementById('addEmployeeSidebarBtn');
            if (addEmpLink) {
                addEmpLink.closest('.nav-item').click();
            }
        });
    }

    const btnSaveNewEmployee = document.getElementById('btnSaveNewEmployee');
    if (btnSaveNewEmployee) {
        btnSaveNewEmployee.addEventListener('click', async () => {
            const form = document.getElementById('addEmployeeForm');
            if (!form.checkValidity()) {
                form.reportValidity();
                return;
            }

            const empData = {
                name: document.getElementById('newEmpName').value,
                email: document.getElementById('newEmpEmail').value,
                phone: document.getElementById('newEmpPhone').value,
                address: document.getElementById('newEmpAddress').value,
                role: document.getElementById('newEmpRole').value,
                department: document.getElementById('newEmpDept').value,
                joinDate: document.getElementById('newEmpJoinDate').value,
                salary: document.getElementById('newEmpSalary').value,
                aadhar: document.getElementById('newEmpAadhar').value,
                pan: document.getElementById('newEmpPan').value,
                status: 'active'
            };

            try {
                setBtnLoading(btnSaveNewEmployee, true, 'Adding...');
const res = await fetch('http://localhost:3002/api/employees', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify(empData)
});

if (res.ok) {
alert('Employee added successfully!');
form.reset();
// Reset custom drop zones
document.querySelectorAll('.file-drop-zone').forEach(zone => {
zone.classList.remove('success');
const span = zone.querySelector('span');
if (span) {
if (zone.id === 'dropAadhar') span.textContent = 'Aadhar Card';
if (zone.id === 'dropPan') span.textContent = 'PAN Card';
if (zone.id === 'dropEdu') span.textContent = 'Education';
if (zone.id === 'dropExp') span.textContent = 'Resume/CV';
}
const icon = zone.querySelector('i');
if (icon) icon.className = 'ri-upload-cloud-2-line';
});
// Switch back to employees list
const allEmpLink = document.querySelector('.nav-item[data-view="employees"]');
if (allEmpLink) allEmpLink.click();

// Refresh all dropdowns
populateAllEmployeeDropdowns();
} else {
alert('Error saving employee.');
}
} catch (e) {
console.error('Error saving employee:', e);
alert('Connection error.');
} finally {
setBtnLoading(btnSaveNewEmployee, false);
}
        });
    }

    const saveEmpBtn = document.getElementById('saveEmpBtn');
    if (saveEmpBtn) {
        saveEmpBtn.addEventListener('click', async () => {
            const empData = {
                id: document.getElementById('empId').value || 'EMP-' + Date.now(),
                name: document.getElementById('empName').value,
                email: document.getElementById('empEmail').value,
                phone: document.getElementById('empPhone').value,
                department: document.getElementById('empDept').value,
                role: document.getElementById('empRole').value,
                joinDate: document.getElementById('empJoinDate').value,
                status: document.getElementById('empStatus').value,
                salary: document.getElementById('empSalary').value
            };

            if (!empData.name || !empData.email) {
                alert('Please fill in required fields');
                return;
            }

            try {
                setBtnLoading(saveEmpBtn, true, 'Saving...');
                const method = document.getElementById('empId').value ? 'PUT' : 'POST';
                const url = method === 'PUT' ? `http://localhost:3002/api/employees/${empData.id}` : 'http://localhost:3002/api/employees';
                
                const res = await fetch(url, {
                    method: method,
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(empData)
                });

                if (res.ok) {
                    hideEmpModal();
                    loadEmployees();
                    refreshDashboardData();
                    populateAllEmployeeDropdowns();
                } else {
                    alert('Error saving employee changes.');
                }
            } catch (e) {
                console.error('Error saving employee:', e);
                alert('Connection error.');
            } finally {
                setBtnLoading(saveEmpBtn, false);
            }
        });
    }

    window.editEmployee = async (id) => {
        try {
            const res = await fetch(`http://localhost:3002/api/employees/${id}`);
            const emp = await res.json();
            
            document.getElementById('empId').value = emp.id;
            document.getElementById('empName').value = emp.name;
            document.getElementById('empEmail').value = emp.email;
            document.getElementById('empPhone').value = emp.phone;
            document.getElementById('empDept').value = emp.department;
            document.getElementById('empRole').value = emp.role;
            document.getElementById('empJoinDate').value = emp.joinDate;
            document.getElementById('empStatus').value = emp.status;
            document.getElementById('empSalary').value = emp.salary;
            
            document.getElementById('empModalTitle').textContent = 'Edit Employee';
            document.getElementById('employeeModal').style.display = 'flex';
        } catch (e) {
            alert('Error loading employee data');
        }
    };

    window.deleteEmployee = async (id) => {
        if (!confirm('Are you sure you want to delete this employee?')) return;
        try {
            const res = await fetch(`http://localhost:3002/api/employees/${id}`, { method: 'DELETE' });
            if (res.ok) {
                loadEmployees();
                refreshDashboardData();
                populateAllEmployeeDropdowns();
            }
        } catch (e) {
            alert('Error deleting employee');
        }
    };

    // ---------------------------------------------------
    //  COLUMN MANAGEMENT HELPERS
    // ---------------------------------------------------
    function setupColumnManager(toggleBtnId, dropdownId, tableSelector) {
        const toggleBtn = document.getElementById(toggleBtnId);
        const dropdown = document.getElementById(dropdownId);
        if (!toggleBtn || !dropdown) return;

        toggleBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            dropdown.classList.toggle('active');
        });

        dropdown.querySelectorAll('input[type="checkbox"]').forEach(cb => {
            cb.addEventListener('change', () => {
                syncColumnVisibility(dropdownId, tableSelector);
            });
        });

        document.addEventListener('click', (e) => {
            if (!dropdown.contains(e.target) && e.target !== toggleBtn) {
                dropdown.classList.remove('active');
            }
        });
    }

    function syncColumnVisibility(dropdownId, tableSelector) {
        const dropdown = document.getElementById(dropdownId);
        const table = document.querySelector(tableSelector);
        if (!dropdown || !table) return;

        dropdown.querySelectorAll('input[type="checkbox"]').forEach(cb => {
            const colIndex = parseInt(cb.getAttribute('data-column'));
            const show = cb.checked;
            // Handle multiple potential tables (main and dashboard might share selector if not careful)
            const rows = table.querySelectorAll('tr');
            rows.forEach(row => {
                const cell = row.children[colIndex];
                if (cell) {
                    if (show) cell.classList.remove('hidden-column');
                    else cell.classList.add('hidden-column');
                }
            });
        });
    }

    // ---------------------------------------------------
    //  LEAD MANAGEMENT
    // ---------------------------------------------------
    
    const hideLeadModal = setupModuleModal('leadModal', 'openAddLeadModal', 'closeLeadModal', 'cancelLeadModal');
    
    let allLeads = [];
    let allEmployees = [];
    window.loadLeads = loadLeads;
    async function loadLeads() {
        try {
            // Ensure allEmployees is populated for rendering owners
            if (allEmployees.length === 0) {
                const empRes = await fetch('http://localhost:3002/api/employees');
                allEmployees = await empRes.json();
            }

            const res = await fetch('http://localhost:3002/api/leads');
            allLeads = await res.json();
            window.allLeads = allLeads; // expose globally for scheduleLeadFollowup
            applyLeadFilters();
            updateLeadPipeline(allLeads);
            renderRecentNotes(allLeads);
        } catch (e) {
            console.error('Error loading leads:', e);
        }
    }

    function applyLeadFilters() {
        const query = document.getElementById('leadSearchInput')?.value.toLowerCase() || '';
        const status = document.getElementById('leadStatusFilter')?.value || '';
        const source = document.getElementById('leadSourceFilter')?.value || '';
        const assignee = document.getElementById('leadAssigneeFilter')?.value || '';

        const filtered = allLeads.filter(l => {
            if (status && l.status !== status) return false;
            if (source && l.source !== source) return false;
            if (assignee && l.assignee !== assignee) return false;
            if (query) {
                const haystack = (l.name + (l.address || '') + (l.phone || '')).toLowerCase();
                if (!haystack.includes(query)) return false;
            }
            return true;
        });

        renderLeadTable(filtered);
    }

    function renderRecentNotes(leads) {
        const notesContainer = document.getElementById('leadRecentNotes');
        if (!notesContainer) return;

        const leadsWithNotes = leads.filter(l => l.notes).slice(-5).reverse();
        if (leadsWithNotes.length === 0) {
            notesContainer.innerHTML = '<p class="empty-notes">No recent notes available.</p>';
            return;
        }

        notesContainer.innerHTML = leadsWithNotes.map(l => `
            <div class="note-item">
                <span class="note-author">${l.name}:</span>
                <span class="note-text">${l.notes}</span>
            </div>
        `).join('');
    }

    function renderLeadTable(leads) {
        const tbody = document.getElementById('leadTableBody');
        if (!tbody) return;

        if (leads.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:20px;">No leads found</td></tr>';
            return;
        }

        tbody.innerHTML = leads.map((lead, i) => {
            const leadAssigneeIdentifier = lead.assignee || lead.assignedTo;
            const emp = allEmployees.find(e => e.id === leadAssigneeIdentifier);
            const assigneeName = emp ? emp.name : (leadAssigneeIdentifier && leadAssigneeIdentifier !== 'manual' ? leadAssigneeIdentifier : 'Unassigned');
            const assigneeInitials = assigneeName !== 'Unassigned' ? String(assigneeName).substring(0, 2).toUpperCase() : 'U';
            
            const colorPalette = ['#eef2ff', '#f0fdf4', '#faf5ff', '#fff7ed', '#f0f9ff'];
            const textPalette = ['#4f46e5', '#16a34a', '#9333ea', '#ea580c', '#0284c7'];
            const colorIndex = assigneeName !== 'Unassigned' ? String(assigneeName).length % colorPalette.length : 0;
            const bgColor = assigneeName !== 'Unassigned' ? colorPalette[colorIndex] : '#f1f5f9';
            const textColor = assigneeName !== 'Unassigned' ? textPalette[colorIndex] : '#64748b';
            
            return `
                <tr class="enhanced-lead-row">
                    <td>
                        <div class="lead-date-pill">
                            <i class="ri-calendar-event-line"></i> ${lead.date || formatDate(lead.createdAt) || 'N/A'}
                        </div>
                    </td>
                    <td>
                        <div class="lead-name-box">
                            <span class="l-name-main">${lead.name}</span>
                            <span class="l-source-sub">${lead.source || 'Website'}</span>
                        </div>
                    </td>
                    <td>
                        <div class="contact-info-cell">
                            <div class="contact-item"><i class="ri-mail-line"></i> ${lead.address || lead.email || 'No Email'}</div>
                            <div class="contact-item"><i class="ri-phone-line"></i> ${lead.phone || 'No Phone'}</div>
                        </div>
                    </td>
                    <td>
                        <div class="lead-owner-cell">
                            <div class="avatar-sm" style="background-color: ${bgColor}; color: ${textColor};">${assigneeInitials}</div>
                            <span class="owner-name">${assigneeName}</span>
                        </div>
                    </td>
                    <td>
                        <select class="status-dropdown styled-drop ${lead.status}" onchange="updateLeadStatus('${lead.id}', this.value)">
                            <option value="new" ${lead.status === 'new' ? 'selected' : ''}>New</option>
                            <option value="contacted" ${lead.status === 'contacted' ? 'selected' : ''}>Contacted</option>
                            <option value="proposal" ${lead.status === 'proposal' ? 'selected' : ''}>Quoted</option>
                            <option value="won" ${lead.status === 'won' ? 'selected' : ''}>Successful</option>
                            <option value="lost" ${lead.status === 'lost' ? 'selected' : ''}>Rejected</option>
                        </select>
                    </td>
                    <td>
                        <div class="req-badge">
                            <i class="ri-flashlight-fill"></i> ${lead.requirementKw || lead.value || 0} kW
                        </div>
                    </td>
                    <td>
                        <div class="tbl-actions">
                            <button class="tbl-btn followup" onclick="scheduleLeadFollowup('${lead.id}')" title="Schedule Follow-up"><i class="ri-calendar-check-line"></i></button>
                            <button class="tbl-btn edit" onclick="editLead('${lead.id}')"><i class="ri-edit-line"></i></button>
                            <button class="tbl-btn delete" onclick="deleteLead('${lead.id}')"><i class="ri-delete-bin-line"></i></button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        // Apply column visibility after rendering
        syncColumnVisibility('leadColumnDropdown', '.lead-table');
    }

    function updateLeadPipeline(leads) {
        const setVal = (id, val) => {
            const el = document.getElementById(id);
            if (el) el.textContent = val;
        };

        setVal('count-total', leads.length);
        setVal('count-new', leads.filter(l => l.status === 'new').length);
        setVal('count-contacted', leads.filter(l => l.status === 'contacted').length);
        setVal('count-proposal', leads.filter(l => l.status === 'proposal').length);
        setVal('count-won', leads.filter(l => l.status === 'won').length);
        setVal('count-lost', leads.filter(l => l.status === 'lost').length);
        setVal('count-follow', 0); // Placeholder

        // Update green total metric button based on requirement sum
        const totalValue = leads.reduce((sum, l) => sum + (parseFloat(l.requirementKw || l.value) || 0), 0);
        const metricBtn = document.querySelector('.btn-metric-total');
        if (metricBtn) {
            metricBtn.innerHTML = `<i class="ri-thunderstorms-line"></i> ${totalValue.toLocaleString()} kW (${leads.length})`;
        }
    }

    const saveLeadBtn = document.getElementById('saveLeadBtn');
    if (saveLeadBtn) {
        saveLeadBtn.addEventListener('click', async () => {
            const isEdit = !!document.getElementById('leadId').value;
            let existingLead = null;
            
            if (isEdit) {
                try {
                    const res = await fetch(`http://localhost:3002/api/leads/${document.getElementById('leadId').value}`);
                    existingLead = await res.json();
                } catch (e) {
                    console.error('Error fetching existing lead:', e);
                }
            }

            const leadData = {
                id: document.getElementById('leadId').value || 'LED-' + Date.now(),
                name: document.getElementById('leadName').value,
                address: document.getElementById('leadEmail').value,
                phone: document.getElementById('leadPhone').value,
                source: document.getElementById('leadSource').value,
                requirementKw: document.getElementById('leadValue').value,
                assignee: document.getElementById('leadAssignee').value === 'manual' ? 
                           document.getElementById('manualAssignee').value : 
                           document.getElementById('leadAssignee').value,
                notes: document.getElementById('leadNotes').value,
                status: isEdit ? (existingLead ? existingLead.status : 'new') : 'new',
                date: isEdit ? (existingLead ? existingLead.date : new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })) : new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
            };

            if (!leadData.name) {
                alert('Please enter lead name');
                return;
            }

            // Mobile number validation: exactly 10 digits
            const phoneRegex = /^[0-9]{10}$/;
            if (!phoneRegex.test(leadData.phone)) {
                alert('Please enter a valid 10-digit mobile number');
                return;
            }

            try {
                const method = document.getElementById('leadId').value ? 'PUT' : 'POST';
                const url = method === 'PUT' ? `http://localhost:3002/api/leads/${leadData.id}` : 'http://localhost:3002/api/leads';
                
                const res = await fetch(url, {
                    method: method,
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(leadData)
                });

                if (res.ok) {
                    hideLeadModal();
                    loadLeads();
                    refreshDashboardData();
                }
            } catch (e) {
                alert('Error saving lead');
            }
        });
    }

    window.editLead = async (id) => {
        try {
            const res = await fetch(`http://localhost:3002/api/leads/${id}`);
            const lead = await res.json();
            
            document.getElementById('leadId').value = lead.id;
            document.getElementById('leadName').value = lead.name;
            document.getElementById('leadEmail').value = lead.address || lead.email || '';
            document.getElementById('leadPhone').value = lead.phone || '';
            document.getElementById('leadSource').value = lead.source || 'Website';
            document.getElementById('leadValue').value = lead.requirementKw || lead.value || '';
            
            // Handle assignee selection
            const leadAssigneeValue = lead.assignee || lead.assignedTo || '';
            const assigneeSelect = document.getElementById('leadAssignee');
            const manualContainer = document.getElementById('manualAssigneeContainer');
            const manualInput = document.getElementById('manualAssignee');
            
            // Check if assignee is in the list or needs manual display
            let isManual = true;
            if (leadAssigneeValue) {
                for(let i=0; i < assigneeSelect.options.length; i++) {
                    if(assigneeSelect.options[i].value === leadAssigneeValue) {
                        isManual = false;
                        break;
                    }
                }
            } else {
                isManual = false;
            }
            
            if (leadAssigneeValue && isManual) {
                assigneeSelect.value = 'manual';
                manualContainer.style.display = 'block';
                manualInput.value = leadAssigneeValue;
            } else {
                assigneeSelect.value = leadAssigneeValue;
                manualContainer.style.display = 'none';
                manualInput.value = '';
            }
            
            document.getElementById('leadNotes').value = lead.notes || '';
            
            document.getElementById('leadModalTitle').textContent = 'Edit Lead';
            document.getElementById('leadModal').style.display = 'flex';
        } catch (e) {
            alert('Error loading lead data');
        }
    };

    // Toggle Manual Assignee Input
    const leadAssigneeSelect = document.getElementById('leadAssignee');
    if (leadAssigneeSelect) {
        leadAssigneeSelect.addEventListener('change', (e) => {
            const container = document.getElementById('manualAssigneeContainer');
            container.style.display = e.target.value === 'manual' ? 'block' : 'none';
        });
    }

    async function loadLeadAssignees() {
        const select = document.getElementById('leadAssignee');
        if (!select) return;
        
        try {
            const res = await fetch('http://localhost:3002/api/employees');
            const employees = await res.json();
            
            select.innerHTML = '<option value="">Select employees to assign...</option>' + 
                employees.map(emp => `<option value="${emp.id}">${emp.name} (${emp.department})</option>`).join('') +
                '<option value="manual">-- Manual Entry --</option>';
        } catch (e) {
            console.error('Error loading employees for assignment:', e);
        }
    }

    // window.deleteLead moved to top-level

    // Lead Management Sub-Tabs Logic
    const leadTabs = document.querySelectorAll('.lead-tab');
    leadTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            leadTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            const leadView = tab.getAttribute('data-lead-view');
            // Logic for switching Lead Sub-Views (Analytics, etc.)
            console.log('Switching to Lead Sub-View:', leadView);
        });
    });

    // Lead Search and Filter Listeners
    if (document.getElementById('leadSearchInput')) {
        document.getElementById('leadSearchInput').addEventListener('input', applyLeadFilters);
    }
    if (document.getElementById('leadStatusFilter')) {
        document.getElementById('leadStatusFilter').addEventListener('change', applyLeadFilters);
    }
    if (document.getElementById('leadSourceFilter')) {
        document.getElementById('leadSourceFilter').addEventListener('change', applyLeadFilters);
    }
    if (document.getElementById('leadAssigneeFilter')) {
        document.getElementById('leadAssigneeFilter').addEventListener('change', applyLeadFilters);
    }

    // --- Lead Management Sub-tab Switching ---
    const leadSubTabs = document.querySelectorAll('.lead-tab');
    leadSubTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const view = tab.getAttribute('data-lead-view');
            
            // UI state
            leadSubTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            
            // View visibility
            document.querySelectorAll('.lead-sub-view').forEach(v => v.style.display = 'none');
            const viewIdMap = {
                'home': 'leadHomeContent',
                'analytics': 'leadAnalyticsContent',
                'follow-ups': 'leadFollowupsContent',
                'settings': 'leadSettingsContent'
            };
            const targetView = document.getElementById(viewIdMap[view] || '');
            if (targetView) targetView.style.display = 'block';
            
            // Action button visibility
            const addLeadBtn = document.getElementById('openAddLeadModal');
            if (addLeadBtn) addLeadBtn.style.display = view === 'home' ? 'block' : 'none';
            
            // Initialization
            if (view === 'follow-ups') {
                loadFollowups();
            }
        });
    });

    // --- FOLLOW-UP MANAGEMENT LOGIC ---
    let allFollowups = [];
    
    window.loadFollowups = loadFollowups;
    async function loadFollowups() {
        try {
            // Ensure leads are loaded for mapping names
            if (typeof allLeads !== 'undefined' && allLeads.length === 0) {
                await loadLeads();
            }
            
            const res = await fetch('http://localhost:3002/api/followups');
            allFollowups = await res.json();
            updateFollowupStats();
            applyFollowupFilters();
        } catch (e) {
            console.error('Error loading follow-ups:', e);
        }
    }

    function updateFollowupStats() {
        const todayStr = new Date().toISOString().split('T')[0];
        
        const total = allFollowups.length;
        const pending = allFollowups.filter(f => f.status === 'pending' || !f.status).length;
        const rescheduled = allFollowups.filter(f => f.rescheduledCount > 0).length;
        const completed = allFollowups.filter(f => f.status === 'completed').length;
        const overdue = allFollowups.filter(f => (f.status === 'pending' || !f.status) && f.date < todayStr).length;
        const today = allFollowups.filter(f => f.date === todayStr).length;

        const updateVal = (id, val) => {
            const el = document.getElementById(id);
            if (el) el.textContent = val;
        };

        const updateBadge = (id, val) => {
            const el = document.getElementById(id);
            if (el) el.textContent = val;
        };

        updateVal('count-followup-total', total);
        updateVal('count-followup-pending', pending);
        updateVal('count-followup-rescheduled', rescheduled);
        updateVal('count-followup-overdue', overdue);
        updateVal('count-followup-today', today);

        updateBadge('badge-fol-all', total);
        updateBadge('badge-fol-pending', pending);
        updateBadge('badge-fol-rescheduled', rescheduled);
        updateBadge('badge-fol-today', today);
        updateBadge('badge-fol-overdue', overdue);
        updateBadge('badge-fol-completed', completed);
    }

    let currentFollowupFilter = 'all';
    document.querySelectorAll('.followup-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.followup-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            currentFollowupFilter = tab.getAttribute('data-followup-filter');
            applyFollowupFilters();
        });
    });

    function applyFollowupFilters() {
        const todayStr = new Date().toISOString().split('T')[0];
        let filtered = [...allFollowups];

        if (currentFollowupFilter === 'pending') {
            filtered = filtered.filter(f => f.status === 'pending' || !f.status);
        } else if (currentFollowupFilter === 'rescheduled') {
            filtered = filtered.filter(f => f.rescheduledCount > 0);
        } else if (currentFollowupFilter === 'today') {
            filtered = filtered.filter(f => f.date === todayStr);
        } else if (currentFollowupFilter === 'overdue') {
            filtered = filtered.filter(f => (f.status === 'pending' || !f.status) && f.date < todayStr);
        } else if (currentFollowupFilter === 'completed') {
            filtered = filtered.filter(f => f.status === 'completed');
        }

        renderFollowupCards(filtered.reverse());
    }

    const formatDate = (dateStr) => {
        if (!dateStr) return '';
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    };

    function renderFollowupCards(followups) {

        const list = document.getElementById('followupList');
        if (!list) return;

        if (followups.length === 0) {
            list.innerHTML = `
                <div class="empty-state">
                    <i class="ri-calendar-todo-line"></i>
                    <p>No follow-ups found for this criteria.</p>
                </div>`;
            return;
        }

        list.innerHTML = followups.map(f => {
            const lead = allLeads.find(l => l.id === f.leadId) || { name: 'Unknown Lead' };
            const isRescheduled = f.rescheduledCount > 0;
            const statusClass = (f.status || 'pending').toLowerCase();
            const priorityClass = (f.priority || 'medium').toLowerCase();
            


            return `
                <div class="followup-card ${priorityClass} ${statusClass}">
                    <div class="followup-card-header">
                        <div class="followup-lead-info">
                            <div class="followup-lead-icon" style="background:#fef3c7; color:#d97706;"><i class="ri-shake-hands-line"></i></div>
                            <div class="followup-lead-details">
                                <h4>${lead.name}</h4>
                                <span class="followup-priority-badge ${priorityClass}">${f.priority || 'Medium'}</span>
                            </div>
                        </div>
                        <button class="whatsapp-btn" onclick="window.open('https://wa.me/91${lead.phone || ''}', '_blank')">
                            <i class="ri-whatsapp-line"></i> WhatsApp
                        </button>
                    </div>
                    
                    <div class="followup-schedule-info">
                        <div class="followup-info-pill">
                            <i class="ri-calendar-2-line"></i> ${f.date.split('-').reverse().join('/')}
                        </div>
                        <div class="followup-info-pill">
                            <i class="ri-time-line"></i> ${f.time}
                        </div>
                        ${f.status === 'completed' ? `
                            <div class="followup-info-pill" style="background:#d1fae5; color:#065f46;">
                                <i class="ri-checkbox-circle-line"></i> Completed
                            </div>
                        ` : ''}
                        ${isRescheduled ? `
                            <div class="followup-info-pill" style="background:#dbeafe; color:#1e40af;">
                                <i class="ri-history-line"></i> Rescheduled (${f.rescheduledCount}x)
                            </div>
                        ` : ''}
                        ${f.status === 'completed' && f.updatedAt ? `
                            <span style="font-size:12px; color:#64748b; margin-left:5px;">Done: ${new Date(f.updatedAt).toLocaleDateString('en-GB')}</span>
                        ` : ''}
                    </div>

                    <div class="followup-notes-box">
                        <p>${f.notes || 'No notes provided.'}</p>
                    </div>

                    ${isRescheduled ? `
                        <button class="history-toggle-btn" onclick="toggleFollowupHistory('${f.id}')" id="toggleBtn-${f.id}">
                            <i class="ri-restart-line"></i> Show Reschedule History (${f.rescheduledCount})
                        </button>
                        <div class="inline-history-container" id="history-${f.id}" style="display:none;">
                            <div class="history-summary-header">
                                <i class="ri-restart-line"></i>
                                <div>
                                    <h5>Reschedule History</h5>
                                    <p>This follow-up has been rescheduled ${f.rescheduledCount} time${f.rescheduledCount > 1 ? 's' : ''}</p>
                                </div>
                            </div>
                            <div class="inline-history-list">
                                ${(f.history || []).map((h, idx) => `
                                    <div class="inline-history-item">
                                        <div class="history-item-top">
                                            <span class="history-item-badge">#${(f.history || []).length - idx}</span>
                                            <span class="history-item-date">${new Date(h.updatedAt).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }).replace(',', '')}</span>
                                        </div>
                                        
                                        <div class="date-change-row">
                                            <div class="old-date-box">
                                                <span class="box-label">Previous Date</span>
                                                <span class="date-val"><i class="ri-calendar-line"></i> ${formatDate(h.oldDate)}</span>
                                            </div>
                                            <i class="ri-arrow-right-line change-arrow"></i>
                                            <div class="new-date-box">
                                                <span class="box-label">New Date</span>
                                                <span class="date-val"><i class="ri-calendar-check-line"></i> ${formatDate(h.newDate)}</span>
                                            </div>
                                        </div>

                                        <div class="reason-box">
                                            <span class="box-label">Reason:</span>
                                            <p>${h.reason}</p>
                                        </div>
                                    </div>
                                `).reverse().join('')}
                            </div>
                        </div>
                    ` : ''}

                    <div class="followup-actions">
                        ${f.status !== 'completed' ? `
                            <button class="btn-followup complete" onclick="markFollowupComplete('${f.id}')">
                                <i class="ri-check-line"></i> Mark Complete
                            </button>
                            <button class="btn-followup reschedule" onclick="openRescheduleFollowup('${f.id}')">
                                <i class="ri-restart-line"></i> Reschedule Again
                            </button>
                        ` : ''}
                        <button class="btn-followup delete" onclick="deleteFollowup('${f.id}')" style="${f.status === 'completed' ? 'max-width: 160px;' : ''}">
                            <i class="ri-delete-bin-line"></i> Delete Follow-up
                        </button>
                    </div>
                </div>
            `;
        }).join('');
    }

    window.toggleFollowupHistory = (id) => {
        const container = document.getElementById(`history-${id}`);
        const btn = document.getElementById(`toggleBtn-${id}`);
        const f = allFollowups.find(x => x.id === id);
        
        if (container.style.display === 'none') {
            container.style.display = 'block';
            btn.innerHTML = `<i class="ri-eye-off-line"></i> Hide Reschedule History (${f.rescheduledCount})`;
        } else {
            container.style.display = 'none';
            btn.innerHTML = `<i class="ri-restart-line"></i> Show Reschedule History (${f.rescheduledCount})`;
        }
    };

    // Modal Logic
    const hideFollowupModal = setupModuleModal('followupModal', 'openScheduleFollowupBtn', 'closeFollowupModal', 'cancelFollowupModal');
    
    document.getElementById('openScheduleFollowupBtn')?.addEventListener('click', () => {
        document.getElementById('followupModalTitle').innerHTML = '<i class="ri-phone-line"></i> Schedule New Follow-Up';
        document.getElementById('followupForm').reset();
        document.getElementById('followupId').value = '';
        document.getElementById('saveFollowupBtn').innerHTML = '<i class="ri-check-line"></i> Schedule Follow-Up';
        
        // Reset reschedule sections
        document.getElementById('rescheduleReasonSection').style.display = 'none';
        document.getElementById('rescheduleReason').required = false;
        document.getElementById('followupHistorySection').style.display = 'none';

        // Populate leads dropdown
        const select = document.getElementById('followupLeadId');
        if (select) {
            select.innerHTML = '<option value="">Choose a lead to follow up with...</option>' + 
                allLeads.map(l => `<option value="${l.id}">${l.name} (${l.phone || 'No Phone'})</option>`).join('');
        }
    });

    document.getElementById('saveFollowupBtn')?.addEventListener('click', async () => {
        const form = document.getElementById('followupForm');

        const leadId = document.getElementById('followupLeadId').value;
        const date = document.getElementById('followupDate').value;
        const time = document.getElementById('followupTime').value;

        if (!leadId || !date || !time) {
            alert('Please fill in all required fields: Lead, Date, and Time.');
            return;
        }

        const id = document.getElementById('followupId').value;
        const data = {
            leadId: document.getElementById('followupLeadId').value,
            type: document.getElementById('followupType').value,
            priority: document.getElementById('followupPriority').value,
            date: document.getElementById('followupDate').value,
            time: document.getElementById('followupTime').value,
            notes: document.getElementById('followupNotes').value,
            status: 'pending',
            rescheduledCount: 0
        };

        const reason = document.getElementById('rescheduleReason').value;
        if (id && !reason) {
            alert('Please provide a reason for rescheduling.');
            return;
        }

        try {
            const url = id ? `http://localhost:3002/api/followups/${id}` : 'http://localhost:3002/api/followups';
            const method = id ? 'PUT' : 'POST';
            
            if (id) {
                const existing = allFollowups.find(f => f.id === id);
                if (existing) {
                    data.rescheduledCount = existing.rescheduledCount;
                    data.history = existing.history || [];
                    data.updatedAt = new Date().toISOString(); 
                    
                    if (data.date !== existing.date || data.time !== existing.time) {
                        data.rescheduledCount++;
                        data.history.push({
                            oldDate: existing.date,
                            oldTime: existing.time,
                            newDate: data.date,
                            newTime: data.time,
                            reason: reason || 'No reason provided',
                            updatedAt: new Date()
                        });
                    }
                }
            }

            const res = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });

            if (res.ok) {
                hideFollowupModal();
                loadFollowups();
                if (typeof refreshDashboardData === 'function') refreshDashboardData();
            } else {
                try {
                    const errData = await res.json();
                    alert('Server error saving follow-up: ' + (errData.error || errData.message || res.status));
                } catch (e) {
                    alert('Server error saving follow-up: ' + res.status);
                }
            }
        } catch (e) {
            alert('Error saving follow-up');
        }
    });

    // Global Action Wrappers
    window.markFollowupComplete = async (id) => {
        try {
            const f = allFollowups.find(x => x.id === id);
            if (!f) return;
            f.status = 'completed';
            f.updatedAt = new Date().toISOString(); // Update timestamp
            
            await fetch(`http://localhost:3002/api/followups/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(f)
            });
            loadFollowups();
        } catch (e) {
            console.error('Error marking complete:', e);
        }
    };

    window.openRescheduleFollowup = (id) => {
        const f = allFollowups.find(x => x.id === id);
        if (!f) return;
        
        document.getElementById('openScheduleFollowupBtn').click();
        document.getElementById('followupModalTitle').innerHTML = '<i class="ri-refresh-line"></i> Reschedule Follow-Up';
        document.getElementById('followupId').value = f.id;
        document.getElementById('followupLeadId').value = f.leadId;
        document.getElementById('followupType').value = f.type || 'Phone Call';
        document.getElementById('followupPriority').value = f.priority || 'medium';
        
        // Ensure date is in YYYY-MM-DD format for the input
        let dateVal = f.date;
        if (dateVal && dateVal.includes('T')) {
            dateVal = dateVal.split('T')[0];
        }
        document.getElementById('followupDate').value = dateVal;
        
        // Ensure time is in HH:mm format
        let timeVal = f.time || '';
        if (timeVal.length > 5) timeVal = timeVal.substring(0, 5);
        document.getElementById('followupTime').value = timeVal;
        
        document.getElementById('followupNotes').value = f.notes || '';
        document.getElementById('saveFollowupBtn').innerHTML = '<i class="ri-refresh-line"></i> Update & Reschedule';
        document.getElementById('saveFollowupBtn').className = 'btn btn-success'; // Ensure it has the success class
    
        // Show reschedule reason section
        document.getElementById('rescheduleReasonSection').style.display = 'block';
        document.getElementById('rescheduleReason').value = '';
        document.getElementById('rescheduleReason').required = true;

        // Show history if exists
        const historySection = document.getElementById('followupHistorySection');
        const historyList = document.getElementById('followupHistoryList');
        
        if (f.history && f.history.length > 0) {
            historySection.style.display = 'block';
            historyList.innerHTML = `
                <div class="inline-history-container" style="margin: 0; background: #fffbeb; border: 1px solid #fef3c7; border-radius: 12px; padding: 15px;">
                    <div class="history-summary-header" style="margin-bottom: 15px;">
                        <i class="ri-restart-line"></i>
                        <div>
                            <h5>Reschedule History</h5>
                            <p>This follow-up has been rescheduled ${f.rescheduledCount} time${f.rescheduledCount > 1 ? 's' : ''}</p>
                        </div>
                    </div>
                    <div class="inline-history-list">

                        ${f.history.map((h, idx) => `
                            <div class="inline-history-item" style="${idx === 0 ? 'padding-bottom: 12px; margin-bottom: 0;' : 'border-bottom: 1px dashed #fcd34d; padding-bottom: 12px; margin-bottom: 12px;'}">
                                <div class="history-item-top">
                                    <span class="history-item-badge">#${f.history.length - idx}</span>
                                    <span class="history-item-date">${new Date(h.updatedAt).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }).replace(',', '')}</span>
                                </div>
                                
                                <div class="date-change-row">
                                    <div class="old-date-box">
                                        <span class="box-label">Previous Date</span>
                                        <span class="date-val"><i class="ri-calendar-line"></i> ${formatDate(h.oldDate)}</span>
                                    </div>
                                    <i class="ri-arrow-right-line change-arrow"></i>
                                    <div class="new-date-box">
                                        <span class="box-label">New Date</span>
                                        <span class="date-val"><i class="ri-calendar-check-line"></i> ${formatDate(h.newDate)}</span>
                                    </div>
                                </div>

                                <div class="reason-box">
                                    <span class="box-label">Reason:</span>
                                    <p>${h.reason}</p>
                                </div>
                            </div>
                        `).reverse().join('')}

                    </div>
                </div>
            `;
        } else {
            historySection.style.display = 'none';
        }

    };

    window.deleteFollowup = async (id) => {
        if (!confirm('Are you sure you want to delete this follow-up?')) return;
        try {
            await fetch(`http://localhost:3002/api/followups/${id}`, { method: 'DELETE' });
            loadFollowups();
        } catch (e) {
            alert('Error deleting follow-up');
        }
    };

    // Clear Filter Handlers
    window.clearLeadFilters = () => {
        ['leadSearchInput', 'leadStatusFilter', 'leadSourceFilter', 'leadAssigneeFilter'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = '';
        });
        applyLeadFilters();
    };

    window.clearProjectFilters = () => {
        ['projectClientFilter', 'projectNameFilter', 'projectCityFilter', 'projectStateFilter', 'projectHeadFilter', 'projectPhaseFilter'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = '';
        });
        applyProjectFilters();
    };

    const leadClearBtn = document.getElementById('leadClearAllFilters');
    if (leadClearBtn) leadClearBtn.addEventListener('click', window.clearLeadFilters);

    const projectClearBtn = document.getElementById('projectClearAllFilters');
    if (projectClearBtn) projectClearBtn.addEventListener('click', window.clearProjectFilters);

    // Initialize Column Managers
    setupColumnManager('toggleLeadColumnsBtn', 'leadColumnDropdown', '.lead-table');
    setupColumnManager('toggleProjectColumnsBtn', 'projectColumnDropdown', '#projectsView .crm-table');

    // Inline Status Update logic removed (moved to top-level window scope)

    // ---------------------------------------------------
    //  PROJECT MANAGEMENT
    // ---------------------------------------------------
    
    const hideProjectModal = setupModuleModal('projectModal', 'openAddProjectModal', 'closeProjectModal', 'cancelProjectModal');
    
    // --- Project Workflow Constants ---
    const PROJECT_STEPS = [
        "MSEB Sanctions",
        "Name Change",
        "Fabrication",
        "Installation",
        "Net Metering",
        "Subsidy Process"
    ];
    window.PROJECT_STEPS = PROJECT_STEPS;

    // Handlers moved to lower down to avoid duplication
    let allProjects = [];
    let allTransactions = [];
    let currentFinanceProjectId = null;
    let projPerfChart = null;
    let projTypeChart = null;
    let projKwDistChart = null;

    window.loadProjects = loadProjects;
    async function loadProjects() {
        try {
            const res = await fetch('http://localhost:3002/api/projects');
            allProjects = await res.json();
            populateProjectFilterDropdowns(allProjects);
            
            // Populate Step dropdown in modal
            const stepSelect = document.getElementById('projectWorkflowStep');
            if (stepSelect) {
                stepSelect.innerHTML = PROJECT_STEPS.map((s, idx) => `<option value="${idx}">${s}</option>`).join('');
            }
            
            // Populate Phase Filter dropdown
            const phaseFilter = document.getElementById('projectPhaseFilter');
            if (phaseFilter) {
                phaseFilter.innerHTML = '<option value="">All Phases</option>' + 
                    PROJECT_STEPS.map((s, idx) => `<option value="${idx}">${s}</option>`).join('');
            }

            loadTransactions();
            refreshDashboardData();
            applyProjectFilters();
        } catch (e) {
            console.error('Error loading projects:', e);
        }
    }

    window.loadTransactions = loadTransactions;
    window.renderTransactions = renderTransactions;
    window._setCurrentFinanceProjectId = (id) => { currentFinanceProjectId = id; };
    async function loadTransactions() {
        try {
            const res = await fetch('http://localhost:3002/api/transactions');
            allTransactions = await res.json();
            if (currentFinanceProjectId) renderTransactions(currentFinanceProjectId);
            applyProjectFilters(); // Re-apply to update finance column totals
        } catch (e) {
            console.error('Error loading transactions:', e);
        }
    }

    function populateProjectFilterDropdowns(projects) {
        const depts = [...new Set(projects.map(p => p.department).filter(Boolean))].sort();
        const clients = [...new Set(projects.map(p => p.client).filter(Boolean))].sort();
        const names = [...new Set(projects.map(p => p.name).filter(Boolean))].sort();
        const cities = [...new Set(projects.map(p => p.city).filter(Boolean))].sort();
        const states = [...new Set(projects.map(p => p.state).filter(Boolean))].sort();
        const heads = [...new Set(projects.map(p => p.lead).filter(Boolean))].sort();

        const setOptions = (id, allLabel, values) => {
            const el = document.getElementById(id);
            if (!el) return;
            const current = el.value;
            el.innerHTML = `<option value="">${allLabel}</option>` + values.map(v => `<option value="${v}">${v}</option>`).join('');
            if (current && values.includes(current)) el.value = current;
        };
        setOptions('projectClientFilter', 'All Client', clients);
        setOptions('projectNameFilter', 'All Projects', names);
        setOptions('projectCityFilter', 'All Cities', cities);
        setOptions('projectStateFilter', 'All States', states);
        setOptions('projectHeadFilter', 'All Project Heads', heads);
    }

    function applyProjectFilters() {
        const client = document.getElementById('projectClientFilter')?.value || '';
        const nameFilter = document.getElementById('projectNameFilter')?.value || '';
        const city = document.getElementById('projectCityFilter')?.value || '';
        const state = document.getElementById('projectStateFilter')?.value || '';
        const head = document.getElementById('projectHeadFilter')?.value || '';
        const phase = document.getElementById('projectPhaseFilter')?.value || '';

        let filtered = allProjects.filter(p => {
            if (client && (p.client || '') !== client) return false;
            if (nameFilter && (p.name || '') !== nameFilter) return false;
            if (city && (p.city || '') !== city) return false;
            if (state && (p.state || '') !== state) return false;
            if (head && (p.lead || '') !== head) return false;
            if (phase !== '' && parseInt(p.currentStepIndex || 0) !== parseInt(phase)) return false;
            return true;
        });

        renderProjectCards(filtered);
        const countEl = document.getElementById('projectCountText');
        const badgeEl = document.getElementById('projectSelectedCount');
        if (countEl) countEl.innerHTML = `<i class="ri-bar-chart-box-line"></i> Showing ${filtered.length} of ${allProjects.length} projects`;
        if (badgeEl) badgeEl.textContent = `${filtered.length} selected`;
    }

    function renderProjectCards(projects) {
        const tbody = document.getElementById('projectListBody');
        const emptyState = document.getElementById('projectEmptyState');
        if (!tbody) return;

        if (projects.length === 0) {
            tbody.innerHTML = '';
            if (emptyState) emptyState.style.display = 'block';
            return;
        }

        if (emptyState) emptyState.style.display = 'none';

        tbody.innerHTML = projects.map(proj => {
            const statusClass = proj.status || 'planning';
            const history = proj.statusHistory || [];
            const isRescheduled = history.length > 0;
            
            let historyHtml = '';
            if (isRescheduled) {
                historyHtml = `
                    <tr id="history-${proj.id}" class="history-row" style="display:none;">
                        <td colspan="6">
                            <div class="reschedule-history-container" style="margin: 10px 0;">
                                <div class="history-header-group">
                                    <div class="history-header-icon" style="background:#eef2ff; color:#6366f1;"><i class="ri-history-line"></i></div>
                                    <div class="history-header-text">
                                        <h4>Project History</h4>
                                        <p>Comprehensive timeline of all updates and transitions</p>
                                    </div>
                                </div>
                                ${history.map((h, idx) => {
                                    const isStepTransition = h.type === 'workflow-transition';
                                    const isBacktrack = h.type === 'workflow-backtrack';
                                    
                                    let cardStyle = '';
                                    if (isStepTransition) cardStyle = 'border-left: 4px solid #6366f1; background: #fdfdfd;';
                                    else if (isBacktrack) cardStyle = 'border-left: 4px solid #f59e0b; background: #fffcf0;';

                                    return `
                                    <div class="history-card" style="${cardStyle}">
                                        <div class="history-item-num">#${history.length - idx}</div>
                                        <div class="history-date" style="font-weight:600;">${h.timestamp || ''}</div>
                                        
                                        ${(isStepTransition || isBacktrack) ? `
                                            <div class="status-change-box" style="margin: 10px 0;">
                                                <div style="display:flex; align-items:center; gap:8px;">
                                                    <span style="font-size:11px; padding:2px 8px; background:${isBacktrack ? '#fff7ed' : '#eef2ff'}; color:${isBacktrack ? '#f59e0b' : '#6366f1'}; border-radius:10px; font-weight:700;">
                                                        ${isBacktrack ? 'BACKTRACK' : 'PHASE CHANGE'}
                                                    </span>
                                                    <div style="font-weight:700; color:#1e293b; font-size:12px;">${h.prevStep} <i class="ri-arrow-right-line" style="color:#94a3b8; ${isBacktrack ? 'transform: rotate(180deg);' : ''}"></i> ${h.newStep}</div>
                                                </div>
                                            </div>
                                        ` : `
                                            <div class="date-transfer">
                                                <div class="date-badge red">
                                                    <span class="label">Previous Date</span>
                                                    <span class="value"><i class="ri-calendar-line"></i> ${h.prevEnd || '--'}</span>
                                                </div>
                                                <div class="transfer-arrow"><i class="ri-arrow-right-line"></i></div>
                                                <div class="date-badge green">
                                                    <span class="label">New Date</span>
                                                    <span class="value"><i class="ri-calendar-line"></i> ${h.newEnd || '--'}</span>
                                                </div>
                                            </div>
                                        `}
                                        
                                        <div class="reason-box">
                                            <div class="label">${(isStepTransition || isBacktrack) ? 'Notes:' : 'Reason:'}</div>
                                            <div class="value" style="color:#475569;">${h.reason || (isStepTransition ? 'Step completed' : (isBacktrack ? 'Backtracked to previous step' : 'No reason provided'))}</div>
                                        </div>
                                    </div>
                                    `;
                                }).reverse().join('')}
                            </div>
                        </td>
                    </tr>
                `;
            }

            const currentStep = proj.currentStepIndex || 0;
            const progressPercent = Math.round((currentStep / (PROJECT_STEPS.length - 1)) * 100);

            return `
                <tr class="${isRescheduled ? 'row-rescheduled' : ''}">
                    <td>
                        <div class="proj-title-group">
                            <div class="proj-icon-circle" style="width:32px; height:32px; font-size:16px; background:#eef2ff; color:#6366f1;"><i class="ri-folder-line"></i></div>
                            <div>
                                <div style="font-weight:700; color:#1e293b;">${proj.name}</div>
                                <div style="font-size:11px; color:#64748b;">${proj.client || 'Internal'}</div>
                            </div>
                        </div>
                    </td>
                    <td>
                        <div style="display:flex; flex-direction:column; gap:4px;">
                            <span class="proj-status-badge ${statusClass}" style="width:fit-content;">${proj.status?.toUpperCase()}</span>
                            <span class="proj-priority" style="width:fit-content; font-size:10px; padding:2px 6px; background:#fef3c7; color:#92400e;">MEDIUM</span>
                        </div>
                    </td>
                    <td>
                        <div style="font-size:12px; color:#475569;">
                            <div><i class="ri-calendar-line"></i> ${formatDate(proj.start) || '--'}</div>
                            <div style="color:#94a3b8; font-size:11px;">to ${formatDate(proj.end) || '--'}</div>
                        </div>
                    </td>
                    <td>
                        <div class="proj-note-box" style="padding:8px; margin-bottom:0; background:transparent; border:none;">
                            <p style="font-size:12px; color:#64748b; margin:0;">${proj.description || 'No description'}</p>
                        </div>
                    </td>
                    <td>
                        <button class="status-pill-btn phase-${currentStep}" onclick="toggleProjectWorkflow('${proj.id}', event)">
                            <i class="ri-flag-2-line"></i> ${PROJECT_STEPS[currentStep]}
                        </button>
                    </td>
                    <td>
                        <div class="proj-actions" style="margin-top:0; border-top:none; padding-top:0; display:flex; gap:5px; justify-content:flex-end;">
                            <button class="btn btn-purple btn-sm" style="background:#00c853; border-radius:4px; padding:4px 8px; font-size:11px;" onclick="editProject('${proj.id}')" title="Edit">
                                <i class="ri-edit-line"></i>
                            </button>
                            <button class="btn btn-reschedule btn-sm" style="border-radius:4px; padding:4px 8px; font-size:11px;" onclick="openProjectStatusModal('${proj.id}', false, true)" title="Reschedule & Move Back">
                                <i class="ri-history-line"></i>
                            </button>
                            ${isRescheduled ? `
                                <button class="btn btn-outline-grey btn-sm" style="border-radius:4px; padding:4px 8px; font-size:11px;" onclick="toggleProjectHistory('${proj.id}', event)" title="History">
                                    <i class="ri-eye-line"></i>
                                </button>
                            ` : ''}
                            <button class="btn btn-danger btn-sm" style="background:#ef4444; border-radius:4px; padding:4px 8px; font-size:11px;" onclick="deleteProject('${proj.id}')" title="Delete">
                                <i class="ri-delete-bin-line"></i>
                            </button>
                        </div>
                    </td>
                </tr>
                <tr id="workflow-${proj.id}" class="workflow-row" style="display:none;">
                    <td colspan="6" style="padding: 0 15px 15px 15px; border-top: none;">
                        <div class="project-workflow-container">
                            <div class="workflow-stepper">
                                ${PROJECT_STEPS.map((step, idx) => `
                                    <div class="step-item ${idx < currentStep ? 'completed' : (idx === currentStep ? 'active' : '')}">
                                        <div class="step-dot">${idx < currentStep ? '<i class="ri-check-line"></i>' : (idx + 1)}</div>
                                        <div class="step-label">${step}</div>
                                    </div>
                                `).join('')}
                            </div>
                            <div class="workflow-actions">
                                <div class="current-step-info">
                                    Current Phase: <strong>${PROJECT_STEPS[currentStep]}</strong> (${progressPercent}% Complete)
                                </div>
                                ${currentStep < PROJECT_STEPS.length - 1 ? `
                                    <button class="btn-next-step" onclick="moveToNextStep('${proj.id}')">
                                        Next Phase: ${PROJECT_STEPS[currentStep + 1]} <i class="ri-arrow-right-line"></i>
                                    </button>
                                ` : `
                                    <div class="current-step-info" style="color:#059669; font-weight:700;">
                                        <i class="ri-checkbox-circle-fill"></i> Project Completed
                                    </div>
                                `}
                            </div>
                        </div>
                    </td>
                </tr>
                ${historyHtml}
            `;
        }).join('');

        // Apply column visibility after rendering
        syncColumnVisibility('projectColumnDropdown', '#projectsView .crm-table');
    }

    window.toggleProjectWorkflow = (id, event) => {
        if (event) event.stopPropagation();
        const row = document.getElementById(`workflow-${id}`);
        if (row) {
            const isVisible = row.style.display !== 'none';
            row.style.display = isVisible ? 'none' : 'table-row';
            
            // Apply animation or highlight
            if (!isVisible) {
                row.style.background = '#fcfcfc';
                setTimeout(() => row.style.background = 'transparent', 1000);
            }
        }
    };

    window.toggleProjectHistory = (id, event) => {
        const el = document.getElementById(`history-${id}`);
        if (!el) return;
        const btn = event.currentTarget;
        if (el.style.display === 'none') {
            el.style.display = 'table-row';
            btn.classList.add('active');
        } else {
            el.style.display = 'none';
            btn.classList.remove('active');
        }
    };

    window.openProjectStatusModal = async (id, isTransition = false, isReschedule = false) => {
        try {
            const res = await fetch(`http://localhost:3002/api/projects/${id}`);
            const proj = await res.json();
            
            document.getElementById('statusProjId').value = proj.id;
            document.getElementById('updateProjectStatus').value = proj.status;
            document.getElementById('updateProjectStart').value = proj.start || '';
            document.getElementById('updateProjectEnd').value = proj.end || '';
            document.getElementById('updateProjectReason').value = '';
            
            // Handle Transition/Reschedule Mode UI
            const isTransitionEl = document.getElementById('isWorkflowTransition');
            const isRescheduleEl = document.getElementById('isWorkflowReschedule');
            if (isTransitionEl) isTransitionEl.value = isTransition ? 'true' : 'false';
            if (isRescheduleEl) isRescheduleEl.value = isReschedule ? 'true' : 'false';

            const modalHeader = document.querySelector('#projectStatusModal .modal-header');
            const modalTitle = document.querySelector('#projectStatusModal h3');
            const modalSubtext = document.querySelector('#projectStatusModal .header-text p');
            const reasonLabel = document.querySelector('label[for="updateProjectReason"]') || document.querySelector('#projectStatusForm .form-group:last-child label');

            // Reset header color
            if (modalHeader) {
                modalHeader.classList.remove('header-purple', 'header-orange');
                modalHeader.classList.add(isTransition ? 'header-purple' : (isReschedule ? 'header-orange' : 'header-purple'));
            }

            if (isTransition) {
                if (modalTitle) modalTitle.textContent = 'COMPLETE PHASE & MOVE NEXT';
                if (modalSubtext) {
                    const nextStep = PROJECT_STEPS[(proj.currentStepIndex || 0) + 1] || 'Final Step';
                    modalSubtext.textContent = `Completing: ${PROJECT_STEPS[proj.currentStepIndex || 0]} → Next: ${nextStep}`;
                }
                if (reasonLabel) reasonLabel.textContent = 'Completion Note / Next Steps';
                
                if (proj.status === 'planning') {
                    document.getElementById('updateProjectStatus').value = 'in-progress';
                }
            } else if (isReschedule) {
                if (modalTitle) modalTitle.textContent = 'RESCHEDULE & MOVE BACK';
                if (modalSubtext) {
                    const prevStep = (proj.currentStepIndex || 0) > 0 ? PROJECT_STEPS[(proj.currentStepIndex || 0) - 1] : 'Start';
                    modalSubtext.textContent = `Current: ${PROJECT_STEPS[proj.currentStepIndex || 0]} → Moving Back to: ${prevStep}`;
                }
                if (reasonLabel) reasonLabel.textContent = 'Reason for Reschedule / Backtrack';
                
                // Pre-select 'planning' if moving back to step 0
                if ((proj.currentStepIndex || 0) === 1) {
                    document.getElementById('updateProjectStatus').value = 'planning';
                }
            } else {
                if (modalTitle) modalTitle.textContent = 'UPDATE PROJECT STATUS';
                if (modalSubtext) modalSubtext.textContent = 'Reschedule or change current status';
                if (reasonLabel) reasonLabel.textContent = 'Reason for Update';
            }

            document.getElementById('projectStatusModal').style.display = 'flex';
        } catch (e) {
            console.error('Error opening status modal:', e);
        }
    };

    document.getElementById('closeProjectStatusModal')?.addEventListener('click', () => {
        document.getElementById('projectStatusModal').style.display = 'none';
    });
    document.getElementById('cancelProjectStatusModal')?.addEventListener('click', () => {
        document.getElementById('projectStatusModal').style.display = 'none';
    });

    document.getElementById('saveProjectStatusUpdateBtn')?.addEventListener('click', async () => {
        const id = document.getElementById('statusProjId').value;
        const newStatus = document.getElementById('updateProjectStatus').value;
        const newStart = document.getElementById('updateProjectStart').value;
        const newEnd = document.getElementById('updateProjectEnd').value;
        const reason = document.getElementById('updateProjectReason').value;
        const isTransition = document.getElementById('isWorkflowTransition')?.value === 'true';
        const isReschedule = document.getElementById('isWorkflowReschedule')?.value === 'true';

        if (!reason) {
            alert('Please provide a ' + (isTransition ? 'completion note' : (isReschedule ? 'reason for backtrack' : 'reason for the update')));
            return;
        }

        try {
            const res = await fetch(`http://localhost:3002/api/projects/${id}`);
            const proj = await res.json();
            
            const oldStatus = proj.status;
            const oldStart = proj.start;
            const oldEnd = proj.end;
            const oldStepIndex = proj.currentStepIndex || 0;
            
            proj.status = newStatus;
            proj.start = newStart;
            proj.end = newEnd;
            
            if (!proj.statusHistory) proj.statusHistory = [];
            
            if (isTransition) {
                const nextIndex = oldStepIndex + 1;
                if (nextIndex < PROJECT_STEPS.length) {
                    proj.currentStepIndex = nextIndex;
                    proj.statusHistory.push({
                        timestamp: new Date().toLocaleString(),
                        type: 'workflow-transition',
                        prevStep: PROJECT_STEPS[oldStepIndex],
                        newStep: PROJECT_STEPS[nextIndex],
                        reason: reason,
                        newStart: newStart,
                        newEnd: newEnd
                    });
                }
            } else if (isReschedule) {
                const prevIndex = Math.max(0, oldStepIndex - 1);
                proj.currentStepIndex = prevIndex;
                proj.statusHistory.push({
                    timestamp: new Date().toLocaleString(),
                    type: 'workflow-backtrack',
                    prevStep: PROJECT_STEPS[oldStepIndex],
                    newStep: PROJECT_STEPS[prevIndex],
                    prevEnd: oldEnd,
                    newEnd: newEnd,
                    reason: reason
                });
            } else {
                proj.statusHistory.push({
                    timestamp: new Date().toLocaleString(),
                    prevStatus: oldStatus,
                    newStatus: newStatus,
                    prevStart: oldStart,
                    newStart: newStart,
                    prevEnd: oldEnd,
                    newEnd: newEnd,
                    reason: reason
                });
            }

            await fetch(`http://localhost:3002/api/projects/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(proj)
            });

            document.getElementById('projectStatusModal').style.display = 'none';
            loadProjects();
            if (window.refreshDashboardData) window.refreshDashboardData();
        } catch (e) {
            alert('Error updating project');
        }
    });

    // --- Lead to Project Conversion Handlers ---
    document.getElementById('closeLeadToProjectModal')?.addEventListener('click', () => {
        document.getElementById('leadToProjectModal').style.display = 'none';
        if (typeof loadLeads === 'function') loadLeads(); 
    });
    document.getElementById('cancelLeadToProjectModal')?.addEventListener('click', () => {
        document.getElementById('leadToProjectModal').style.display = 'none';
        if (typeof loadLeads === 'function') loadLeads();
    });

    document.getElementById('confirmLeadToProjectBtn')?.addEventListener('click', async () => {
        const leadId = document.getElementById('convertLeadId').value;
        const startDate = document.getElementById('convertProjectStart').value;
        const endDate = document.getElementById('convertProjectEnd').value;
        const amount = document.getElementById('convertProjectAmount').value;
        const notes = document.getElementById('convertProjectNotes').value;
        const type = document.getElementById('convertProjectType').value;

        if (!startDate || !endDate || !amount || !notes) {
            alert('Please fill in all required fields');
            return;
        }

        try {
            const btn = document.getElementById('confirmLeadToProjectBtn');
            setBtnLoading(btn, true, 'Converting...');

            // 1. Get Lead Data
            const leadRes = await fetch(`http://localhost:3002/api/leads/${leadId}`);
            if (!leadRes.ok) throw new Error('Lead not found');
            const lead = await leadRes.json();

            // 2. Create Project
            const projectData = {
                id: 'PRJ-' + Date.now(), 
                name: lead.name,
                client: lead.name,
                department: 'Fabrication',
                city: lead.city || lead.address || '',
                state: lead.state || '',
                clientPhone: lead.phone || '',
                currentStepIndex: 0,
                status: 'planning',
                start: startDate,
                end: endDate,
                projectType: type,
                kw: parseFloat(lead.requirementKw || 0),
                budget: parseFloat(amount) || 0,
                description: notes,
                lead: 'Fabrication Team',
                createdAt: new Date().toISOString(),
                statusHistory: [{
                    status: 'Converted',
                    timestamp: new Date().toLocaleString(),
                    reason: 'Lead converted to project: ' + notes,
                    prevStart: '--',
                    prevEnd: '--',
                    newStart: startDate,
                    newEnd: endDate
                }]
            };

            const projRes = await fetch('http://localhost:3002/api/projects', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(projectData)
            });

            if (projRes.ok) {
                // 3. Update Lead Status to 'won'
                lead.status = 'won';
                await fetch(`http://localhost:3002/api/leads/${leadId}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(lead)
                });

                document.getElementById('leadToProjectModal').style.display = 'none';
                alert('Project created successfully and assigned to Fabrication!');

                if (window.loadLeads) window.loadLeads();
                if (window.loadProjects) window.loadProjects();
                if (window.refreshDashboardData) window.refreshDashboardData();
                
                const projectsNavItem = document.querySelector('.nav-item[data-view="projects"]');
                if (projectsNavItem) projectsNavItem.click();
            } else {
                const err = await projRes.json();
                alert('Error creating project: ' + (err.error || 'Server error'));
            }
        } catch (e) {
            console.error('Critical error during lead conversion:', e);
            alert('Error converting lead to project: ' + e.message);
        } finally {
            const btn = document.getElementById('confirmLeadToProjectBtn');
            setBtnLoading(btn, false);
        }
    });

    const saveProjectBtn = document.getElementById('saveProjectBtn');
    if (saveProjectBtn) {
        saveProjectBtn.addEventListener('click', async () => {
            const projData = {
                id: document.getElementById('projectId').value || 'PRJ-' + Date.now(),
                name: document.getElementById('projectName').value,
                client: document.getElementById('projectClient').value,
                department: document.getElementById('projectDepartment')?.value || '',
                city: document.getElementById('projectCity')?.value || '',
                state: document.getElementById('projectState')?.value || '',
                status: document.getElementById('projectStatus').value,
                start: document.getElementById('projectStart').value,
                end: document.getElementById('projectEnd').value,
                kw: parseFloat(document.getElementById('projectKw')?.value || 0),
                projectType: document.getElementById('projectCategory')?.value || 'Residential',
                budget: document.getElementById('projectBudget').value,
                lead: document.getElementById('projectLead').value,
                clientPhone: document.getElementById('projectPhone').value,
                description: document.getElementById('projectDesc').value,
                currentStepIndex: parseInt(document.getElementById('projectWorkflowStep')?.value || 0)
            };

            if (!projData.name) {
                alert('Please enter project name');
                return;
            }

            try {
                setBtnLoading(saveProjectBtn, true, 'Saving...');
                const method = document.getElementById('projectId').value ? 'PUT' : 'POST';
                const url = method === 'PUT' ? `http://localhost:3002/api/projects/${projData.id}` : 'http://localhost:3002/api/projects';
                
                const res = await fetch(url, {
                    method: method,
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(projData)
                });

                if (res.ok) {
                    hideProjectModal();
                    loadProjects();
                    refreshDashboardData();
                } else {
                    try {
                        const errData = await res.json();
                        alert('Server error saving project: ' + (errData.error || errData.message || res.status));
                    } catch (e) {
                        alert('Server error saving project: ' + res.status);
                    }
                }
            } catch (e) {
                console.error('Error saving project:', e);
                alert('Error saving project. Connection error?');
            } finally {
                setBtnLoading(saveProjectBtn, false);
            }
        });
    }

    // --- Workflow Step Transition Logic ---
    window.moveToNextStep = async (projectId) => {
        openProjectStatusModal(projectId, true);
    };

    window.editProject = async (id) => {
        try {
            const res = await fetch(`http://localhost:3002/api/projects/${id}`);
            const proj = await res.json();
            
            document.getElementById('projectId').value = proj.id;
            document.getElementById('projectName').value = proj.name;
            document.getElementById('projectClient').value = proj.client;
            const deptEl = document.getElementById('projectDepartment');
            const cityEl = document.getElementById('projectCity');
            const stateEl = document.getElementById('projectState');
            if (deptEl) deptEl.value = proj.department || '';
            if (cityEl) cityEl.value = proj.city || '';
            if (stateEl) stateEl.value = proj.state || '';
            document.getElementById('projectStatus').value = proj.status;
            document.getElementById('projectStart').value = proj.start || '';
            document.getElementById('projectEnd').value = proj.end || '';
            if (document.getElementById('projectKw')) document.getElementById('projectKw').value = proj.kw || 0;
            if (document.getElementById('projectCategory')) document.getElementById('projectCategory').value = proj.projectType || 'Residential';
            document.getElementById('projectBudget').value = proj.budget || '';
            document.getElementById('projectLead').value = proj.lead;
            if (document.getElementById('projectPhone')) document.getElementById('projectPhone').value = proj.clientPhone || '';
            document.getElementById('projectDesc').value = proj.description;
            const stepEl = document.getElementById('projectWorkflowStep');
            if (stepEl) stepEl.value = proj.currentStepIndex || 0;
            
            document.getElementById('projectModalTitle').textContent = 'Edit Project';
            const sub = document.getElementById('projectModalSubtext');
            if (sub) sub.textContent = 'Update project details';
            document.getElementById('projectModal').style.display = 'flex';
        } catch (e) {
            alert('Error loading project data');
        }
    };

    window.deleteProject = async (id) => {
        if (!confirm('Are you sure you want to delete this project?')) return;
        try {
            const res = await fetch(`http://localhost:3002/api/projects/${id}`, { method: 'DELETE' });
            if (res.ok) {
                // Also delete associated transactions
                const toDelete = allTransactions.filter(t => t.projectId === id);
                for (const t of toDelete) {
                    await fetch(`http://localhost:3002/api/transactions/${t.id}`, { method: 'DELETE' });
                }
                loadProjects();
                refreshDashboardData();
            }
        } catch (e) {
            alert('Error deleting project');
        }
    };

    // --- PROJECT FINANCE LOGIC ---
    window.showProjectFinance = (projectId) => {
        const proj = allProjects.find(p => p.id === projectId);
        if (!proj) return;

        currentFinanceProjectId = projectId;
        document.getElementById('financeProjectName').textContent = proj.name;
        document.getElementById('financeProjectClient').textContent = proj.client || 'Internal Project';
        
        showView('projectFinanceView');
        renderTransactions(projectId);
    };

    function renderTransactions(projectId) {
        const proj = allProjects.find(p => p.id === projectId);
        const transactions = allTransactions.filter(t => t.projectId === projectId);
        const tbody = document.getElementById('transactionListBody');
        const emptyState = document.getElementById('transactionEmptyState');
        
        const totalContract = parseFloat(proj.budget || 0);
        const totalPaid = transactions.reduce((sum, t) => sum + parseFloat(t.amount || 0), 0);
        const pending = totalContract - totalPaid;
        
        // Calculate percentage for donut
        const percentage = totalContract > 0 ? Math.min(100, Math.round((totalPaid / totalContract) * 100)) : 0;

        document.getElementById('financeTotalAmount').textContent = '₹ ' + totalContract.toLocaleString();
        document.getElementById('financePaidAmount').textContent = '₹ ' + totalPaid.toLocaleString();
        document.getElementById('financePendingAmount').textContent = '₹ ' + pending.toLocaleString();
        
        // Update Donut Chart
        const meter = document.getElementById('financeDonutMeter');
        const percentText = document.getElementById('financePaidPercentage');
        if (meter) {
            const circumference = 314; // 2 * PI * r (r=50)
            const offset = circumference - (percentage / 100) * circumference;
            meter.style.strokeDashoffset = offset;
        }
        if (percentText) percentText.textContent = percentage + '%';
        if (document.getElementById('financeProjectStatus')) {
            document.getElementById('financeProjectStatus').textContent = proj.status || 'In Progress';
        }

        if (!tbody) return;
        
        if (transactions.length === 0) {
            tbody.innerHTML = '';
            if (emptyState) emptyState.style.display = 'block';
            return;
        }
        
        if (emptyState) emptyState.style.display = 'none';

        tbody.innerHTML = transactions.sort((a,b) => new Date(b.date) - new Date(a.date)).map((t, index) => {
            const methodClass = (t.paymentMethod || '').toLowerCase().includes('upi') ? 'upi' : 
                               (t.paymentMethod || '').toLowerCase().includes('cash') ? 'cash' :
                               (t.paymentMethod || '').toLowerCase().includes('bank') ? 'bank' : 'cheque';
            
            return `
                <tr class="staggered-row" style="animation-delay: ${index * 0.1}s; background:white; border-radius:12px; box-shadow:0 2px 10px rgba(0,0,0,0.01);">
                    <td style="padding:18px 25px; font-weight:700; color:#1e293b; border-bottom:1px solid #f8fafc;">${formatDate(t.date)}</td>
                    <td style="font-weight:800; color:#10b981; font-size:16px; border-bottom:1px solid #f8fafc;">₹ ${parseFloat(t.amount).toLocaleString()}</td>
                    <td style="border-bottom:1px solid #f8fafc;">
                        <span class="payment-badge ${methodClass}">
                            <i class="ri-${methodClass === 'upi' ? 'qr-code-line' : methodClass === 'cash' ? 'hand-coin-line' : 'bank-line'}"></i>
                            ${t.paymentMethod}
                        </span>
                    </td>
                    <td style="font-weight:600; color:#475569; border-bottom:1px solid #f8fafc;">${t.referenceNumber || '--'}</td>
                    <td style="font-size:13px; color:#64748b; border-bottom:1px solid #f8fafc;">${t.notes || '--'}</td>
                    <td style="text-align:right; padding-right:25px; border-bottom:1px solid #f8fafc;">
                        <button class="tbl-btn delete" onclick="deleteTransaction('${t.id}')" style="background:#fff1f2; color:#ef4444; border:none; width:34px; height:34px; border-radius:10px; cursor:pointer; transition:all 0.2s;">
                            <i class="ri-delete-bin-line"></i>
                        </button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    const transModal = document.getElementById('transactionModal');
    window.openTransactionModal = (transId = null) => {
        const form = document.getElementById('transactionForm');
        form.reset();
        document.getElementById('transId').value = '';
        document.getElementById('transProjectId').value = currentFinanceProjectId;
        document.getElementById('transDate').value = new Date().toISOString().split('T')[0];
        document.getElementById('transReference').value = '';
        document.getElementById('transRefGroup').style.display = 'none';

        if (transId) {
            const t = allTransactions.find(x => x.id === transId);
            if (t) {
                document.getElementById('transId').value = t.id;
                document.getElementById('transAmount').value = t.amount;
                document.getElementById('transDate').value = t.date;
                document.getElementById('transMethod').value = t.paymentMethod;
                document.getElementById('transNotes').value = t.notes || '';
                document.getElementById('transReference').value = t.referenceNumber || '';
                updateReferenceField(t.paymentMethod);
            }
        }
        
        if (transModal) transModal.style.display = 'flex';
    };

    const hideTransModal = () => { if (transModal) transModal.style.display = 'none'; };
    document.getElementById('closeTransactionModal')?.addEventListener('click', hideTransModal);
    document.getElementById('cancelTransactionModal')?.addEventListener('click', hideTransModal);

    document.getElementById('saveTransactionBtn')?.addEventListener('click', async () => {
        const data = {
            id: document.getElementById('transId').value || 'TRN-' + Date.now(),
            projectId: document.getElementById('transProjectId').value,
            amount: parseFloat(document.getElementById('transAmount').value),
            date: document.getElementById('transDate').value,
            paymentMethod: document.getElementById('transMethod').value,
            referenceNumber: document.getElementById('transReference').value,
            notes: document.getElementById('transNotes').value
        };


        if (!data.amount || !data.date) {
            alert('Please enter amount and date');
            return;
        }

        if ((data.paymentMethod === 'UPI' || data.paymentMethod === 'Cheque') && !data.referenceNumber) {
            alert(`Please enter ${data.paymentMethod === 'UPI' ? 'UTR' : 'Cheque'} Number`);
            return;
        }

        try {
            const btn = document.getElementById('saveTransactionBtn');
            setBtnLoading(btn, true, 'Recording...');
            
            const method = document.getElementById('transId').value ? 'PUT' : 'POST';
            const url = method === 'PUT' ? `http://localhost:3002/api/transactions/${data.id}` : 'http://localhost:3002/api/transactions';
            
            const res = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });

            if (res.ok) {
                hideTransModal();
                await Promise.all([loadTransactions(), loadProjects()]);
                
                // WhatsApp Success Modal Logic
                const proj = allProjects.find(p => p.id === data.projectId);
                if (proj && proj.clientPhone) {
                    const projectTransactions = allTransactions.filter(t => t.projectId === data.projectId);
                    const totalPaid = projectTransactions.reduce((sum, t) => sum + parseFloat(t.amount || 0), 0);
                    const totalContract = parseFloat(proj.budget || 0);
                    const pendingBalance = totalContract - totalPaid;

                    // Support for tabular format in WA (monospaced)
                    const historyTable = projectTransactions
                        .sort((a,b) => new Date(a.date) - new Date(b.date))
                        .map(t => `${formatDate(t.date).padEnd(12)} | ₹${parseFloat(t.amount).toLocaleString().padStart(10)}`)
                        .join('\n');

                    const msg = `Hi ${proj.client || 'Client'},\n\nWe have received your payment of ₹${data.amount.toLocaleString()} for project "${proj.name}".\n\n*Payment History:*\n\`\`\`\nDate         | Amount     \n-------------|------------\n${historyTable}\n\`\`\`\n\n*Summary:*\n- Total Project: ₹${totalContract.toLocaleString()}\n- Total Paid: ₹${totalPaid.toLocaleString()}\n- *Pending Balance: ₹${pendingBalance.toLocaleString()}*\n\nThank you for choosing SmartGrid Energy!`;

                    
                    document.getElementById('whatsappSuccessMessage').innerHTML = `Installment recorded for <strong>${proj.client || 'Client'}</strong>.<br>Pending Balance: <strong>₹${pendingBalance.toLocaleString()}</strong>`;
                    
                    const successModal = document.getElementById('whatsappSuccessModal');
                    const sendBtn = document.getElementById('sendWhatsappFinalBtn');
                    const closeBtn = document.getElementById('closeWhatsappSuccessModal');
                    
                    successModal.style.display = 'flex';
                    
                    // Direct user gesture trigger
                    sendBtn.onclick = () => {
                        window.open(`https://wa.me/91${proj.clientPhone}?text=${encodeURIComponent(msg)}`, '_blank');
                        successModal.style.display = 'none';
                    };
                    
                    closeBtn.onclick = () => {
                        successModal.style.display = 'none';
                    };
                } else {
                    // Normal success if no phone
                    refreshDashboardData();
                }
            } else {
                alert('Error saving transaction');
            }
        } catch (e) {
            alert('Error saving transaction');
        } finally {
            setBtnLoading(document.getElementById('saveTransactionBtn'), false);
        }
    });

    window.deleteTransaction = async (id) => {
        if (!confirm('Delete this installment record?')) return;
        try {
            const res = await fetch(`http://localhost:3002/api/transactions/${id}`, { method: 'DELETE' });
            if (res.ok) loadTransactions();
        } catch (e) {
            alert('Error deleting transaction');
        }
    };

    const updateReferenceField = (method) => {
        const group = document.getElementById('transRefGroup');
        const label = document.getElementById('transRefLabel');
        const input = document.getElementById('transReference');
        const icon = document.getElementById('transRefIcon');
        
        if (!group) return;

        if (method === 'UPI' || method === 'Cheque') {
            group.style.display = 'block';
            label.textContent = method === 'UPI' ? 'UTR Number *' : 'Cheque Number *';
            input.placeholder = method === 'UPI' ? 'Enter UTR number' : 'Enter cheque number';
            if (icon) {
                icon.className = method === 'UPI' ? 'ri-qr-code-line' : 'ri-hashtag';
            }
            input.required = true;
        } else {
            group.style.display = 'none';
            input.required = false;
        }
    };

    document.getElementById('transMethod')?.addEventListener('change', (e) => {
        updateReferenceField(e.target.value);
    });

    // --- PROJECT PERFORMANCE LOGIC ---
    window.loadProjectPerformance = async () => {
        try {
            const res = await fetch('http://localhost:3002/api/projects');
            const projects = await res.json();
            renderProjectPerformance(projects);
        } catch (e) {
            console.error('Error loading project performance:', e);
        }
    };

    function renderProjectPerformance(projects) {
        const now = new Date();
        const currentMonth = now.getMonth();
        const currentYear = now.getFullYear();

        const startedThisMonth = projects.filter(p => {
            if (!p.start) return false;
            const d = new Date(p.start);
            return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
        });

        const completedThisMonth = projects.filter(p => {
            if (p.status !== 'completed' || !p.end) return false;
            const d = new Date(p.end);
            return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
        });

        const overdueProjects = projects.filter(p => {
            if (p.status === 'completed' || !p.end) return false;
            const endD = new Date(p.end);
            const startOfThisMonth = new Date(currentYear, currentMonth, 1);
            return endD < startOfThisMonth;
        });

        // Current month pending = active projects started this month OR overdue from previous
        const pendingThisMonth = projects.filter(p => {
            if (p.status === 'completed') return false;
            if (!p.start) return true;
            const d = new Date(p.start);
            const monthEnd = new Date(currentYear, currentMonth + 1, 0);
            return d <= monthEnd;
        });

        document.getElementById('projPerfStarted').textContent = startedThisMonth.length;
        document.getElementById('projPerfCompleted').textContent = completedThisMonth.length;
        document.getElementById('projPerfPending').textContent = pendingThisMonth.length;
        document.getElementById('projPerfOverdue').textContent = overdueProjects.length;

        // NEW: Render Charts & Depth Table
        renderProjectCharts(projects);
        renderProjectTypeChart(projects);
        renderKwDistributionChart(projects);
        renderCompletedProjectsDepth(projects);

        const tbody = document.getElementById('projPerfRankingsBody');
        if (!tbody) return;

        if (projects.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:20px;">No projects found</td></tr>';
            return;
        }

        tbody.innerHTML = projects.sort((a,b) => (b.currentStepIndex || 0) - (a.currentStepIndex || 0)).map(proj => {
            const currentStep = proj.currentStepIndex || 0;
            const progressPercent = Math.round((currentStep / (PROJECT_STEPS.length - 1)) * 100);
            const statusClass = proj.status || 'planning';
            
            return `
                <tr>
                    <td style="padding:15px 20px;">
                        <div style="display:flex; align-items:center; gap:12px;">
                            <div style="width:36px; height:36px; border-radius:8px; background:#f1f5f9; color:#6366f1; display:flex; align-items:center; justify-content:center; font-size:18px;"><i class="ri-folder-line"></i></div>
                            <div>
                                <div style="font-weight:700; color:#1e293b;">${proj.name}</div>
                                <div style="font-size:12px; color:#64748b;">${proj.client || 'Internal'}</div>
                            </div>
                        </div>
                    </td>
                    <td>
                        <div style="font-size:12px; font-weight:600; color:#475569;">${PROJECT_STEPS[currentStep]}</div>
                        <div style="font-size:10px; color:#94a3b8;">Step ${currentStep + 1} of ${PROJECT_STEPS.length}</div>
                    </td>
                    <td>
                        <div style="width:120px; height:6px; background:#f1f5f9; border-radius:10px; overflow:hidden;">
                            <div style="width:${progressPercent}%; height:100%; background:linear-gradient(90deg, #6366f1, #8b5cf6); border-radius:10px;"></div>
                        </div>
                    </td>
                    <td><span style="font-weight:700; color:#1e293b;">${progressPercent}%</span></td>
                    <td>
                        <div style="display:flex; align-items:center; gap:8px;">
                            <div style="width:24px; height:24px; border-radius:50%; background:#eef2ff; color:#6366f1; display:flex; align-items:center; justify-content:center; font-size:10px; font-weight:700;">${(proj.lead || 'U')[0]}</div>
                            <span style="font-size:12px; color:#475569;">${proj.lead || 'Unassigned'}</span>
                        </div>
                    </td>
                    <td><span class="proj-status-badge ${statusClass}">${statusClass.toUpperCase()}</span></td>
                </tr>
            `;
        }).join('');
    }

    function renderProjectCharts(projects) {
        const ctx = document.getElementById('projPerfChart');
        if (!ctx) return;
        const now = new Date();
        const year = parseInt(document.getElementById('projPerfYearFilter')?.value || now.getFullYear());
        const labels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        const startedData = new Array(12).fill(0);
        const completedData = new Array(12).fill(0);
        projects.forEach(p => {
            if (p.start) {
                const s = new Date(p.start);
                if (s.getFullYear() === year) startedData[s.getMonth()]++;
            }
            if (p.status === 'completed' && p.end) {
                const e = new Date(p.end);
                if (e.getFullYear() === year) completedData[e.getMonth()]++;
            }
        });
        if (projPerfChart) projPerfChart.destroy();
        projPerfChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'Started Projects',
                        data: startedData,
                        borderColor: '#6366f1',
                        backgroundColor: 'rgba(99, 102, 241, 0.1)',
                        fill: true,
                        tension: 0.4,
                        borderWidth: 3,
                        pointRadius: 4,
                        pointBackgroundColor: '#fff'
                    },
                    {
                        label: 'Completed Projects',
                        data: completedData,
                        borderColor: '#10b981',
                        backgroundColor: 'rgba(16, 185, 129, 0.1)',
                        fill: true,
                        tension: 0.4,
                        borderWidth: 3,
                        pointRadius: 4,
                        pointBackgroundColor: '#fff'
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'top', labels: { usePointStyle: true, font: { weight: '600' } } },
                    tooltip: { mode: 'index', intersect: false }
                },
                scales: {
                    y: { beginAtZero: true, grid: { color: '#f1f5f9' }, ticks: { precision: 0 } },
                    x: { grid: { display: false } }
                }
            }
        });
    }

    function renderCompletedProjectsDepth(projects) {
        const tbody = document.getElementById('projPerfDepthBody');
        if (!tbody) return;
        const completed = projects.filter(p => p.status === 'completed' && p.start && p.end);
        if (completed.length === 0) {
            tbody.innerHTML = `<tr class="empty-row"><td colspan="6"><div class="perf-empty-state"><i class="ri-timer-flash-line"></i><h4>No Delivery Data</h4><p>Complete projects to see cycle time analytics.</p></div></td></tr>`;
            return;
        }
        tbody.innerHTML = completed.sort((a,b) => new Date(b.end) - new Date(a.end)).map(p => {
            const startD = new Date(p.start);
            const endD = new Date(p.end);
            const diffDays = Math.ceil(Math.abs(endD - startD) / (1000 * 60 * 60 * 24)) || 1;
            return `
                <tr>
                    <td style="padding:15px 20px;">
                        <div style="font-weight:700; color:#1e293b;">${p.name}</div>
                        <div style="font-size:11px; color:#64748b;">${p.client || ''}</div>
                    </td>
                    <td style="font-weight:700; color:#6366f1;">${p.kw || '--'} kW</td>
                    <td style="color:#475569; font-weight:500;">${p.start}</td>
                    <td style="color:#475569; font-weight:500;">${p.end}</td>
                    <td><span style="background:#f1f5f9; padding:4px 8px; border-radius:6px; font-weight:700; font-size:13px; color:#334155;">${diffDays} Days</span></td>
                    <td>
                         <div style="display:flex; align-items:center; gap:8px;">
                            <div style="width:24px; height:24px; border-radius:50%; background:#eef2ff; color:#6366f1; display:flex; align-items:center; justify-content:center; font-size:10px; font-weight:700;">${(p.lead || 'U')[0]}</div>
                            <span style="font-size:12px; color:#475569;">${p.lead || 'Unassigned'}</span>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    }

    function renderProjectTypeChart(projects) {
        const ctx = document.getElementById('projTypeChart');
        if (!ctx) return;

        const now = new Date();
        const year = parseInt(document.getElementById('projPerfYearFilter')?.value || now.getFullYear());
        const month = now.getMonth();

        const types = ["Residential", "Industrial", "Commercial", "Housing Society", "Open Access"];
        const typeCounts = new Array(types.length).fill(0);

        projects.forEach(p => {
            const date = p.start ? new Date(p.start) : (p.end ? new Date(p.end) : null);
            if (date && date.getFullYear() === year && date.getMonth() === month) {
                const idx = types.indexOf(p.projectType);
                if (idx !== -1) typeCounts[idx]++;
            }
        });

        if (projTypeChart) projTypeChart.destroy();

        projTypeChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: types,
                datasets: [{
                    data: typeCounts,
                    backgroundColor: ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'],
                    borderWidth: 2,
                    hoverOffset: 15
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '65%',
                plugins: {
                    legend: { position: 'bottom', labels: { boxWidth: 12, padding: 15, font: { weight: '600' } } }
                }
            }
        });
    }

    function renderKwDistributionChart(projects) {
        const ctx = document.getElementById('projKwDistChart');
        if (!ctx) return;

        const completed = projects.filter(p => p.status === 'completed');
        const labels = ["< 3kW", "3kW - 5kW", "5kW - 10kW", "10kW+"];
        const counts = [0, 0, 0, 0];

        completed.forEach(p => {
            const kw = p.kw || 0;
            if (kw < 3) counts[0]++;
            else if (kw <= 5) counts[1]++;
            else if (kw <= 10) counts[2]++;
            else counts[3]++;
        });

        if (projKwDistChart) projKwDistChart.destroy();

        projKwDistChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: counts,
                    backgroundColor: ['#e2e8f0', '#94a3b8', '#475569', '#1e293b'],
                    borderWidth: 2,
                    hoverOffset: 15
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '65%',
                plugins: {
                    legend: { position: 'bottom', labels: { boxWidth: 12, padding: 15, font: { weight: '600' } } }
                }
            }
        });
    }

    // Project filter listeners
    ['projectClientFilter', 'projectNameFilter', 'projectCityFilter', 'projectStateFilter', 'projectHeadFilter', 'projectPhaseFilter'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('change', applyProjectFilters);
    });

    document.getElementById('projPerfYearFilter')?.addEventListener('change', () => {
        if (allProjects) renderProjectCharts(allProjects);
    });
    // Project search input listner removed
    const projectClearFilters = document.getElementById('projectClearAllFilters');
    if (projectClearFilters) {
        projectClearFilters.addEventListener('click', () => {
            ['projectClientFilter', 'projectNameFilter', 'projectCityFilter', 'projectStateFilter', 'projectHeadFilter', 'projectPhaseFilter'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.value = '';
            });
            populateProjectFilterDropdowns(allProjects);
            applyProjectFilters();
        });
    }
    const projectSelectBtn = document.getElementById('projectSelectProjectsBtn');
    if (projectSelectBtn) {
        projectSelectBtn.addEventListener('click', () => document.getElementById('openAddProjectModal')?.click());
    }

    // ---------------------------------------------------
    //  LEAVE MANAGEMENT
    // ---------------------------------------------------
    
    const hideLeaveModal = setupModuleModal('leaveModal', 'openApplyLeaveModal', 'closeLeaveModal', 'cancelLeaveModal');
    
    async function loadLeaves() {
        try {
            const res = await fetch('http://localhost:3002/api/leaves');
            const data = await res.json();
            renderLeaveTable(data);
        } catch (e) {
            console.error('Error loading leaves:', e);
        }
    }

    function renderLeaveTable(leaves) {
        const tbody = document.getElementById('leaveTableBody');
        if (!tbody) return;

        if (leaves.length === 0) {
            tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:20px;">No leave requests found</td></tr>';
            return;
        }

        tbody.innerHTML = leaves.map((lv, i) => {
            const statusClass = lv.status || 'pending';
            return `
                <tr>
                    <td>${i + 1}</td>
                    <td><span style="font-weight:600;">${lv.employee}</span></td>
                    <td>${lv.type || 'Casual'}</td>
                    <td>${lv.from || '--'}</td>
                    <td>${lv.to || '--'}</td>
                    <td>${calculateDays(lv.from, lv.to)}</td>
                    <td>${lv.reason || 'N/A'}</td>
                    <td><span class="badge ${statusClass}">${statusClass}</span></td>
                    <td>
                        <div style="display:flex; gap:5px;">
                            <button class="tbl-btn edit" onclick="editLeave('${lv.id}')"><i class="ri-edit-line"></i></button>
                            <button class="tbl-btn delete" onclick="deleteLeave('${lv.id}')"><i class="ri-delete-bin-line"></i></button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    }

    function calculateDays(from, to) {
        if (!from || !to) return 0;
        const d1 = new Date(from);
        const d2 = new Date(to);
        const diff = Math.abs(d2 - d1);
        return Math.ceil(diff / (1000 * 60 * 60 * 24)) + 1;
    }

    const saveLeaveBtn = document.getElementById('saveLeaveBtn');
    if (saveLeaveBtn) {
        saveLeaveBtn.addEventListener('click', async () => {
            const leaveData = {
                id: document.getElementById('leaveId').value || 'LEV-' + Date.now(),
                employee: document.getElementById('leaveEmployee').value,
                type: document.getElementById('leaveType').value,
                from: document.getElementById('leaveFrom').value,
                to: document.getElementById('leaveTo').value,
                reason: document.getElementById('leaveReason').value,
                status: 'pending' // Default status for new requests
            };

            if (!leaveData.employee || !leaveData.from || !leaveData.to) {
                alert('Please fill in required fields');
                return;
            }

            try {
                setBtnLoading(saveLeaveBtn, true, 'Submitting...');
                const method = document.getElementById('leaveId').value ? 'PUT' : 'POST';
                const url = method === 'PUT' ? `http://localhost:3002/api/leaves/${leaveData.id}` : 'http://localhost:3002/api/leaves';
                
                const res = await fetch(url, {
                    method: method,
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(leaveData)
                });

                if (res.ok) {
                    hideLeaveModal();
                    loadLeaves();
                    refreshDashboardData();
                } else {
                    alert('Error saving leave request.');
                }
            } catch (e) {
                console.error('Error saving leave:', e);
                alert('Connection error.');
            } finally {
                setBtnLoading(saveLeaveBtn, false);
            }
        });
    }

    window.editLeave = async (id) => {
        try {
            const res = await fetch(`http://localhost:3002/api/leaves/${id}`);
            const lv = await res.json();
            
            document.getElementById('leaveId').value = lv.id;
            document.getElementById('leaveEmployee').value = lv.employee;
            document.getElementById('leaveType').value = lv.type;
            document.getElementById('leaveFrom').value = lv.from;
            document.getElementById('leaveTo').value = lv.to;
            document.getElementById('leaveReason').value = lv.reason;
            
            document.getElementById('leaveModal').style.display = 'flex';
        } catch (e) {
            alert('Error loading leave data');
        }
    };

    window.deleteLeave = async (id) => {
        if (!confirm('Are you sure you want to delete this leave request?')) return;
        try {
            const res = await fetch(`http://localhost:3002/api/leaves/${id}`, { method: 'DELETE' });
            if (res.ok) {
                loadLeaves();
                refreshDashboardData();
            }
        } catch (e) {
            alert('Error deleting leave');
        }
    };

    // ---------------------------------------------------
    //  PAYROLL MANAGEMENT

    // ---------------------------------------------------
    //  SUPPORT TICKETS
    // ---------------------------------------------------
    
    const hideTicketModal = setupModuleModal('ticketModal', 'openAddTicketModal', 'closeTicketModal', 'cancelTicketModal');
    
    async function loadTickets() {
        try {
            const res = await fetch('http://localhost:3002/api/support');
            const data = await res.json();
            renderTicketTable(data);
        } catch (e) {
            console.error('Error loading tickets:', e);
        }
    }

    function renderTicketTable(tickets) {
        const tbody = document.getElementById('ticketTableBody');
        if (!tbody) return;

        if (tickets.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:20px;">No support tickets found</td></tr>';
            return;
        }

        tbody.innerHTML = tickets.map(t => `
            <tr>
                <td><strong>${t.id}</strong></td>
                <td><span style="font-weight:600;">${t.subject}</span></td>
                <td>${t.submittedBy || 'N/A'}</td>
                <td>${t.assignedTo || 'Unassigned'}</td>
                <td><span class="badge ${t.priority || 'medium'}">${t.priority || 'medium'}</span></td>
                <td><span class="badge ${t.status || 'open'}">${t.status || 'open'}</span></td>
                <td>${t.date || new Date().toLocaleDateString()}</td>
                <td>
                    <div style="display:flex; gap:5px;">
                        <button class="tbl-btn edit" onclick="editTicket('${t.id}')"><i class="ri-edit-line"></i></button>
                        <button class="tbl-btn delete" onclick="deleteTicket('${t.id}')"><i class="ri-delete-bin-line"></i></button>
                    </div>
                </td>
            </tr>
        `).join('');
    }

    const saveTicketBtn = document.getElementById('saveTicketBtn');
    if (saveTicketBtn) {
        saveTicketBtn.addEventListener('click', async () => {
            const ticketData = {
                id: document.getElementById('ticketId').value || 'TKT-' + Math.floor(1000 + Math.random() * 9000),
                subject: document.getElementById('ticketSubject').value,
                submittedBy: document.getElementById('ticketSubmitter').value,
                assignedTo: document.getElementById('ticketAssignee').value,
                priority: document.getElementById('ticketPriority').value,
                status: document.getElementById('ticketStatus').value,
                description: document.getElementById('ticketDesc').value,
                date: new Date().toLocaleDateString()
            };

            if (!ticketData.subject || !ticketData.submittedBy) {
                alert('Please fill in required fields');
                return;
            }

            try {
                setBtnLoading(saveTicketBtn, true, 'Submitting...');
                const method = document.getElementById('ticketId').value ? 'PUT' : 'POST';
                const url = method === 'PUT' ? `http://localhost:3002/api/support/${ticketData.id}` : 'http://localhost:3002/api/support';
                
                const res = await fetch(url, {
                    method: method,
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(ticketData)
                });

                if (res.ok) {
                    hideTicketModal();
                    loadTickets();
                    refreshDashboardData();
                } else {
                    alert('Error saving ticket changes.');
                }
            } catch (e) {
                console.error('Error submitting ticket:', e);
                alert('Error submitting ticket. Connection error?');
            } finally {
                setBtnLoading(saveTicketBtn, false);
            }
        });
    }

    window.editTicket = async (id) => {
        try {
            const res = await fetch(`http://localhost:3002/api/support/${id}`);
            const t = await res.json();
            
            document.getElementById('ticketId').value = t.id;
            document.getElementById('ticketSubject').value = t.subject;
            document.getElementById('ticketSubmitter').value = t.submittedBy;
            document.getElementById('ticketAssignee').value = t.assignedTo;
            document.getElementById('ticketPriority').value = t.priority;
            document.getElementById('ticketStatus').value = t.status;
            document.getElementById('ticketDesc').value = t.description;
            
            document.getElementById('ticketModalTitle').textContent = 'Edit Ticket';
            document.getElementById('ticketModal').style.display = 'flex';
        } catch (e) {
            alert('Error loading ticket data');
        }
    };

    window.deleteTicket = async (id) => {
        if (!confirm('Are you sure you want to delete this ticket?')) return;
        try {
            const res = await fetch(`http://localhost:3002/api/support/${id}`, { method: 'DELETE' });
            if (res.ok) {
                loadTickets();
                refreshDashboardData();
            }
        } catch (e) {
            alert('Error deleting ticket');
        }
    };

    // ---------------------------------------------------
    //  TASK MANAGEMENT MODULE
    // ---------------------------------------------------
    
    async function loadTasks() {
        try {
            const res = await fetch('http://localhost:3002/api/tasks');
            const data = await res.json();
            renderTasksTable(data);
            updateTaskMiniStats(data);
        } catch (e) {
            console.error('Error loading tasks:', e);
        }
    }

    function renderTasksTable(tasks) {
        const tbody = document.getElementById('tasksTableBody');
        if (!tbody) return;

        if (tasks.length === 0) {
            tbody.innerHTML = `
                <tr class="empty-row">
                    <td colspan="7">
                        <div class="table-empty-state">
                            <div class="empty-icon-large"><i class="ri-clipboard-line"></i></div>
                            <h4>No Tasks Found</h4>
                            <p>Get started by creating your first task</p>
                        </div>
                    </td>
                </tr>`;
            const selectAll = document.getElementById('taskSelectAll');
            if (selectAll) selectAll.checked = false;
            return;
        }

        tbody.innerHTML = tasks.map(task => {
            const priorityClass = (task.priority || 'medium').toLowerCase();
            const statusClass = (task.status || 'pending').toLowerCase();
            return `
                <tr class="task-row" data-task-id="${task.id}">
                    <td><input type="checkbox" class="task-row-checkbox" data-task-id="${task.id}"></td>
                    <td><span class="task-id">#${task.id}</span></td>
                    <td>
                        <div class="task-info">
                            <span class="task-title-text">${task.title}</span>
                            <span class="task-dept">${task.department || 'General'}</span>
                        </div>
                    </td>
                    <td>
                        <div class="team-avatar-group">
                            ${(task.assignedEmployees || []).map(emp => `
                                <div class="avatar-small" title="${emp.name}">${emp.initial}</div>
                            `).join('') || '<div class="avatar-small empty">-</div>'}
                        </div>
                    </td>
                    <td>
                        <div class="task-timer">
                            <i class="ri-time-line"></i>
                            <span>${task.endDate || '--'}</span>
                        </div>
                    </td>
                    <td><span class="badge badge-status-clickable ${statusClass}" data-task-id="${task.id}" title="Click to change status">${statusClass}</span></td>
                    <td>
                        <div class="tbl-actions">
                            <button class="tbl-btn edit" onclick="editTask('${task.id}')"><i class="ri-edit-line"></i></button>
                            <button class="tbl-btn delete" onclick="deleteTask('${task.id}')"><i class="ri-delete-bin-line"></i></button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    }

    async function quickUpdateTaskStatus(taskId) {
        try {
            const res = await fetch(`http://localhost:3002/api/tasks/${taskId}`);
            const task = await res.json();
            const next = { pending: 'in-progress', 'in-progress': 'completed', completed: 'pending' };
            const newStatus = next[task.status || 'pending'] || 'pending';
            const putRes = await fetch(`http://localhost:3002/api/tasks/${taskId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...task, status: newStatus })
            });
            if (putRes.ok) loadTasks();
        } catch (e) { console.error('Error updating status:', e); }
    }

    // Task table event delegation (status click, select all, column sort)
    const taskTableContainer = document.querySelector('.task-table-container');
    if (taskTableContainer) {
        taskTableContainer.addEventListener('click', (e) => {
            const badge = e.target.closest('.badge-status-clickable');
            if (badge && badge.dataset.taskId) {
                e.preventDefault();
                quickUpdateTaskStatus(badge.dataset.taskId);
                return;
            }
            const sortTh = e.target.closest('th.sortable');
            if (sortTh && sortTh.dataset.sort) {
                const sortBy = document.getElementById('taskSortBy');
                if (!sortBy) return;
                const col = sortTh.dataset.sort;
                const map = { id: 'createdDate' };
                const field = map[col] || col;
                const current = sortBy.value;
                const [curField, curDir] = current.split('-');
                const newDir = (curField === field && curDir === 'asc') ? 'desc' : 'asc';
                const opt = [...sortBy.options].find(o => o.value === `${field}-${newDir}`);
                if (opt) { sortBy.value = opt.value; loadTasks(); }
            }
        });
    }
    document.getElementById('taskSelectAll')?.addEventListener('change', function() {
        document.querySelectorAll('.task-row-checkbox').forEach(cb => { cb.checked = this.checked; });
    });

    function updateTaskMiniStats(tasks) {
        const stats = {
            total: tasks.length,
            pending: tasks.filter(t => t.status === 'pending' || !t.status).length,
            inProgress: tasks.filter(t => t.status === 'in-progress').length,
            completed: tasks.filter(t => t.status === 'completed').length
        };
        
        const counts = document.querySelectorAll('.task-stat-card .stat-number');
        if (counts.length >= 4) {
            counts[0].textContent = stats.total;
            counts[1].textContent = stats.pending;
            counts[2].textContent = stats.inProgress;
            counts[3].textContent = stats.completed;
        }
    }

    window.editTask = async (id) => {
        try {
            const res = await fetch(`http://localhost:3002/api/tasks/${id}`);
            const task = await res.json();
            
            // Open modal
            const createTaskModal = document.getElementById('createTaskModal');
            createTaskModal.classList.add('active');
            
            // Update title
            const modalTitle = createTaskModal.querySelector('.modal-title');
            if (modalTitle) modalTitle.textContent = 'Edit Task';
            
            // Populate fields
            document.getElementById('editingTaskId').value = task.id;
            document.getElementById('taskTitle').value = task.title || '';
            document.getElementById('taskDescription').value = task.description || '';
            document.getElementById('taskDepartment').value = task.department || '';
            document.getElementById('taskPriority').value = task.priority || '';
            document.getElementById('recurringToggle').checked = !!task.recurring;
            document.getElementById('taskStartDate').value = task.startDate || '';
            document.getElementById('taskStartTime').value = task.startTime || '';
            document.getElementById('taskEndDate').value = task.endDate || '';
            document.getElementById('taskEndTime').value = task.endTime || '';
            document.getElementById('taskFollowUpDate').value = task.followUpDate || '';
            document.getElementById('taskFollowUpTime').value = task.followUpTime || '';
            
            // Handle recurring status text
            const recurringStatus = document.getElementById('recurringStatus');
            if (recurringStatus) {
                recurringStatus.textContent = task.recurring ? 'Enabled' : 'Disabled';
                recurringStatus.style.color = task.recurring ? '#9c27b0' : '#666';
            }

            // Populate employees list and selection
            const placeholder = createTaskModal.querySelector('.select-placeholder-box');
            if (placeholder) {
                const empRes = await fetch('http://localhost:3002/api/employees');
                const employees = await empRes.json();
                
                const assignedIds = (task.assignedEmployees || []).map(e => e.id);

                placeholder.innerHTML = `
                    <div class="employee-selection-grid">
                        ${employees.map(emp => {
                            const isSelected = assignedIds.includes(emp.id);
                            return `
                                <div class="employee-select-card ${isSelected ? 'selected' : ''}" data-emp-id="${emp.id}" onclick="this.classList.toggle('selected'); updateSelectedCount()">
                                    <div class="emp-avatar-mini">${emp.name[0]}</div>
                                    <div class="emp-info-mini">
                                        <span class="emp-name-mini">${emp.name}</span>
                                        <span class="emp-dept-mini">${emp.department}</span>
                                    </div>
                                    <div class="select-indicator"><i class="ri-check-line"></i></div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                `;
                window.updateSelectedCount();
            }

        } catch (e) {
            console.error('Error loading task data:', e);
            alert('Error loading task data');
        }
    };

    window.deleteTask = async (id) => {
        if (!confirm('Are you sure you want to delete this task?')) return;
        try {
            const res = await fetch(`http://localhost:3002/api/tasks/${id}`, { method: 'DELETE' });
            if (res.ok) {
                loadTasks();
                refreshDashboardData();
            }
        } catch (e) {
            alert('Error deleting task');
        }
    };

    // Special handling for Task sub-items (demo purpose)
    const subMenuItems = document.querySelectorAll('.submenu-item');
    subMenuItems.forEach(sub => {
        sub.addEventListener('click', (e) => {
            e.stopPropagation(); // Prevent parent li click
            subMenuItems.forEach(s => s.classList.remove('active'));
            sub.classList.add('active');
        });
    });

    // Toggle Filters logic
    const toggleFiltersBtn = document.getElementById('toggleFiltersBtn');
    const filtersPanel = document.getElementById('filtersPanel');
    if (toggleFiltersBtn && filtersPanel) {
        toggleFiltersBtn.addEventListener('click', () => {
            const isActive = filtersPanel.classList.toggle('active');
            if (isActive) {
                toggleFiltersBtn.innerHTML = 'Hide Filters <i class="ri-arrow-up-s-line"></i>';
            } else {
                toggleFiltersBtn.innerHTML = 'Show Filters <i class="ri-arrow-down-s-line"></i>';
            }
        });
    }

    // Toggle Tags and Pills (active state)
    const filterTags = document.querySelectorAll('.filter-tag, .filter-pill');
    filterTags.forEach(tag => {
        tag.addEventListener('click', () => {
            const group = tag.parentElement;
            group.querySelectorAll('.filter-tag, .filter-pill').forEach(t => t.classList.remove('active'));
            tag.classList.add('active');
        });
    });

    // Shifted Tasks Modal logic
    const shiftedTasksBtn = document.getElementById('shiftedTasksBtn');
    const shiftedModal = document.getElementById('shiftedModal');
    const closeModalBtn = document.getElementById('closeModalBtn');

    if (shiftedTasksBtn && shiftedModal) {
        shiftedTasksBtn.addEventListener('click', () => {
            shiftedModal.classList.add('active');
        });
    }

    if (closeModalBtn && shiftedModal) {
        closeModalBtn.addEventListener('click', () => {
            shiftedModal.classList.remove('active');
        });
    }

    // Close modal on overlay click
    if (shiftedModal) {
        shiftedModal.addEventListener('click', (e) => {
            if (e.target === shiftedModal) {
                shiftedModal.classList.remove('active');
            }
        });
    }

    // Create Task Modal logic
    const createTaskModal = document.getElementById('createTaskModal');
    const openCreateModalBtns = document.querySelectorAll('.btn-create-task, .btn-action.btn-create');
    const closeCreateModalBtn = document.getElementById('closeCreateModalBtn');
    const cancelCreateBtn = document.getElementById('cancelCreateBtn');
    const createTaskForm = document.getElementById('createTaskForm');

    openCreateModalBtns.forEach(btn => {
        btn.addEventListener('click', async () => {
            createTaskModal.classList.add('active');
            
            // Reset form for "Create" mode
            if (createTaskForm) createTaskForm.reset();
            const idField = document.getElementById('editingTaskId');
            if (idField) idField.value = '';
            
            const modalTitle = createTaskModal.querySelector('.modal-title');
            if (modalTitle) modalTitle.textContent = 'Create New Task';

            const recurringStatus = document.getElementById('recurringStatus');
            if (recurringStatus) {
                recurringStatus.textContent = 'Disabled';
                recurringStatus.style.color = '#666';
            }

            // Ensure we start at the top of the form (Task Information section)
            const modalBody = createTaskModal.querySelector('.modal-body.scrollable');
            if (modalBody) modalBody.scrollTop = 0;

            // Load employees for assignment
            const placeholder = createTaskModal.querySelector('.select-placeholder-box');
            if (placeholder) {
                try {
                    const res = await fetch('http://localhost:3002/api/employees');
                    const employees = await res.json();
                    
                    if (employees.length === 0) {
                        placeholder.innerHTML = 'No employees found in database';
                        return;
                    }

                    placeholder.innerHTML = `
                        <div class="employee-selection-grid">
                            ${employees.map(emp => `
                                <div class="employee-select-card" data-emp-id="${emp.id}" onclick="this.classList.toggle('selected'); updateSelectedCount()">
                                    <div class="emp-avatar-mini">${emp.name[0]}</div>
                                    <div class="emp-info-mini">
                                        <span class="emp-name-mini">${emp.name}</span>
                                        <span class="emp-dept-mini">${emp.department}</span>
                                    </div>
                                    <div class="select-indicator"><i class="ri-check-line"></i></div>
                                </div>
                            `).join('')}
                        </div>
                    `;

                    // Add global function if needed or handle logic here
                    window.updateSelectedCount = () => {
                        const selected = createTaskModal.querySelectorAll('.employee-select-card.selected').length;
                        const badge = createTaskModal.querySelector('.badge-mini');
                        if (badge) badge.textContent = `${selected} selected`;
                    };

                } catch (e) {
                    console.error('Error loading employees for task assignment:', e);
                    placeholder.innerHTML = 'Error loading employees';
                }
            }
        });
    });

    const closeCreateModal = () => {
        createTaskModal.classList.remove('active');
    };

    if (closeCreateModalBtn) closeCreateModalBtn.addEventListener('click', closeCreateModal);
    if (cancelCreateBtn) cancelCreateBtn.addEventListener('click', closeCreateModal);

    if (createTaskModal) {
        createTaskModal.addEventListener('click', (e) => {
            if (e.target === createTaskModal) closeCreateModal();
        });
    }

    if (createTaskForm) {
        createTaskForm.addEventListener('submit', async (e) => {
            e.preventDefault();

                // Gather form data
                const selectedEmps = [];
                createTaskModal.querySelectorAll('.employee-select-card.selected').forEach(card => {
                    selectedEmps.push({
                        id: card.getAttribute('data-emp-id'),
                        name: card.querySelector('.emp-name-mini').textContent,
                        initial: card.querySelector('.emp-avatar-mini').textContent
                    });
                });

                const taskData = {
                    id: document.getElementById('editingTaskId')?.value || 'TSK-' + Math.floor(Math.random() * 10000),
                    title: document.getElementById('taskTitle')?.value || '',
                    description: document.getElementById('taskDescription')?.value || '',
                    department: document.getElementById('taskDepartment')?.value || '',
                    priority: document.getElementById('taskPriority')?.value || '',
                    recurring: document.getElementById('recurringToggle')?.checked || false,
                    startDate: document.getElementById('taskStartDate')?.value || '',
                    startTime: document.getElementById('taskStartTime')?.value || '',
                    endDate: document.getElementById('taskEndDate')?.value || '',
                    endTime: document.getElementById('taskEndTime')?.value || '',
                    followUpDate: document.getElementById('taskFollowUpDate')?.value || '',
                    followUpTime: document.getElementById('taskFollowUpTime')?.value || '',
                    assignedEmployees: selectedEmps,
                    createdAt: new Date().toISOString(),
                    status: 'pending'
                };

                try {
                    const method = document.getElementById('editingTaskId')?.value ? 'PUT' : 'POST';
                    const url = method === 'PUT' ? `/api/tasks/${taskData.id}` : '/api/tasks';
                    
                    const response = await fetch(url, {
                        method: method,
                        headers: {
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify(taskData)
                    });

                    if (response.ok) {
                        alert(method === 'PUT' ? 'Task updated!' : 'Task created!');
                        closeCreateModal();
                        createTaskForm.reset();
                        const idField = document.getElementById('editingTaskId');
                        if (idField) idField.value = '';
                        const title = createTaskModal.querySelector('.modal-title');
                        if (title) title.textContent = 'Create New Task';
                        
                        // Refresh data
                        refreshDashboardData();
                        loadTasks();
                    } else {
                        alert('Error saving task');
                    }
                } catch (error) {
                    console.error('Error communicating with backend:', error);
                    alert('Connection error');
                }
        });
    }

    const recurringToggle = document.getElementById('recurringToggle');
    const recurringStatus = document.getElementById('recurringStatus');
    if (recurringToggle && recurringStatus) {
        recurringToggle.addEventListener('change', () => {
            recurringStatus.textContent = recurringToggle.checked ? 'Enabled' : 'Disabled';
            recurringStatus.style.color = recurringToggle.checked ? '#9c27b0' : '#666';
        });
    }

    // Attendance Reports Tab Logic
    const tabEmployeeCards = document.getElementById('tabEmployeeCards');
    const tabDeptReport = document.getElementById('tabDeptReport');
    const employeeCardsContent = document.getElementById('employeeCardsContent');
    const deptReportContent = document.getElementById('deptReportContent');

    if (tabEmployeeCards && tabDeptReport) {
        tabEmployeeCards.addEventListener('click', () => {
            tabEmployeeCards.classList.add('active');
            tabDeptReport.classList.remove('active');
            employeeCardsContent.classList.remove('hidden');
            deptReportContent.classList.add('hidden');
        });

        tabDeptReport.addEventListener('click', () => {
            tabDeptReport.classList.add('active');
            tabEmployeeCards.classList.remove('active');
            deptReportContent.classList.remove('hidden');
            employeeCardsContent.classList.add('hidden');
        });
    }

    // Manual Attendance Tab Logic
    const manualTabs = document.querySelectorAll('.manual-tab');
    manualTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            manualTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
        });
    });
});

// ===================================================
//  TASK PERFORMANCE MODULE
// ===================================================

let allTasksCache = [];

async function loadTaskPerformance() {
    try {
        const res = await fetch('http://localhost:3002/api/tasks');
        allTasksCache = await res.json();
    } catch (e) {
        allTasksCache = [];
    }
    renderPerformance(allTasksCache);
    populatePerformanceFilters(allTasksCache);
}

function computePerformanceMetrics(tasks) {
    // Get unique team members (by department as a proxy since we have no employee field yet)
    const departments = [...new Set(tasks.map(t => t.department).filter(Boolean))];
    const teamMembers = departments.length;

    // Active performers = departments that have at least 1 completed task
    const activeDepts = [...new Set(
        tasks.filter(t => t.status === 'completed' || t.priority).map(t => t.department).filter(Boolean)
    )];
    const activePerformers = activeDepts.length;

    // Avg performance = (completed / total) * 100
    const total = tasks.length;
    const completed = tasks.filter(t => t.status === 'completed').length;
    const avgPerformance = total > 0 ? Math.round((completed / total) * 100) : 0;

    return { teamMembers, activePerformers, avgPerformance, total, completed, departments };
}

function computeEmployeeRows(tasks) {
    // Group tasks by department
    const deptMap = {};
    tasks.forEach(task => {
        const dept = task.department || 'Unassigned';
        if (!deptMap[dept]) {
            deptMap[dept] = { name: dept, total: 0, completed: 0, onTime: 0 };
        }
        deptMap[dept].total++;
        if (task.status === 'completed') deptMap[dept].completed++;
        // On-time heuristic: completed before end date
        if (task.status === 'completed' && task.endDate) {
            const end = new Date(task.endDate);
            const now = new Date();
            if (now <= end) deptMap[dept].onTime++;
        }
    });
    return Object.values(deptMap);
}

function renderPerformance(tasks) {
    const metrics = computePerformanceMetrics(tasks);

    // Update banner cards
    const tmEl = document.getElementById('perfTeamMembers');
    const apEl = document.getElementById('perfActivePerformers');
    const avgEl = document.getElementById('perfAvgPerformance');
    if (tmEl) tmEl.textContent = metrics.teamMembers;
    if (apEl) apEl.textContent = metrics.activePerformers;
    if (avgEl) avgEl.textContent = metrics.avgPerformance + '%';

    // Render rankings table
    const tbody = document.getElementById('perfRankingsBody');
    if (!tbody) return;

    const rows = computeEmployeeRows(tasks);

    if (rows.length === 0) {
        tbody.innerHTML = `
            <tr class="empty-row">
                <td colspan="7">
                    <div class="perf-empty-state">
                        <i class="ri-bar-chart-grouped-line"></i>
                        <h4>No Performance Data Available</h4>
                        <p>Complete some tasks to see performance metrics here.</p>
                    </div>
                </td>
            </tr>`;
        return;
    }

    tbody.innerHTML = rows.map((row, i) => {
        const completionRate = row.total > 0 ? Math.round((row.completed / row.total) * 100) : 0;
        const onTimeRate = row.completed > 0 ? Math.round((row.onTime / row.completed) * 100) : 0;
        // Performance score = weighted average of completion and on-time
        const score = Math.round((completionRate * 0.6) + (onTimeRate * 0.4));
        const scoreColor = score >= 80 ? '#10b981' : score >= 50 ? '#f59e0b' : '#ef4444';
        const badge = score >= 80 ? 'Excellent' : score >= 50 ? 'Good' : 'Needs Work';

        // Progress bar for task completion progress
        const progressBar = `
            <div style="display:flex;align-items:center;gap:8px;">
                <div style="flex:1;height:6px;background:#f1f5f9;border-radius:6px;">
                    <div style="width:${completionRate}%;height:6px;background:${scoreColor};border-radius:6px;"></div>
                </div>
                <span style="font-size:12px;color:#64748b;">${row.completed}/${row.total}</span>
            </div>`;

        return `
            <tr style="border-bottom:1px solid #f1f5f9;">
                <td style="padding:15px 30px;">
                    <div style="display:flex;align-items:center;gap:12px;">
                        <div style="width:36px;height:36px;border-radius:50%;background:hsl(${i * 60},60%,50%);display:flex;align-items:center;justify-content:center;color:white;font-weight:700;font-size:14px;">${row.name[0].toUpperCase()}</div>
                        <div>
                            <div style="font-weight:600;font-size:14px;">${row.name}</div>
                            <div style="font-size:12px;color:#94a3b8;">Department</div>
                        </div>
                    </div>
                </td>
                <td style="padding:15px 30px;color:#334155;font-weight:600;">${row.completed}</td>
                <td style="padding:15px 30px;">${progressBar}</td>
                <td style="padding:15px 30px;">
                    <span style="font-weight:700;color:${scoreColor};">${completionRate}%</span>
                </td>
                <td style="padding:15px 30px;">
                    <span style="font-weight:700;color:#3b82f6;">${onTimeRate}%</span>
                </td>
                <td style="padding:15px 30px;">
                    <div style="display:flex;align-items:center;gap:10px;">
                        <span style="font-size:18px;font-weight:800;color:${scoreColor};">${score}</span>
                        <span style="font-size:11px;padding:3px 8px;border-radius:20px;background:${scoreColor}20;color:${scoreColor};font-weight:600;">${badge}</span>
                    </div>
                </td>
                <td style="padding:15px 30px;">
                    <button style="background:#eef2ff;color:#4f46e5;border:none;padding:6px 14px;border-radius:6px;font-size:13px;cursor:pointer;">View</button>
                </td>
            </tr>`;
    }).join('');

    // Update company-wide section
    const cwMetrics = document.getElementById('companyWideMetrics');
    if (cwMetrics) {
        const avgScore = rows.length > 0
            ? Math.round(rows.reduce((sum, r) => sum + (r.total > 0 ? (r.completed / r.total) * 100 : 0), 0) / rows.length)
            : 0;
        cwMetrics.innerHTML = `
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:20px;padding:30px;">
                <div style="background:#f0fdf4;padding:20px;border-radius:12px;text-align:center;">
                    <div style="font-size:28px;font-weight:700;color:#10b981;">${metrics.total}</div>
                    <div style="font-size:13px;color:#64748b;margin-top:5px;">Total Tasks</div>
                </div>
                <div style="background:#eff6ff;padding:20px;border-radius:12px;text-align:center;">
                    <div style="font-size:28px;font-weight:700;color:#3b82f6;">${metrics.completed}</div>
                    <div style="font-size:13px;color:#64748b;margin-top:5px;">Completed</div>
                </div>
                <div style="background:#fefce8;padding:20px;border-radius:12px;text-align:center;">
                    <div style="font-size:28px;font-weight:700;color:#f59e0b;">${avgScore}%</div>
                    <div style="font-size:13px;color:#64748b;margin-top:5px;">Avg Completion Rate</div>
                </div>
            </div>`;
    }
}

function populatePerformanceFilters(tasks) {
    const deptSelect = document.getElementById('perfDeptFilter');
    const statusSelect = document.getElementById('perfStatusFilter');
    const prioritySelect = document.getElementById('perfPriorityFilter');

    if (deptSelect) {
        const depts = [...new Set(tasks.map(t => t.department).filter(Boolean))];
        deptSelect.innerHTML = '<option value="">All Departments</option>' +
            depts.map(d => `<option value="${d}">${d}</option>`).join('');
    }

    if (statusSelect) {
        const statuses = [...new Set(tasks.map(t => t.status || t.priority).filter(Boolean))];
        statusSelect.innerHTML = '<option value="">All Status</option>' +
            statuses.map(s => `<option value="${s}">${s}</option>`).join('');
    }

    if (prioritySelect) {
        const priorities = [...new Set(tasks.map(t => t.priority).filter(Boolean))];
        prioritySelect.innerHTML = '<option value="">All Priorities</option>' +
            priorities.map(p => `<option value="${p}">${p}</option>`).join('');
    }

    // Attach filter events
    const searchInput = document.getElementById('perfEmployeeSearch');
    [searchInput, deptSelect, statusSelect, prioritySelect].forEach(el => {
        if (el) el.addEventListener('input', applyPerformanceFilters);
    });

    const resetBtn = document.getElementById('perfResetBtn');
    if (resetBtn) {
        resetBtn.addEventListener('click', () => {
            if (searchInput) searchInput.value = '';
            if (deptSelect) deptSelect.value = '';
            if (statusSelect) statusSelect.value = '';
            if (prioritySelect) prioritySelect.value = '';
            renderPerformance(allTasksCache);
        });
    }
}

function applyPerformanceFilters() {
    const search = (document.getElementById('perfEmployeeSearch')?.value || '').toLowerCase();
    const dept = document.getElementById('perfDeptFilter')?.value || '';
    const status = document.getElementById('perfStatusFilter')?.value || '';
    const priority = document.getElementById('perfPriorityFilter')?.value || '';

    let filtered = allTasksCache;
    if (dept) filtered = filtered.filter(t => t.department === dept);
    if (status) filtered = filtered.filter(t => t.status === status || t.priority === status);
    if (priority) filtered = filtered.filter(t => t.priority === priority);
    if (search) filtered = filtered.filter(t =>
        (t.department || '').toLowerCase().includes(search) ||
        (t.title || '').toLowerCase().includes(search)
    );

    renderPerformance(filtered);
}

// Task Performance listener moved to main view switching logic

// ===================================================
//  MOBILE RESPONSIVENESS - Sidebar toggle
// ===================================================
document.addEventListener('DOMContentLoaded', () => {
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    const mainSidebar = document.getElementById('mainSidebar');
    const sidebarBackdrop = document.getElementById('sidebarBackdrop');

    function openSidebar() {
        if (mainSidebar) mainSidebar.classList.add('mobile-open');
        if (sidebarBackdrop) sidebarBackdrop.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    function closeSidebar() {
        if (mainSidebar) mainSidebar.classList.remove('mobile-open');
        if (sidebarBackdrop) sidebarBackdrop.classList.remove('active');
        document.body.style.overflow = '';
    }

    if (mobileMenuBtn) {
        mobileMenuBtn.addEventListener('click', () => {
            if (mainSidebar && mainSidebar.classList.contains('mobile-open')) {
                closeSidebar();
            } else {
                openSidebar();
            }
        });
    }

    if (sidebarBackdrop) {
        sidebarBackdrop.addEventListener('click', closeSidebar);
    }

    // Close sidebar on nav item click (mobile)
    document.querySelectorAll('.nav-item, .submenu-item').forEach(item => {
        item.addEventListener('click', () => {
            if (window.innerWidth <= 768) {
                closeSidebar();
            }
        });
    });
});

// ===================================================
//  DASHBOARD DATA INTEGRATION
// ===================================================

window.refreshDashboardData = refreshDashboardData;
async function refreshDashboardData() {
    try {
        const response = await fetch('http://localhost:3002/api/dashboard');
        const data = await response.json();
        
        // Also fetch full leads for value calculation
        const leadsRes = await fetch('http://localhost:3002/api/leads');
        const leads = await leadsRes.json();
        const totalValue = leads.reduce((sum, l) => sum + (parseFloat(l.value) || 0), 0);

        // Fetch tasks for detailed tab
        const tasksRes = await fetch('http://localhost:3002/api/tasks');
        const tasks = await tasksRes.json();

        // Fetch projects for detailed tab
        const projectsRes = await fetch('http://localhost:3002/api/projects');
        const projects = await projectsRes.json();

        // Update Overview
        setText('stat-total-employees', data.totalEmployees);
        setText('stat-total-leads', data.totalLeads);
        setText('stat-active-projects', data.activeProjects);
        setText('stat-open-tickets', data.openTickets);

        // Update Attendance Tab
        setText('stat-pending-leaves', data.pendingLeaves);
        // Random demo values for today's attendance until actual check-in system exists
        const presentCount = Math.floor(data.totalEmployees * 0.95);
        setText('stat-present-today', presentCount);
        setText('stat-absent-today', data.totalEmployees - presentCount);
        setText('stat-late-arrivals', Math.floor(presentCount * 0.1));

        // Update Tasks Tab
        setText('stat-tasks-total', data.totalTasks);
        setText('stat-tasks-completed', data.completedTasks);
        setText('stat-tasks-progress', tasks.filter(t => t.status === 'in-progress').length);
        setText('stat-tasks-pending', tasks.filter(t => t.status === 'pending' || !t.status).length);

        // Update Projects Tab
        setText('stat-projects-total', data.totalProjects);
        setText('stat-projects-active', data.activeProjects);
        setText('stat-projects-completed', projects.filter(p => p.status === 'completed').length);

        // Update Leads Tab
        setText('stat-leads-total', data.totalLeads);
        setText('stat-leads-won', data.wonLeads);
        setText('stat-leads-value', '₹' + totalValue.toLocaleString());

        // Upcoming Follow-ups (Next 7 Days)
        const followupsRes = await fetch('http://localhost:3002/api/followups');
        const followups = await followupsRes.json();
        
        const now = new Date();
        const nextWeek = new Date(now);
        nextWeek.setDate(now.getDate() + 7);
        
        // Filter and sort
        const upcomingFollowups = followups
            .filter(f => {
                if (!f.date) return false;
                const fDate = new Date(f.date);
                // Also include today's past-due if not completed (for simplicity, just showing next 7 days window)
                return fDate >= new Date(now.setHours(0,0,0,0)) && fDate <= nextWeek;
            })
            .sort((a, b) => new Date(a.date) - new Date(b.date))
            .slice(0, 10);

        const dashLeadsEl = document.getElementById('dashLatestLeadsList');
        if (dashLeadsEl) {
            if (upcomingFollowups.length === 0) {
                dashLeadsEl.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:30px; color:#64748b;"><i class="ri-calendar-check-line" style="font-size:32px; display:block; margin-bottom:12px; color:#cbd5e1;"></i>No upcoming follow-ups</td></tr>';
            } else {
                dashLeadsEl.innerHTML = upcomingFollowups.map(f => {
                    const leadInfo = leads.find(l => l.id === f.leadId) || {};
                    const leadName = leadInfo.name || 'Unknown Lead';
                    const leadPhone = leadInfo.phone || 'No Phone';
                    const dateStr = formatDate(f.date) || f.date;
                    const timeStr = f.time || '--:--';
                    
                    let typeIcon = 'ri-customer-service-2-line';
                    let typeColor = '#3b82f6'; // blue
                    let typeBg = '#eff6ff';
                    const fType = (f.type || 'Follow-up').toLowerCase();
                    if (fType.includes('call') || fType.includes('phone')) {
                        typeIcon = 'ri-phone-line'; typeColor = '#10b981'; typeBg = '#ecfdf5';
                    } else if (fType.includes('whatsapp')) {
                        typeIcon = 'ri-whatsapp-line'; typeColor = '#059669'; typeBg = '#d1fae5';
                    } else if (fType.includes('meeting')) {
                        typeIcon = 'ri-team-line'; typeColor = '#8b5cf6'; typeBg = '#f5f3ff';
                    } else if (fType.includes('email')) {
                        typeIcon = 'ri-mail-send-line'; typeColor = '#f59e0b'; typeBg = '#fffbeb';
                    }

                    return `
                    <tr style="background: #ffffff; transition: all 0.2s; border-bottom: 1px solid #f1f5f9; cursor: default;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='#ffffff'">
                        <td style="padding: 16px 12px;">
                            <div style="font-weight: 600; color: #1e293b; font-size: 14px; display: flex; align-items: center; gap: 8px;">
                                <div style="width: 32px; height: 32px; border-radius: 50%; background: #f1f5f9; color: #475569; display: flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 700;">
                                    ${leadName.charAt(0).toUpperCase()}
                                </div>
                                ${leadName}
                            </div>
                        </td>
                        <td style="padding: 16px 12px;">
                            <div style="font-size:13px; color:#475569; font-weight: 500; display: flex; align-items: center; gap: 6px;">
                                <i class="ri-phone-line" style="color: #94a3b8;"></i> ${leadPhone}
                            </div>
                        </td>
                        <td style="padding: 16px 12px;">
                            <div style="display: inline-flex; align-items: center; gap: 8px; background: #eef2ff; color: #4338ca; padding: 6px 12px; border-radius: 6px; font-weight: 600; font-size: 12px; border: 1px solid #e0e7ff;">
                                <i class="ri-calendar-event-line"></i> ${dateStr} 
                                <span style="color: #c7d2fe; margin: 0 2px;">|</span>
                                <i class="ri-time-line"></i> ${timeStr}
                            </div>
                        </td>
                        <td style="padding: 16px 12px;">
                            <span style="display: inline-flex; align-items: center; gap: 6px; background: ${typeBg}; color: ${typeColor}; padding: 6px 12px; border-radius: 20px; font-weight: 600; font-size: 12px; border: 1px solid ${typeBg};">
                                <i class="${typeIcon}"></i> ${f.type || 'Follow-up'}
                            </span>
                        </td>
                        <td style="padding: 16px 12px; max-width: 250px;">
                            <div style="font-size:13px; color:#64748b; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; text-overflow: ellipsis;" title="${(f.notes || 'No notes').replace(/"/g, '&quot;')}">
                                <i class="ri-sticky-note-line" style="color: #cbd5e1; margin-right: 4px;"></i>${f.notes ? f.notes : 'No notes provided'}
                            </div>
                        </td>
                        <td style="padding: 16px 12px;">
                            <select class="form-input dashboard-action-dropdown" data-id="${f.id}" style="padding: 4px 8px; font-size: 12px; height: auto; border: 1px solid #cbd5e1; border-radius: 4px; outline: none; cursor: pointer;">
                                <option value="" disabled selected>Action</option>
                                <option value="Contacted">Contacted</option>
                                <option value="Reschedule">Reschedule</option>
                            </select>
                            <div class="action-reason-display" style="font-size: 10px; color: #64748b; margin-top: 4px; font-style: italic; display: none;"></div>
                        </td>
                    </tr>
                `}).join('');

                // Add event listeners for the new dropdowns
                setTimeout(() => {
                    const dropdowns = dashLeadsEl.querySelectorAll('.dashboard-action-dropdown');
                    dropdowns.forEach(dd => {
                        dd.addEventListener('change', async function() {
                            const val = this.value;
                            const fId = this.getAttribute('data-id');
                            const followup = followups.find(f => f.id === fId);
                            
                            if (val === 'Reschedule') {
                                // Reset dropdown value so it can be clicked again later if needed
                                this.value = '';
                                
                                // Call existing modal logic
                                if (window.openRescheduleFollowup) {
                                    window.openRescheduleFollowup(fId);
                                } else {
                                    alert('Error: Reschedule modal not found.');
                                }
                            } else if (val === 'Contacted') {
                                const notes = prompt('Please enter conversation notes for this contact:');
                                
                                if (notes !== null) { // if not cancelled
                                    this.value = ''; // reset dropdown visually
                                    
                                    try {
                                        // Update followup in DB as completed
                                        const updateData = {
                                            ...followup,
                                            status: 'completed',
                                            notes: notes ? (followup.notes ? followup.notes + '\n\n[Contacted]: ' + notes : '[Contacted]: ' + notes) : followup.notes,
                                            updatedAt: new Date().toISOString()
                                        };
                                        
                                        const res = await fetch(`http://localhost:3002/api/followups/${fId}`, {
                                            method: 'PUT',
                                            headers: { 'Content-Type': 'application/json' },
                                            body: JSON.stringify(updateData)
                                        });

                                        if (res.ok) {
                                            if (typeof loadFollowups === 'function') loadFollowups();
                                            refreshDashboardData(); // Re-render dashboard
                                        } else {
                                            alert('Server error marking as contacted: ' + res.status);
                                        }
                                    } catch (e) {
                                        alert('Error updating follow-up: ' + e.message);
                                    }
                                } else {
                                    this.value = '';
                                }
                            }
                        });
                    });
                }, 0);
            }
        }

        // Latest 10 Projects
        const dashProjectsEl = document.getElementById('dashLatestProjectsList');
        if (dashProjectsEl) {
            const latestProjects = [...projects]
                .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
                .slice(0, 10);

            if (latestProjects.length === 0) {
                dashProjectsEl.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:20px;">No projects yet</td></tr>';
            } else {
                dashProjectsEl.innerHTML = latestProjects.map(p => {
                    const statusClass = (p.status || 'planning').toLowerCase();
                    return `
                    <tr>
                        <td>
                            <div class="proj-title-group">
                                <div class="proj-icon-circle" style="width:32px; height:32px; font-size:16px;"><i class="ri-phone-fill"></i></div>
                                <div>
                                    <div style="font-weight:700; color:#1e293b; font-size:13px;">${p.name || 'Unnamed'}</div>
                                    <div style="font-size:11px; color:#64748b;">${p.client || 'Internal'}</div>
                                </div>
                            </div>
                        </td>
                        <td><span class="proj-status-badge ${statusClass}">${statusClass.toUpperCase()}</span></td>
                        <td>
                            <div style="font-size:12px; color:#475569;">
                                <div><i class="ri-calendar-line"></i> ${p.start || '--'}</div>
                            </div>
                        </td>
                        <td>
                            <div class="proj-note-box" style="padding:4px; margin-bottom:0; background:transparent; border:none;">
                                <p style="font-size:11px; color:#64748b; margin:0; line-clamp: 2; -webkit-line-clamp: 2; display: -webkit-box; -webkit-box-orient: vertical; overflow: hidden;">${p.description || 'No description'}</p>
                            </div>
                        </td>
                    </tr>
                `}).join('');
            }
        }

        // Update sidebar distribution
        const distContainer = document.getElementById('dash-project-dist');
        if (distContainer && projects.length > 0) {
            distContainer.innerHTML = `
                <div class="dist-list" style="display:flex; flex-direction:column; gap:10px; padding:15px;">
                    <div class="dist-item" style="display:flex; justify-content:space-between; align-items:center;">
                        <span style="font-size:14px; color:#64748b;">Active</span>
                        <strong style="color:#10b981;">${data.activeProjects}</strong>
                    </div>
                    <div class="dist-item" style="display:flex; justify-content:space-between; align-items:center;">
                        <span style="font-size:14px; color:#64748b;">Completed</span>
                        <strong style="color:#3b82f6;">${projects.filter(p => p.status === 'completed').length}</strong>
                    </div>
                </div>
            `;
        }

    } catch (error) {
        console.error('Error refreshing dashboard:', error);
    }
}

function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
}

// Attach Live context to existing sync button if it exists
document.addEventListener('DOMContentLoaded', () => {
    const syncBtn = document.querySelector('.sync-status');
    if (syncBtn) {
        syncBtn.style.cursor = 'pointer';
        syncBtn.addEventListener('click', async () => {
            const originalHTML = syncBtn.innerHTML;
            syncBtn.innerHTML = '<i class="ri-refresh-line ri-spin"></i> Syncing...';
            await refreshDashboardData();
            setTimeout(() => {
                syncBtn.innerHTML = originalHTML;
            }, 800);
        });
    }
});

// --- Company Profile Modal ---
document.addEventListener('DOMContentLoaded', () => {
    const profileModal   = document.getElementById('profileModal');
    const viewProfileBtn = document.getElementById('viewProfileBtn');
    const closeModalBtn  = document.getElementById('closeProfileModal');
    const closeBtnFooter = document.getElementById('profileCloseBtn');

    function openProfileModal(e) {
        e.preventDefault();
        if (profileModal) profileModal.style.display = 'flex';
    }

    function closeProfileModal() {
        if (profileModal) profileModal.style.display = 'none';
    }

    if (viewProfileBtn) viewProfileBtn.addEventListener('click', openProfileModal);
    if (closeModalBtn)  closeModalBtn.addEventListener('click', closeProfileModal);
    if (closeBtnFooter) closeBtnFooter.addEventListener('click', closeProfileModal);

    // Close on overlay click
    if (profileModal) {
        profileModal.addEventListener('click', (e) => {
            if (e.target === profileModal) closeProfileModal();
        });
    }
});

// --- Update Company Profile (Edit Modal) ---
document.addEventListener('DOMContentLoaded', () => {
    const editModal     = document.getElementById('editProfileModal');
    const profileModal  = document.getElementById('profileModal');
    const editBtn       = document.getElementById('profileEditBtn');
    const closeEditBtn  = document.getElementById('closeEditProfileModal');
    const cancelEditBtn = document.getElementById('cancelEditProfileBtn');
    const updateBtn     = document.getElementById('updateProfileBtn');

    function openEditModal() {
        // Close view modal, open edit modal
        if (profileModal) profileModal.style.display = 'none';
        if (editModal)    editModal.style.display = 'flex';
    }

    function closeEditModal(returnToView = false) {
        if (editModal) editModal.style.display = 'none';
        if (returnToView && profileModal) profileModal.style.display = 'flex';
    }

    if (editBtn)       editBtn.addEventListener('click', openEditModal);
    if (closeEditBtn)  closeEditBtn.addEventListener('click', () => closeEditModal(true));
    if (cancelEditBtn) cancelEditBtn.addEventListener('click', () => closeEditModal(true));

    // Close edit modal on overlay click
    if (editModal) {
        editModal.addEventListener('click', (e) => {
            if (e.target === editModal) closeEditModal(true);
        });
    }

    // Handle "Update Company" — save to localStorage and update view
    if (updateBtn) {
        updateBtn.addEventListener('click', () => {
            const name        = document.getElementById('editBusinessName')?.value || '';
            const companyName = document.getElementById('editCompanyName')?.value || '';
            const address     = document.getElementById('editAddress')?.value || '';
            const email       = document.getElementById('editEmail')?.value || '';
            const phone       = document.getElementById('editPhone')?.value || '';
            const emergency   = document.getElementById('editEmergency')?.value || '';

            // Gather checked holidays
            const days = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
            const holidays = days.filter(d => document.getElementById('hol' + d)?.checked);

            // Phone validation: exactly 10 digits
            const phoneRegex = /^[0-9]{10}$/;
            if (phone && !phoneRegex.test(phone)) {
                alert('Business Phone must be exactly 10 digits.');
                return;
            }
            if (emergency && !phoneRegex.test(emergency)) {
                alert('Emergency Contact must be exactly 10 digits.');
                return;
            }

            // Persist to localStorage
            const profileData = { name, companyName, address, email, phone, emergency, holidays };
            localStorage.setItem('companyProfile', JSON.stringify(profileData));

            // Update the VIEW modal's displayed values
            const bizNameEl = document.querySelector('.profile-biz-name');
            if (bizNameEl) bizNameEl.textContent = name;

            const detailItems = document.querySelectorAll('#profileModal .profile-detail-item p');
            if (detailItems[0]) detailItems[0].textContent = address || 'Not specified';
            if (detailItems[1]) detailItems[1].textContent = email;
            if (detailItems[2]) detailItems[2].textContent = phone;
            if (detailItems[3]) detailItems[3].textContent = emergency || 'Not specified';

            // Update holiday tags
            const tagsContainer = document.querySelector('#profileModal .holiday-tags');
            if (tagsContainer) {
                tagsContainer.innerHTML = holidays.length
                    ? holidays.map(h => `<span class="holiday-tag">${h}</span>`).join('')
                    : '<span class="holiday-tag" style="color:#aaa;">None</span>';
            }

            // Update avatar letters (all .avatar divs in header)
            const initial = name.charAt(0).toUpperCase() || 'S';
            document.querySelectorAll('.profile-avatar-large').forEach(el => el.textContent = initial);
            document.querySelectorAll('.avatar').forEach(el => el.textContent = initial);

            // Update header name and company text
            document.querySelectorAll('.user-name').forEach(el => el.textContent = name);
            document.querySelectorAll('.user-company').forEach(el => el.textContent = companyName);

            alert('Profile updated successfully!');
            closeEditModal(true); // Go back to view modal
        });
    }

    // On page load, apply any saved profile data from localStorage
    const saved = JSON.parse(localStorage.getItem('companyProfile') || 'null');
    if (saved) {
        // Update view modal
        const bizNameEl = document.querySelector('.profile-biz-name');
        if (bizNameEl) bizNameEl.textContent = saved.name;

        // Update header name and company
        const initial = (saved.name || 'S').charAt(0).toUpperCase();
        document.querySelectorAll('.user-name').forEach(el => el.textContent = saved.name);
        document.querySelectorAll('.user-company').forEach(el => el.textContent = saved.companyName || '');
        document.querySelectorAll('.avatar').forEach(el => el.textContent = initial);
        document.querySelectorAll('.profile-avatar-large').forEach(el => el.textContent = initial);

        // Repopulate edit form inputs
        if (document.getElementById('editBusinessName')) document.getElementById('editBusinessName').value = saved.name;
        if (document.getElementById('editCompanyName'))  document.getElementById('editCompanyName').value = saved.companyName || '';
        if (document.getElementById('editAddress'))      document.getElementById('editAddress').value = saved.address;
        if (document.getElementById('editEmail'))        document.getElementById('editEmail').value = saved.email;
        if (document.getElementById('editPhone'))        document.getElementById('editPhone').value = saved.phone;
        if (document.getElementById('editEmergency'))    document.getElementById('editEmergency').value = saved.emergency;

        const days = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
        days.forEach(d => {
            const el = document.getElementById('hol' + d);
            if (el) el.checked = (saved.holidays || []).includes(d);
        });
    }
});

// --- Export Functionality (PDF & Excel) ---
document.addEventListener('DOMContentLoaded', () => {
    const btnPdf = document.querySelector('.btn-export.pdf');
    const btnExcel = document.querySelector('.btn-export.excel');

    if (btnPdf) {
        btnPdf.addEventListener('click', async () => {
            try {
                // Fetch the latest leads data
                const res = await fetch('http://localhost:3002/api/leads');
                const leads = await res.json();
                
                // Initialize jsPDF
                const { jsPDF } = window.jspdf;
                const doc = new jsPDF();
                
                // Add header text
                doc.setFontSize(16);
                doc.text("Leads Report - SGSE CRM", 14, 15);
                doc.setFontSize(10);
                doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 22);
                
                // Define columns and map row data
                const tableColumn = ["Date", "Name", "Contact", "Source", "Status", "kW Site"];
                const tableRows = [];

                leads.forEach(lead => {
                    const leadData = [
                        lead.date || '',
                        lead.name || '',
                        lead.phone || '',
                        lead.source || '',
                        lead.status || '',
                        lead.requirementKw || lead.value || ''
                    ];
                    tableRows.push(leadData);
                });

                // Use autoTable to quickly create the table
                doc.autoTable({
                    head: [tableColumn],
                    body: tableRows,
                    startY: 28,
                    theme: 'grid',
                    styles: { fontSize: 9 },
                    headStyles: { fillColor: [124, 77, 255] } // match your primary purple
                });
                
                // Trigger download
                doc.save(`Leads_Report_${new Date().toISOString().split('T')[0]}.pdf`);
            } catch (error) {
                console.error('Error generating PDF:', error);
                alert('Failed to generate PDF. Check console for details.');
            }
        });
    }

    if (btnExcel) {
        btnExcel.addEventListener('click', async () => {
            try {
                // Fetch the latest leads data
                const res = await fetch('http://localhost:3002/api/leads');
                const leads = await res.json();
                
                // Prepare cleanly structured data for Excel
                const excelData = leads.map(lead => ({
                    'Date': lead.date || '',
                    'Lead Name': lead.name || '',
                    'Address': lead.address || lead.email || '',
                    'Contact': lead.phone || '',
                    'Source': lead.source || '',
                    'Status': lead.status.toUpperCase() || '',
                    'Requirement(kW)': lead.requirementKw || lead.value || '',
                    'Assignee': lead.assignee || '',
                    'Notes': lead.notes || ''
                }));

                // Convert data to a worksheet using SheetJS
                const worksheet = XLSX.utils.json_to_sheet(excelData);
                const workbook = XLSX.utils.book_new();
                
                // Append worksheet to the workbook
                XLSX.utils.book_append_sheet(workbook, worksheet, "Leads Data");
                
                // Trigger download
                XLSX.writeFile(workbook, `Leads_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
            } catch (error) {
                console.error('Error generating Excel:', error);
                alert('Failed to generate Excel. Check console for details.');
            }
        });
    }
});


/**
 * Handles file selection for the Attachment cards.
 * @param {HTMLInputElement} input - The file input element
 * @param {string} cardId          - ID of the parent card div
 * @param {string} labelId         - ID of the feedback <span>
 * @param {string} type            - 'image' | 'file' | 'audio'
 */
function handleAttachmentUpload(input, cardId, labelId, type) {
    const MAX_BYTES = 2 * 1024 * 1024; // 2 MB
    const card  = document.getElementById(cardId);
    const label = document.getElementById(labelId);

    if (!input.files || input.files.length === 0) return;

    const oversized = Array.from(input.files).filter(f => f.size > MAX_BYTES);
    if (oversized.length > 0) {
        alert('"' + oversized[0].name + '" exceeds the 2 MB limit. Please choose a smaller file.');
        input.value = '';
        if (card)  card.classList.remove('att-selected');
        if (label) { label.style.display = 'none'; label.textContent = ''; }
        return;
    }

    const names = Array.from(input.files).map(f => f.name).join(', ');
    if (label) {
        const icon = type === 'image' ? 'IMG' : type === 'audio' ? 'AUD' : 'FILE';
        label.textContent = icon + ': ' + names;
        label.style.display = 'inline-flex';
    }

    if (card) card.classList.add('att-selected');
}

// ---------------------------------------------------
//  PAYROLL MANAGEMENT (DETAILED)
// ---------------------------------------------------

async function loadPayroll() {
    try {
        const res = await fetch('http://localhost:3002/api/payroll');
        const data = await res.json();
        renderPayrollTable(data);
        populatePayrollEmployees(); // Also refresh employee list
    } catch (e) {
        console.error('Error loading payroll:', e);
    }
}

async function populatePayrollEmployees() {
    const select = document.getElementById('payrollEmpSelect');
    if (!select) return;

    try {
        const res = await fetch('http://localhost:3002/api/employees');
        const employees = await res.json();
        
        const currentVal = select.value;
        select.innerHTML = '<option value="">Select Employee...</option>' + 
            employees.filter(e => e.status === 'active').map(emp => `<option value="${emp.id}" data-salary="${emp.salary || 0}">${emp.name}</option>`).join('');
        
        if (currentVal) select.value = currentVal;
    } catch (e) {
        console.error('Error loading employees for payroll:', e);
    }
}

function renderPayrollTable(data) {
    const tbody = document.getElementById('payrollTableBody');
    if (!tbody) return;

    if (!data || data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding: 40px; color: #888;">No payroll records found. Generate individual payrolls above to see them here.</td></tr>';
        return;
    }

    tbody.innerHTML = data.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt)).map(entry => {
        const basic = parseFloat(entry.basicSalary) || 0;
        const totalEarnings = basic + (parseFloat(entry.hra) || 0) + (parseFloat(entry.conveyance) || 0) + (parseFloat(entry.medical) || 0) + (parseFloat(entry.specialAllow) || 0) + (parseFloat(entry.bonus) || 0);
        const totalDeductions = (parseFloat(entry.pf) || 0) + (parseFloat(entry.esi) || 0) + (parseFloat(entry.profTax) || 0) + (parseFloat(entry.loan) || 0) + (parseFloat(entry.lwp) || 0) + (parseFloat(entry.others) || 0);
        const netPay = totalEarnings - totalDeductions;

        return `
            <tr>
                <td><span class="task-id">#${entry.id}</span></td>
                <td><strong>${entry.employeeName}</strong></td>
                <td>${entry.department || '-'}</td>
                <td>${entry.month || '-'}</td>
                <td>₹${basic.toLocaleString()}</td>
                <td>₹${(totalEarnings - basic).toLocaleString()}</td>
                <td>₹${totalDeductions.toLocaleString()}</td>
                <td><span class="badge" style="background: #f0fdf4; color: #10b981; font-weight: 700;">₹${netPay.toLocaleString()}</span></td>
                <td>
                    <div class="payroll-actions-cell">
                        <button class="btn-payroll-action view" onclick="viewPayslip('${entry.id}')" title="View Details"><i class="ri-eye-line"></i></button>
                        <button class="btn-payroll-action delete" onclick="deletePayrollEntry('${entry.id}')" title="Delete record"><i class="ri-delete-bin-line"></i></button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

// Calculation Logic
function updatePayrollCalculations() {
    const getVal = (id) => parseFloat(document.getElementById(id).value) || 0;

    // Earnings
    const basic = getVal('basicSalary');
    const hra = getVal('hra');
    const conveyance = getVal('conveyance');
    const medical = getVal('medical');
    const special = getVal('specialAllow');
    const bonus = getVal('bonusAllow');

    const gross = basic + hra + conveyance + medical + special + bonus;

    // Deductions
    const pf = getVal('pfDeduct');
    const esi = getVal('esiDeduct');
    const pTax = getVal('profTaxDeduct');
    const loan = getVal('loanDeduct');
    const lwp = getVal('lwpDeduct');
    const others = getVal('othersDeduct');

    const totalDeduct = pf + esi + pTax + loan + lwp + others;
    const net = gross - totalDeduct;

    // Update UI
    document.getElementById('labelGrossSalary').textContent = `₹${gross.toLocaleString()}`;
    document.getElementById('labelTotalDeductions').textContent = `₹${totalDeduct.toLocaleString()}`;
    document.getElementById('labelNetSalary').textContent = `₹${net.toLocaleString()}`;
}

// Event Listeners for Calculation
document.addEventListener('input', (e) => {
    if (e.target.classList.contains('calc-trigger')) {
        updatePayrollCalculations();
    }
});

// Auto-fill salary when employee is selected
document.addEventListener('change', (e) => {
    if (e.target.id === 'payrollEmpSelect') {
        const option = e.target.options[e.target.selectedIndex];
        const salary = option.getAttribute('data-salary') || 0;
        document.getElementById('basicSalary').value = salary;
        updatePayrollCalculations();
    }
});

// Payroll Submission
const btnGenerate = document.getElementById('btnGeneratePayroll');
if (btnGenerate) {
    btnGenerate.addEventListener('click', async () => {
        const empSelect = document.getElementById('payrollEmpSelect');
        const empId = empSelect.value;
        const empName = empSelect.options[empSelect.selectedIndex]?.text;
        const monthYear = document.getElementById('payrollMonthYear').value;

        if (!empId || !monthYear) {
            alert('Please select an employee and month/year');
            return;
        }

        const getVal = (id) => parseFloat(document.getElementById(id).value) || 0;

        const payrollData = {
            employeeId: empId,
            employeeName: empName,
            month: monthYear,
            basicSalary: getVal('basicSalary'),
            hra: getVal('hra'),
            conveyance: getVal('conveyance'),
            medical: getVal('medical'),
            specialAllow: getVal('specialAllow'),
            bonus: getVal('bonusAllow'),
            pf: getVal('pfDeduct'),
            esi: getVal('esiDeduct'),
            profTax: getVal('profTaxDeduct'),
            loan: getVal('loanDeduct'),
            lwp: getVal('lwpDeduct'),
            others: getVal('othersDeduct'),
            createdAt: new Date().toISOString()
        };

        btnGenerate.disabled = true;
        btnGenerate.innerHTML = '<i class="ri-loader-4-line ri-spin"></i> Processing...';

        try {
            setBtnLoading(btnGenerate, true, 'Generating...');
            const res = await fetch('http://localhost:3002/api/payroll', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payrollData)
            });

            if (res.ok) {
                alert('Payroll generated successfully!');
                loadPayroll();
                // Reset form
                document.querySelectorAll('.payroll-input').forEach(input => {
                    if (input.type === 'number') input.value = '';
                    else if (input.id !== 'payrollMonthYear' && input.id !== 'totalDays') input.value = '';
                });
                updatePayrollCalculations();
            } else {
                alert('Error saving payroll record');
            }
        } catch (error) {
            console.error('Submission error:', error);
            alert('Connection failed');
        } finally {
            setBtnLoading(btnGenerate, false);
        }
    });
}

const refreshPayrollBtn = document.getElementById('refreshPayrollBtn');
if (refreshPayrollBtn) {
    refreshPayrollBtn.addEventListener('click', loadPayroll);
}

window.deletePayrollEntry = async (id) => {
    if (!confirm('Are you sure you want to delete this payroll record?')) return;
    try {
        await fetch(`http://localhost:3002/api/payroll/${id}`, { method: 'DELETE' });
        loadPayroll();
    } catch (e) {
        console.error('Error deleting payroll:', e);
    }
}

window.viewPayslip = (id) => {
    alert('Full Payslip details view coming soon! Record ID: ' + id);
}


// ---------------------------------------------------
//  FINANCE VIEW (Admin Only)
// ---------------------------------------------------

async function renderFinanceView() {
    const tbody     = document.getElementById('financeTableBody');
    const countText = document.getElementById('financeCountText');
    if (!tbody) return;

    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:30px;color:#64748b;">
        <i class="ri-loader-4-line ri-spin" style="font-size:24px;"></i><br>Loading finance data...</td></tr>`;

    try {
        const [projRes, transRes] = await Promise.all([
            fetch('http://localhost:3002/api/projects'),
            fetch('http://localhost:3002/api/transactions')
        ]);
        const projects     = await projRes.json();
        const transactions = await transRes.json();

        // Build per-project received-amount map
        const receivedMap = {};
        transactions.forEach(t => {
            const pid = t.projectId || t.project;
            if (!pid) return;
            receivedMap[pid] = (receivedMap[pid] || 0) + (parseFloat(t.amount) || 0);
        });

        // Cache for live search
        window._financeProjects    = projects;
        window._financeReceivedMap = receivedMap;

        _renderFinanceRows(projects, receivedMap);
        if (countText) countText.textContent = `\uD83D\uDCCA ${projects.length} project${projects.length !== 1 ? 's' : ''}`;
    } catch (e) {
        console.error('Finance view error:', e);
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:30px;color:#ef4444;">
            <i class="ri-error-warning-line"></i> Failed to load finance data.</td></tr>`;
    }

    // Attach search listener once (idempotent flag)
    const searchInput = document.getElementById('financeSearchInput');
    if (searchInput && !searchInput._financeSearchBound) {
        searchInput._financeSearchBound = true;
        searchInput.addEventListener('input', () => {
            const q = searchInput.value.toLowerCase().trim();
            if (!window._financeProjects) return;
            const filtered = q
                ? window._financeProjects.filter(p =>
                    (p.name   || '').toLowerCase().includes(q) ||
                    (p.client || '').toLowerCase().includes(q))
                : window._financeProjects;
            _renderFinanceRows(filtered, window._financeReceivedMap || {});
        });
    }
}

function _renderFinanceRows(projects, receivedMap) {
    const tbody = document.getElementById('financeTableBody');
    if (!tbody) return;

    if (!projects || projects.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:40px;color:#64748b;">
            <i class="ri-folder-open-line" style="font-size:36px;display:block;margin-bottom:8px;opacity:0.4;"></i>
            No projects found.</td></tr>`;
        return;
    }

    tbody.innerHTML = projects.map(proj => {
        const id       = proj.id || proj._id || '';
        const budget   = parseFloat(proj.budget || proj.quotation) || 0;
        const received = receivedMap[id] || 0;
        const pending  = Math.max(0, budget - received);
        const pct      = budget > 0 ? Math.min(100, Math.round((received / budget) * 100)) : 0;

        const pctColor = pct >= 80 ? '#10b981' : pct >= 50 ? '#f59e0b' : '#ef4444';
        const pctBg    = pct >= 80 ? '#f0fdf4'  : pct >= 50 ? '#fffbeb'  : '#fef2f2';

        return `
        <tr>
            <td>
                <div style="display:flex;align-items:center;gap:10px;">
                    <div style="width:36px;height:36px;border-radius:8px;background:#eef2ff;color:#6366f1;display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0;">
                        <i class="ri-folder-line"></i>
                    </div>
                    <div>
                        <div style="font-weight:700;color:#1e293b;font-size:13px;">${proj.name || '—'}</div>
                        <div style="font-size:11px;color:#64748b;margin-top:2px;">
                            <i class="ri-user-line" style="margin-right:3px;"></i>${proj.client || 'Internal'}
                            ${proj.city ? `&nbsp;·&nbsp;<i class="ri-map-pin-line" style="margin-right:3px;"></i>${proj.city}` : ''}
                        </div>
                    </div>
                </div>
            </td>
            <td>
                <span style="font-weight:700;color:#1e293b;font-size:13px;">
                    ${budget > 0 ? '₹' + budget.toLocaleString('en-IN') : '<span style="color:#94a3b8;">—</span>'}
                </span>
            </td>
            <td>
                <span style="font-weight:700;color:#059669;font-size:13px;">
                    ₹${received.toLocaleString('en-IN')}
                </span>
            </td>
            <td>
                <span style="font-weight:700;color:${pending > 0 ? '#dc2626' : '#059669'};font-size:13px;">
                    ₹${pending.toLocaleString('en-IN')}
                </span>
            </td>
            <td>
                <div style="display:flex;align-items:center;gap:8px;">
                    <div style="flex:1;height:6px;background:#e2e8f0;border-radius:10px;min-width:60px;">
                        <div style="width:${pct}%;height:100%;background:${pctColor};border-radius:10px;transition:width 0.4s;"></div>
                    </div>
                    <span style="font-size:12px;font-weight:700;padding:2px 8px;border-radius:20px;background:${pctBg};color:${pctColor};">${pct}%</span>
                </div>
            </td>
            <td style="text-align:right;">
                <button class="btn btn-purple btn-sm" style="padding:5px 12px;font-size:12px;" onclick="openProjectFinance('${id}')" title="View Transactions">
                    <i class="ri-bank-card-line"></i> Payments
                </button>
            </td>
        </tr>`;
    }).join('');
}

// Bridge into the existing per-project finance view
window.openProjectFinance = async (projectId) => {
    // 1. Set currentFinanceProjectId FIRST so that when loadProjects
    //    internally calls loadTransactions → renderTransactions, it uses
    //    the correct project id.
    if (window._setCurrentFinanceProjectId) {
        window._setCurrentFinanceProjectId(projectId);
    }

    // 2. loadProjects() populates allProjects (needed by renderTransactions
    //    to read proj.budget) and then calls loadTransactions() which calls
    //    renderTransactions(currentFinanceProjectId).
    if (window.loadProjects) {
        await window.loadProjects();
    }

    // 3. Populate the per-project finance view header fields
    try {
        const res  = await fetch(`http://localhost:3002/api/projects/${projectId}`);
        const proj = await res.json();
        const nameEl   = document.getElementById('financeProjectName');
        const clientEl = document.getElementById('financeProjectClient');
        const statusEl = document.getElementById('financeProjectStatus');
        if (nameEl)   nameEl.textContent   = proj.name   || 'Project Finance';
        if (clientEl) clientEl.textContent = proj.client || 'Client';
        if (statusEl) statusEl.textContent = proj.status || 'In Progress';
    } catch(e) { /* no-op */ }

    // 4. Switch to the per-project finance view
    if (window.showView) {
        window.showView('projectFinanceView');
    }
};

// ---------------------------------------------------
//  FINANCE ANALYTICS VIEW
// ---------------------------------------------------

let financeTrendChartInstance = null;
let financeCategoryChartInstance = null;
let financeDefaultersChartInstance = null;

window.loadFinanceAnalytics = async () => {
    try {
        const [projRes, transRes] = await Promise.all([
            fetch('http://localhost:3002/api/projects'),
            fetch('http://localhost:3002/api/transactions')
        ]);
        const projects = await projRes.json();
        const transactions = await transRes.json();

        // Calculate Globals
        let totalContract = 0;
        let totalReceived = 0;
        
        // Accumulate budget from projects safely
        projects.forEach(p => {
            totalContract += (parseFloat(p.budget || p.quotation) || 0);
        });
        
        // Build per-project received map & total received
        const receivedMap = {};
        transactions.forEach(t => {
            const pid = t.projectId || t.project;
            if (!pid) return;
            const amt = parseFloat(t.amount) || 0;
            receivedMap[pid] = (receivedMap[pid] || 0) + amt;
            totalReceived += amt;
        });

        const totalPending = Math.max(0, totalContract - totalReceived);

        // Update top metrics
        document.getElementById('faTotalContract').textContent = '₹ ' + totalContract.toLocaleString('en-IN');
        document.getElementById('faTotalReceived').textContent = '₹ ' + totalReceived.toLocaleString('en-IN');
        document.getElementById('faTotalPending').textContent = '₹ ' + totalPending.toLocaleString('en-IN');

        // Render Charts
        _renderFinanceTrendChart(transactions);
        _renderFinanceCategoryChart(projects, receivedMap);
        _renderFinanceDefaultersChart(projects, receivedMap);

    } catch (e) {
        console.error('Error loading finance analytics:', e);
    }
};

function _renderFinanceTrendChart(transactions) {
    const ctx = document.getElementById('financeTrendChart');
    if (!ctx) return;
    
    // Create gradient
    const gradient = ctx.getContext('2d').createLinearGradient(0, 0, 0, 400);
    gradient.addColorStop(0, 'rgba(99, 102, 241, 0.9)');
    gradient.addColorStop(1, 'rgba(99, 102, 241, 0.2)');

    // Aggregate collections by month
    const monthlyData = {};
    transactions.forEach(t => {
        if (!t.date) return;
        const d = new Date(t.date);
        if (isNaN(d)) return;
        const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        monthlyData[monthKey] = (monthlyData[monthKey] || 0) + (parseFloat(t.amount) || 0);
    });

    // Sort chronologically
    const sortedKeys = Object.keys(monthlyData).sort();
    // Format labels as Mon YYYY
    const labels = sortedKeys.map(k => {
        const [y, m] = k.split('-');
        const date = new Date(y, parseInt(m)-1);
        return date.toLocaleDateString('default', { month: 'short', year: 'numeric' });
    });
    const values = sortedKeys.map(k => monthlyData[k]);

    if (financeTrendChartInstance) financeTrendChartInstance.destroy();
    financeTrendChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Collections (₹)',
                data: values,
                backgroundColor: gradient,
                borderColor: 'rgba(99, 102, 241, 1)',
                borderWidth: 1,
                borderRadius: 6,
                barPercentage: 0.5,
                hoverBackgroundColor: 'rgba(79, 70, 229, 1)'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { 
                legend: { display: false },
                tooltip: {
                    backgroundColor: 'rgba(15, 23, 42, 0.9)',
                    titleFont: { size: 13, family: "'Inter', sans-serif" },
                    bodyFont: { size: 14, weight: 'bold', family: "'Inter', sans-serif" },
                    padding: 12,
                    cornerRadius: 8,
                    displayColors: false,
                    callbacks: {
                        label: function(context) { return '₹ ' + context.parsed.y.toLocaleString('en-IN'); }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: { borderDash: [4, 4], color: '#f8fafc', drawBorder: false },
                    ticks: { color: '#94a3b8', font: { family: "'Inter', sans-serif", size: 11 }, callback: value => '₹' + (value/1000) + 'k' }
                },
                x: { 
                    grid: { display: false, drawBorder: false },
                    ticks: { color: '#64748b', font: { family: "'Inter', sans-serif", size: 12, weight: '500' } }
                }
            }
        }
    });
}

function _renderFinanceCategoryChart(projects, receivedMap) {
    const ctx = document.getElementById('financeCategoryChart');
    if (!ctx) return;
    
    // Group Revenue (received amount) by Project Category/Department
    const categoryData = {};
    projects.forEach(p => {
        const cat = p.projectType || p.department || 'Other';
        const received = receivedMap[p.id || p._id] || 0;
        categoryData[cat] = (categoryData[cat] || 0) + received;
    });

    // Filter out 0 revenue categories
    Object.keys(categoryData).forEach(k => {
        if (categoryData[k] <= 0) delete categoryData[k];
    });

    const labels = Object.keys(categoryData);
    const values = Object.values(categoryData);
    const colors = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4'];

    if (financeCategoryChartInstance) financeCategoryChartInstance.destroy();
    
    if (values.length === 0) {
        financeCategoryChartInstance = new Chart(ctx, {
            type: 'doughnut',
            data: { labels: ['No Data'], datasets: [{ data: [1], backgroundColor: ['#e2e8f0'] }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { enabled: false } } }
        });
        document.getElementById('financeCategoryLegend').innerHTML = '<div style="text-align:center;color:#94a3b8;font-size:12px;">No collections recorded</div>';
        return;
    }

    financeCategoryChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: values,
                backgroundColor: colors.slice(0, labels.length),
                borderWidth: 2,
                borderColor: '#ffffff',
                hoverOffset: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '75%',
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: 'rgba(15, 23, 42, 0.9)',
                    titleFont: { size: 13, family: "'Inter', sans-serif" },
                    bodyFont: { size: 14, weight: 'bold', family: "'Inter', sans-serif" },
                    padding: 12,
                    cornerRadius: 8,
                    callbacks: {
                        label: function(context) { return ' ₹ ' + context.parsed.toLocaleString('en-IN'); }
                    }
                }
            }
        }
    });

    // Generate Custom Legend
    const total = values.reduce((sum, v) => sum + v, 0);
    const legendHtml = labels.map((label, i) => {
        const pct = total > 0 ? ((values[i] / total) * 100).toFixed(1) : 0;
        return `
            <div class="legend-item" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; padding: 4px;">
                <div style="display:flex; align-items:center; gap:10px;">
                    <span style="width:12px; height:12px; border-radius:50%; background:${colors[i % colors.length]}; box-shadow: 0 2px 4px ${colors[i % colors.length]}40;"></span>
                    <span style="font-size:13px; color:#475569; font-weight: 500;">${label}</span>
                </div>
                <div style="text-align:right;">
                    <span style="font-size:13px; font-weight:700; color:#1e293b;">₹ ${(values[i]/1000).toFixed(1)}k</span>
                    <span style="font-size:12px; color:#94a3b8; margin-left:6px; background:#f1f5f9; padding:2px 6px; border-radius:4px;">${pct}%</span>
                </div>
            </div>
        `;
    }).join('');
    
    document.getElementById('financeCategoryLegend').innerHTML = legendHtml;
}

function _renderFinanceDefaultersChart(projects, receivedMap) {
    const ctx = document.getElementById('financeDefaultersChart');
    if (!ctx) return;
    
    // Calculate pending for each project
    const pendingList = projects.map(p => {
        const budget = parseFloat(p.budget || p.quotation) || 0;
        const received = receivedMap[p.id || p._id] || 0;
        const pending = Math.max(0, budget - received);
        return { name: p.name || 'Unnamed', client: p.client || 'Internal', pending: pending };
    }).filter(p => p.pending > 0);

    // Sort by largest pending first, take Top 6
    pendingList.sort((a,b) => b.pending - a.pending);
    const topDefaulters = pendingList.slice(0, 6);

    const labels = topDefaulters.map(p => {
        // Truncate name if too long
        let title = p.name;
        if (title.length > 15) title = title.substring(0, 15) + '...';
        return title;
    });
    const values = topDefaulters.map(p => p.pending);

    // Create gradient
    const gradient = ctx.getContext('2d').createLinearGradient(400, 0, 0, 0);
    gradient.addColorStop(0, 'rgba(239, 68, 68, 0.9)');
    gradient.addColorStop(1, 'rgba(248, 113, 113, 0.8)');

    if (financeDefaultersChartInstance) financeDefaultersChartInstance.destroy();
    financeDefaultersChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Outstanding Balance (₹)',
                data: values,
                backgroundColor: gradient,
                borderRadius: 6,
                barPercentage: 0.5,
                hoverBackgroundColor: 'rgba(220, 38, 38, 1)'
            }]
        },
        options: {
            indexAxis: 'y', // Makes it horizontal
            responsive: true,
            maintainAspectRatio: false,
            plugins: { 
                legend: { display: false },
                tooltip: {
                    backgroundColor: 'rgba(15, 23, 42, 0.9)',
                    titleFont: { size: 13, family: "'Inter', sans-serif" },
                    bodyFont: { size: 14, weight: 'bold', family: "'Inter', sans-serif" },
                    padding: 12,
                    cornerRadius: 8,
                    displayColors: false,
                    callbacks: {
                        label: function(context) { return 'Pending: ₹ ' + context.parsed.x.toLocaleString('en-IN'); }
                    }
                }
            },
            scales: {
                x: {
                    beginAtZero: true,
                    grid: { borderDash: [4, 4], color: '#f8fafc', drawBorder: false },
                    ticks: { color: '#94a3b8', font: { family: "'Inter', sans-serif", size: 11 }, callback: value => '₹' + (value/1000) + 'k' }
                },
                y: { 
                    grid: { display: false, drawBorder: false },
                    ticks: { color: '#475569', font: { family: "'Inter', sans-serif", size: 12, weight: '600' } }
                }
            }
        }
    });
}

