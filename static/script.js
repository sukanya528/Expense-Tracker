// Initialize global state
let currentBudget = 0;
let totalSpent = 0;
let day30ChartType = 'bar'; // Default chart type

document.addEventListener('DOMContentLoaded', () => {
    
    // Set today's date as default for all date inputs
    const dateInputs = document.querySelectorAll('input[type="date"]');
    dateInputs.forEach(input => {
        if (!input.value) {
            input.valueAsDate = new Date();
        }
    });
    
    // Setup chart toggle buttons
    const day30Btns = document.querySelectorAll('.chart-btn');
    if (day30Btns.length >= 2) {
        day30Btns[0].onclick = () => {
            day30ChartType = 'line';
            day30Btns[0].classList.add('bg-indigo-100','text-indigo-700');
            day30Btns[0].classList.remove('bg-gray-100','text-gray-700');
            day30Btns[1].classList.remove('bg-indigo-100','text-indigo-700');
            day30Btns[1].classList.add('bg-gray-100','text-gray-700');
            loadSummaryAndCharts();
        };
        day30Btns[1].onclick = () => {
            day30ChartType = 'bar';
            day30Btns[1].classList.add('bg-indigo-100','text-indigo-700');
            day30Btns[1].classList.remove('bg-gray-100','text-gray-700');
            day30Btns[0].classList.remove('bg-indigo-100','text-indigo-700');
            day30Btns[0].classList.add('bg-gray-100','text-gray-700');
            loadSummaryAndCharts();
        };
    }
    
    // Detect current page and load appropriate content
    const currentPath = window.location.pathname;
    
    // Load categories into modal on all pages
    loadCategoriesIntoModal(); 
    
    if (currentPath === '/' || currentPath === '/dashboard') {
        // Dashboard page - load all sections
        setTimeout(() => {
            loadSummaryAndCharts();
            // loadTransactionsSection(); // This is for the mini-list on the dashboard if you add one
            loadCategoriesSection();
            loadUpcomingSection();
            loadRemindersSection();
        }, 100);
    } else if (currentPath === '/transactions') {
        // Transactions page
        loadTransactionsSection();
    } else if (currentPath === '/categories') {
        // Categories page
        loadCategoriesSection();
    } else if (currentPath === '/upcoming') {
        // Upcoming page
        loadUpcomingSection();
    } else if (currentPath === '/reminders') {
        // Reminders page
        loadRemindersSection();
    }

    // Section data loaders
    let transactionsChart;
    let transactionsChartType = 'bar';
    let categoriesChart;
    
    async function loadTransactionsSection() {
        const el = document.getElementById('transactions-list');
        const chartEl = document.getElementById('transactions-chart');
        if (!el) return; // This guard is correct
        
        try {
            const res = await fetch('/api/transactions');
            const txs = await res.json();
            el.innerHTML = txs.length ? txs.map(t => `
                <div class="flex items-center justify-between py-1 border-b border-gray-200 dark:border-gray-700">
                    <div class="flex items-center gap-2">
                        <span class="text-xl">${t.vibe || ''}</span>
                        <span class="font-semibold">${t.name}</span>
                        <span class="text-xs text-gray-400 ml-2">${t.category}</span>
                    </div>
                    <div class="flex items-center gap-2">
                        <span class="text-xs ${t.amount < 0 ? 'text-red-400' : 'text-green-400'}">${t.amount < 0 ? '-' : '+'}₹${Math.abs(t.amount)}</span>
                        <button onclick="deleteExpense(${t.id})" class="text-red-500 hover:text-red-700 text-xs px-2 py-1 rounded hover:bg-red-50 dark:hover:bg-red-900/20">Delete</button>
                    </div>
                </div>
            `).join('') : '<div class="text-xs text-gray-400">No transactions</div>';
            
            if (chartEl) {
                if (typeof Chart === 'undefined') {
                    console.error('Chart.js is not loaded');
                    return;
                }
                if (transactionsChart) transactionsChart.destroy();
                const labels = txs.map(t => t.name);
                // --- FIX: Use Math.abs for chart data so it starts from 0 ---
                const data = txs.map(t => Math.abs(t.amount)); 
                try {
                    transactionsChart = new Chart(chartEl, {
                    type: transactionsChartType,
                    data: {
                        labels,
                        datasets: [{
                            label: 'Amount',
                            data,
                            backgroundColor: '#6366F1',
                            borderColor: '#6366F1',
                            borderWidth: 2,
                            borderRadius: 6,
                            fill: false,
                            tension: 0.4
                        }]
                    },
                    // --- FIX: Add tooltip to show negative value ---
                    options: {
                        plugins: {
                            legend: { display: false },
                            tooltip: {
                                callbacks: {
                                    label: function(context) {
                                        let label = 'Amount: ';
                                        if (context.parsed.y !== null) {
                                            // Re-apply the negative sign for the tooltip
                                            label += `-₹${context.parsed.y}`;
                                        }
                                        return label;
                                    }
                                }
                            }
                        },
                        scales: { y: { beginAtZero: true } }, // This will now work
                        responsive: true,
                    }
                });
                } catch (chartError) {
                    console.error('Error creating transactions chart:', chartError);
                }
            }
        } catch (e) { console.error("Error loading transactions", e); }
        
        // Bar/Line toggle buttons
        const barBtn = document.getElementById('transactions-bar-btn');
        const lineBtn = document.getElementById('transactions-line-btn');
        if (barBtn && lineBtn) {
            barBtn.onclick = () => {
                transactionsChartType = 'bar';
                barBtn.classList.add('bg-indigo-100','text-indigo-700');
                barBtn.classList.remove('bg-gray-100','text-gray-700');
                lineBtn.classList.remove('bg-indigo-100','text-indigo-700');
                lineBtn.classList.add('bg-gray-100','text-gray-700');
                loadTransactionsSection();
            };
            lineBtn.onclick = () => {
                transactionsChartType = 'line';
                lineBtn.classList.add('bg-indigo-100','text-indigo-700');
                lineBtn.classList.remove('bg-gray-100','text-gray-700');
                barBtn.classList.remove('bg-indigo-100','text-indigo-700');
                barBtn.classList.add('bg-gray-100','text-gray-700');
                loadTransactionsSection();
            };
        }
    }

    async function loadCategoriesSection() {
        const el = document.getElementById('categories-list');
        const chartEl = document.getElementById('categories-chart');
        
        try {
            // Get categories list
            const catsRes = await fetch('/api/categories');
            const catsData = await catsRes.json();
            
            // Get category percentages for current month
            const percentagesRes = await fetch('/api/category_percentages');
            const percentages = await percentagesRes.json();
            
            // Format categories list (only if the list container exists)
            if (el) {
                el.innerHTML = catsData.length ? catsData.map(cat => `
                <div class="py-1 flex justify-between">
                    <span>${cat}</span>
                    <span class="text-xs text-gray-400">${percentages[cat] || 0}%</span>
                </div>
            `).join('') : '<div class="text-xs text-gray-400">No categories</div>';
            }
            
            // Create or update the chart
            if (chartEl && typeof Chart !== 'undefined') {
                if (window.categoriesChart) {
                    window.categoriesChart.destroy();
                }
                
                try {
                    const ctx = chartEl.getContext('2d');
                    if (!ctx) {
                        console.error('Could not get 2D context for categories chart');
                        return;
                    }
                    
                    const validCategories = catsData.filter(cat => (percentages[cat] || 0) > 0);
                    const validPercentages = validCategories.map(cat => percentages[cat] || 0);
                    
                    if (validCategories.length === 0) {
                        // Show empty chart
                        window.categoriesChart = new Chart(ctx, {
                            type: 'doughnut',
                            data: {
                                labels: ['No Data'],
                                datasets: [{
                                    data: [1],
                                    backgroundColor: ['#E5E7EB'],
                                    borderWidth: 0
                                }]
                            },
                            options: {
                                plugins: { 
                                    legend: { display: false },
                                    tooltip: { enabled: false }
                                },
                                responsive: true,
                                maintainAspectRatio: false,
                                cutout: '70%'
                            }
                        });
                    } else {
                        // Show actual data as pie chart
                        window.categoriesChart = new Chart(ctx, {
                            type: 'pie',
                            data: {
                                labels: validCategories,
                                datasets: [{
                                    data: validPercentages,
                                    backgroundColor: [
                                        '#6366F1', '#EF4444', '#22C55E', '#F59E0B', 
                                        '#A855F7', '#EC4899', '#06B6D4', '#84CC16',
                                        '#F97316', '#8B5CF6', '#14B8A6', '#FACC15'
                                    ],
                                    borderWidth: 2,
                                    borderColor: '#181c2f', // Match dark bg
                                    hoverOffset: 4
                                }]
                            },
                            options: {
                                plugins: { 
                                    legend: { 
                                        position: 'bottom',
                                        labels: {
                                            padding: 15,
                                            font: { size: 12 },
                                            color: '#e8f1ff' // Dark theme text
                                        }
                                    },
                                    tooltip: {
                                        callbacks: {
                                            label: function(context) {
                                                return context.label + ': ' + context.parsed.toFixed(1) + '%';
                                            }
                                        }
                                    }
                                },
                                responsive: true,
                                maintainAspectRatio: false
                            }
                        });
                    }
                    // If on dashboard, update the category overview list
                    if (currentPath === '/' || currentPath === '/dashboard') {
                        updateDashboardCategoryList(percentages);
                    }
                } catch (chartError) {
                    console.error('Error creating category chart:', chartError);
                }
            }
        } catch (e) { 
            console.error("Error loading categories", e); 
        }
    }

    async function loadUpcomingSection() {
        const el = document.getElementById('upcoming-list');
        if (!el) return; // Only run on pages that have this element
        
        try {
            const res = await fetch('/api/upcoming');
            const items = await res.json();
            
            // Update upcoming section
            el.innerHTML = items.length ? items.map(u => `
                <div class="flex items-center justify-between py-2 border-b border-gray-100 dark:border-gray-700">
                    <div class="flex items-center gap-2">
                        <span class="text-xl">⏰</span>
                        <span>${u.text}</span>
                    </div>
                    <div class="flex items-center gap-2">
                        ${u.amount > 0 ? `<span class="text-sm font-medium">₹${u.amount}</span>` : ''}
                        <span class="text-xs text-gray-400">${u.due_date}</span>
                        <button onclick="deleteUpcoming(${u.id})" class="delete-btn">Delete</button>
                    </div>
                </div>
            `).join('') : '<div class="text-xs text-gray-400 text-center py-4">No upcoming items</div>';
            
        } catch (e) { 
            console.error("Error loading upcoming section", e); 
        }
    }
    
    // Open upcoming modal
    window.openUpcomingModal = function() {
        const modalHtml = `
            <div id="upcoming-modal" class="modal-overlay" style="display: flex;">
                <div class="modal-container">
                    <button onclick="closeUpcomingModal()" class="modal-close">&times;</button>
                    <h2 class="modal-title">Add Upcoming Item</h2>
                    <form id="upcoming-form">
                        <div class="form-group">
                            <label class="form-label">Message</label>
                            <input type="text" id="upcoming-message" class="form-input" placeholder="Enter message" required>
                        </div>
                        <div class="form-group">
                            <label class="form-label">Due Date</label>
                            <input type="date" id="upcoming-date" class="form-input" required>
                        </div>
                        <div class="form-group">
                            <label class="form-label">Category</label>
                            <input type="text" id="upcoming-category" class="form-input" placeholder="e.g., Bills, Rent, Subscription">
                        </div>
                        <div class="form-group">
                            <label class="form-label">Amount (optional)</label>
                            <input type="number" id="upcoming-amount" class="form-input" placeholder="0.00" step="0.01">
                        </div>
                        <button type="submit" class="btn-primary w-full">Add Upcoming Item</button>
                    </form>
                </div>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        // Set date default
        document.getElementById('upcoming-date').valueAsDate = new Date();
        // Add submit listener
        document.getElementById('upcoming-form').addEventListener('submit', addUpcomingItem);
    }
    
    // Close upcoming modal
    window.closeUpcomingModal = function() {
        const modal = document.getElementById('upcoming-modal');
        if (modal) modal.remove();
    }
    
    // Add upcoming item
    async function addUpcomingItem(event) {
        event.preventDefault();
        
        const message = document.getElementById('upcoming-message').value;
        const date = document.getElementById('upcoming-date').value;
        const category = document.getElementById('upcoming-category').value;
        const amount = document.getElementById('upcoming-amount').value;
        
        try {
            const res = await fetch('/api/upcoming', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    text: message, 
                    due_date: date, 
                    category: category, 
                    amount: parseFloat(amount) || 0 
                })
            });
            
            if (res.ok) {
                closeUpcomingModal();
                loadUpcomingSection();
            } else {
                alert('Failed to add upcoming item');
            }
        } catch (err) {
            console.error('Error adding upcoming item:', err);
            alert('Failed to add upcoming item');
        }
    }
    
    // Delete upcoming item
    window.deleteUpcoming = async function(itemId) {
        if (!confirm('Are you sure you want to delete this upcoming item?')) return;
        
        try {
            const res = await fetch(`/api/upcoming/${itemId}`, {
                method: 'DELETE'
            });
            
            if (res.ok) {
                loadUpcomingSection();
            } else {
                alert('Failed to delete upcoming item');
            }
        } catch (err) {
            console.error('Error deleting upcoming item:', err);
            alert('Failed to delete upcoming item');
        }
    }

    async function loadRemindersSection() {
        const el = document.getElementById('reminders-list');
        if (!el) return;
        
        try {
            const res = await fetch('/api/reminders');
            const items = await res.json();
            
            el.innerHTML = items.length ? items.map(r => `
                <div class="flex items-center justify-between py-2 border-b border-gray-100 dark:border-gray-700">
                    <div class="flex items-center gap-2">
                        <span class="text-xl">🔔</span>
                        <span>${r.text}</span>
                    </div>
                    <div class="flex items-center gap-2">
                        <span class="text-xs text-gray-400">${r.due_date || ''}</span>
                        <button onclick="deleteReminder(${r.id})" class="delete-btn">Delete</button>
                    </div>
                </div>
            `).join('') : '<div class="text-xs text-gray-400 text-center py-4">No reminders</div>';
        } catch (e) { console.error(e); }
    }
    
    // Open reminder modal
    window.openReminderModal = function() {
        const modalHtml = `
            <div id="reminder-modal" class="modal-overlay" style="display: flex;">
                <div class="modal-container">
                    <button onclick="closeReminderModal()" class="modal-close">&times;</button>
                    <h2 class="modal-title">Add Reminder</h2>
                    <form id="reminder-form">
                        <div class="form-group">
                            <label class="form-label">Reminder Message</label>
                            <input type="text" id="reminder-message" class="form-input" placeholder="Enter reminder message" required>
                        </div>
                        <div class="form-group">
                            <label class="form-label">Due Date</label>
                            <input type="date" id="reminder-date" class="form-input" required>
                        </div>
                        <div class="form-group">
                            <label class="form-label">Category</label>
                            <input type="text" id="reminder-category" class="form-input" placeholder="e.g., Bills, Health, Work">
                        </div>
                        <button type="submit" class="btn-primary w-full">Add Reminder</button>
                    </form>
                </div>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        // Set date default
        document.getElementById('reminder-date').valueAsDate = new Date();
        // Add submit listener
        document.getElementById('reminder-form').addEventListener('submit', addReminderItem);
    }
    
    // Close reminder modal
    window.closeReminderModal = function() {
        const modal = document.getElementById('reminder-modal');
        if (modal) modal.remove();
    }
    
    // Add reminder item
    async function addReminderItem(event) {
        event.preventDefault();
        
        const message = document.getElementById('reminder-message').value;
        const date = document.getElementById('reminder-date').value;
        const category = document.getElementById('reminder-category').value;
        
        try {
            const res = await fetch('/api/reminders', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    text: message, 
                    due_date: date, 
                    category: category 
                })
            });
            
            if (res.ok) {
                closeReminderModal();
                loadRemindersSection();
            } else {
                alert('Failed to add reminder');
            }
        } catch (err) {
            console.error('Error adding reminder:', err);
            alert('Failed to add reminder');
        }
    }
    
    // Delete reminder item
    window.deleteReminder = async function(reminderId) {
        if (!confirm('Are you sure you want to delete this reminder?')) return;
        
        try {
            const res = await fetch(`/api/reminders/${reminderId}`, {
                method: 'DELETE'
            });
            
            if (res.ok) {
                loadRemindersSection();
            } else {
                alert('Failed to delete reminder');
            }
        } catch (err) {
            console.error('Error deleting reminder:', err);
            alert('Failed to delete reminder');
        }
    }

    // Add New modal logic
    const addNewBtn = document.getElementById('add-new-btn');
    const addNewModal = document.getElementById('add-new-modal');
    const closeAddModal = document.getElementById('close-add-modal');
    const addExpenseForm = document.getElementById('add-expense-form');
    
    if (addNewBtn && addNewModal && closeAddModal && addExpenseForm) {
        addNewBtn.addEventListener('click', () => {
            addNewModal.classList.remove('hidden');
            // Set date to today
            document.getElementById('modal-expense-date').valueAsDate = new Date();
        });
        closeAddModal.addEventListener('click', () => {
            addNewModal.classList.add('hidden');
        });
        addExpenseForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const name = document.getElementById('modal-expense-name').value;
            const category = document.getElementById('modal-expense-category').value;
            const amount = parseFloat(document.getElementById('modal-expense-amount').value);
            const date = document.getElementById('modal-expense-date').value;
            const type = document.getElementById('modal-expense-type').value;
            
            const vibe = '😊';
            
            // Convert amount based on type
            const finalAmount = type === 'income' ? Math.abs(amount) : -Math.abs(amount);
            
            await fetch('/api/add_expense', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, category, amount: finalAmount, vibe, date })
            });
            
            addNewModal.classList.add('hidden');
            addExpenseForm.reset();
            
            // Set today's date again
            document.getElementById('modal-expense-date').valueAsDate = new Date();
            
            // Refresh all data on the current page
            reloadCurrentPageData();
        });
    }
    
    // Helper function to reload all data
    function reloadCurrentPageData() {
        const path = window.location.pathname;
        if (path === '/' || path === '/dashboard') {
            loadSummaryAndCharts();
            loadCategoriesSection();
            loadUpcomingSection();
            loadRemindersSection();
        } else if (path === '/transactions') {
            loadTransactionsSection();
        } else if (path === '/categories') {
            loadCategoriesSection();
        } else if (path === '/upcoming') {
            loadUpcomingSection();
        } else if (path === '/reminders') {
            loadRemindersSection();
        }
    }

    // Add delete expense function (global)
    window.deleteExpense = async function(expenseId) {
        console.log('Attempting to delete expense:', expenseId);
        if (!confirm('Are you sure you want to delete this expense?')) return;
        
        try {
            const res = await fetch(`/api/delete_expense/${expenseId}`, {
                method: 'DELETE'
            });
            
            console.log('Delete response status:', res.status);
            const result = await res.json();
            console.log('Delete response:', result);
            
            if (res.ok) {
                // Refresh all data
                reloadCurrentPageData();
            } else {
                alert('Failed to delete expense: ' + (result.message || 'Unknown error'));
            }
        } catch (err) {
            console.error('Error deleting expense:', err);
            alert('Failed to delete expense');
        }
    };

    // --- Dashboard Specific Functions ---
    async function loadSummaryAndCharts() {
        // This function is only for the dashboard
        if (window.location.pathname !== '/' && window.location.pathname !== '/dashboard') {
            return;
        }
        
        try {
            // Load monthly balance
            const balanceRes = await fetch('/api/monthly_balance');
            if (balanceRes.ok) {
                const balanceData = await balanceRes.json();
                document.getElementById('dashboard-balance').textContent = `₹${balanceData.balance.toFixed(2)}`;
                document.getElementById('dashboard-remaining').textContent = `Remaining: ₹${balanceData.remaining.toFixed(2)}`;
            }
            
            // Load 30-day expenses
            const day30Res = await fetch('/api/30_day_expenses');
            if (day30Res.ok) {
                const expenses30 = await day30Res.json();
                update30DayChart(expenses30);
            }
            
            // Load monthly comparison
            const compRes = await fetch('/api/monthly_comparison');
            if (compRes.ok) {
                const comp = await compRes.json();
                updateMonthlyComparisonChart(comp);
            }
            
            // Load transactions for expense count
            const txRes = await fetch('/api/transactions');
            if (txRes.ok) {
                const txs = await txRes.json();
                const expenseTxs = txs.filter(t => t.amount < 0);
                document.getElementById('dashboard-expense-tx').textContent = `${expenseTxs.length} Transactions`;
                const totalExpense = expenseTxs.reduce((sum, t) => sum + Math.abs(t.amount), 0);
                document.getElementById('dashboard-expense').textContent = `-₹${totalExpense.toFixed(2)}`;
            }
            
        } catch (error) {
            console.error('Error loading dashboard summary:', error);
        }
    }
    
    function updateDashboardCategoryList(percentages) {
        // This function is only for the dashboard
        if (window.location.pathname !== '/' && window.location.pathname !== '/dashboard') {
            return;
        }

        Object.keys(percentages).forEach(cat => {
            const el = document.getElementById(`cat-${cat.toLowerCase()}`);
            if (el) {
                el.textContent = `${percentages[cat]}%`;
            }
        });
    }
    
    function update30DayChart(expenses) {
        const ctx = document.getElementById('30day-expense-chart');
        if (!ctx) return;
        
        const canvasCtx = ctx.getContext('2d');
        if (!canvasCtx) {
            console.error('Could not get 2D context for 30-day chart');
            return;
        }
        
        // --- FIX: Show only the day (e.g., '17') ---
        const labels = Object.keys(expenses).map(dateStr => {
            return dateStr.split('-')[2]; // '2025-11-17' -> '17'
        });
        const data = Object.values(expenses);
        
        if (window.day30Chart) window.day30Chart.destroy();
        
        window.day30Chart = new Chart(canvasCtx, {
            type: day30ChartType,
            data: {
                labels: labels.length ? labels : ['No Data'],
                datasets: [{
                    label: 'Daily Expenses',
                    data: data.length ? data : [0],
                    backgroundColor: data.length ? '#6366F1' : '#E5E7EB',
                    borderColor: data.length ? '#6366F1' : '#E5E7EB',
                    borderWidth: 2,
                    borderRadius: 4,
                    fill: day30ChartType === 'line',
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: { enabled: data.length > 0 }
                },
                scales: {
                    y: { 
                        beginAtZero: true,
                        grid: {
                            color: 'rgba(255, 255, 255, 0.1)' // Light grid for dark theme
                        },
                        ticks: {
                            color: '#9fb3c8' // Muted text for dark theme
                        }
                    },
                    x: {
                        grid: {
                            display: false
                        },
                        ticks: {
                            color: '#9fb3c8' // Muted text for dark theme
                        }
                    }
                }
            }
        });
    }
    
    function updateMonthlyComparisonChart(comp) {
        const ctx = document.getElementById('monthly-comparison-chart');
        if (!ctx) return;
        
        const canvasCtx = ctx.getContext('2d');
        if (!canvasCtx) {
            console.error('Could not get 2D context for monthly comparison chart');
            return;
        }
        
        if (window.monthCompChart) {
            window.monthCompChart.destroy();
        }
        
        const lastMonth = comp.last_month || 0;
        const currentMonth = comp.current_month || 0;
        
        window.monthCompChart = new Chart(canvasCtx, {
            type: 'bar',
            data: {
                labels: ['Last Month', 'Current Month'],
                datasets: [{
                    data: [lastMonth, currentMonth],
                    backgroundColor: ['#6366F1', '#EF4444']
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    y: { 
                        beginAtZero: true,
                        grid: {
                            color: 'rgba(255, 255, 255, 0.1)'
                        },
                        ticks: {
                            color: '#9fb3c8'
                        }
                    },
                    x: {
                        grid: {
                            display: false
                        },
                        ticks: {
                            color: '#9fb3c8'
                        }
                    }
                }
            }
        });
    } 

    // Category modal functions
    window.openCategoryModal = function() {
        const modal = document.getElementById('add-category-modal');
        if (modal) {
            modal.classList.remove('hidden');
        } else {
            // Create modal if it doesn't exist
            const modalHtml = `
                <div id="add-category-modal" class="modal-overlay" style="display: flex;">
                    <div class="modal-container">
                        <button onclick="closeCategoryModal()" class="modal-close">&times;</button>
                        <h2 class="modal-title">Add New Category</h2>
                        <form id="add-category-form">
                            <div class="form-group">
                                <label class="form-label">Name</label>
                                <input type="text" id="modal-category-name" class="form-input" placeholder="Enter category name" required>
                            </div>
                            <button type="submit" class="btn-primary w-full">Add Category</button>
                        </form>
                    </div>
                </div>
            `;
            document.body.insertAdjacentHTML('beforeend', modalHtml);
            document.getElementById('add-category-form').addEventListener('submit', addCategory);
        }
    }

    window.closeCategoryModal = function() {
        const modal = document.getElementById('add-category-modal');
        if (modal) {
            modal.classList.add('hidden');
        }
    }

    window.addCategory = async function(event) {
        event.preventDefault();
        const name = document.getElementById('modal-category-name').value;
        
        try {
            const response = await fetch('/api/categories', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name })
            });
            
            if (response.ok) {
                closeCategoryModal();
                loadCategoriesSection();
                // Refresh categories in the expense modal
                loadCategoriesIntoModal();
            } else {
                const error = await response.json();
                alert(error.message || 'Failed to add category');
            }
        } catch (error) {
            console.error('Error adding category:', error);
            alert('Failed to add category');
        }
    }

    // Set monthly balance function
    window.setMonthlyBalance = async function() {
        const balance = prompt('Enter monthly balance amount:');
        if (balance && !isNaN(balance)) {
            await fetch('/api/monthly_balance', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ balance: parseFloat(balance) })
            });
            loadSummaryAndCharts();
        }
    }
    
    // Setup category click handlers for dashboard
    if (currentPath === '/' || currentPath === '/dashboard') {
        document.querySelectorAll('.dashboard-card .category-item').forEach(catEl => {
            catEl.addEventListener('click', () => {
                const catName = catEl.querySelector('span.text-sm').textContent.trim();
                openAddExpenseModal(catName);
            });
        });
    }
}); // <-- This was the missing closing brace

// --- Populates the category dropdown in the 'Add Transaction' modal ---
async function loadCategoriesIntoModal() {
    try {
        const res = await fetch('/api/categories');
        if (!res.ok) {
            console.error('Failed to fetch categories for modal');
            return;
        }
        const categories = await res.json();
        
        // Find all category dropdowns (they share the same ID in your templates)
        const categorySelects = document.querySelectorAll('#modal-expense-category');
        
        categorySelects.forEach(select => {
            if (select.tagName !== 'SELECT') return; // Skip if it's not a select tag

            // Clear old options (leaving the first "Select..." option)
            while (select.options.length > 1) {
                select.remove(1);
            }

            // Add new options from the database
            for (const category of categories) {
                const option = document.createElement('option');
                option.value = category;
                option.textContent = category;
                select.appendChild(option);
            }
        });
    } catch (e) {
        console.error("Error loading categories into modal:", e);
    }
}