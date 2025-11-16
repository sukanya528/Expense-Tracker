// Initialize global state
let currentBudget = 0;
let totalSpent = 0;

document.addEventListener('DOMContentLoaded', () => {
    
    // Set today's date as default
    const dateInput = document.getElementById('modal-expense-date');
    if (dateInput) {
        dateInput.valueAsDate = new Date();
    }
    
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
    
    if (currentPath === '/' || currentPath === '/dashboard') {
        // Dashboard page - load all sections
        setTimeout(() => {
            loadSummaryAndCharts();
            loadTransactionsSection();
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
        if (!el) return;
        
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
                        <span class="text-xs ${t.amount < 0 ? 'text-red-400' : 'text-green-400'}">₹${t.amount}</span>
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
                const data = txs.map(t => t.amount);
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
                    options: {
                        plugins: { legend: { display: false } },
                        scales: { y: { beginAtZero: true } },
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
        // Don't abort when the categories list DOM isn't present (dashboard uses a different layout)
        // We still want to render the categories pie/doughnut chart on both dashboard and categories pages.
        
        try {
            // Get categories list
            const catsRes = await fetch('/api/categories');
            const catsData = await catsRes.json();
            console.log('Categories data:', catsData);
            
            // Get category percentages for current month
            const percentagesRes = await fetch('/api/category_percentages');
            const percentages = await percentagesRes.json();
            console.log('Category percentages:', percentages);
            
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
                // Destroy existing chart if it exists
                if (window.categoriesChart) {
                    window.categoriesChart.destroy();
                }
                
                try {
                    const ctx = chartEl.getContext('2d');
                    if (!ctx) {
                        console.error('Could not get 2D context for categories chart');
                        return;
                    }
                    
                    // Filter categories that have actual expense data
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
                                    borderColor: '#fff',
                                    hoverOffset: 4
                                }]
                            },
                            options: {
                                plugins: { 
                                    legend: { 
                                        position: 'bottom',
                                        labels: {
                                            padding: 15,
                                            font: { size: 12 }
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
                    console.log('Category chart created successfully');
                    // If we're on the dashboard page (no categories-list), also update the small summary badges
                    if (!el) {
                        Object.keys(percentages).forEach(cat => {
                            const elBadge = document.getElementById(`cat-${cat.toLowerCase()}`);
                            if (elBadge) elBadge.textContent = `${percentages[cat]}%`;
                        });
                    }
                } catch (chartError) {
                    console.error('Error creating category chart:', chartError);
                }
            } else {
                console.log('Chart element or Chart.js not found:', { chartEl: !!chartEl, Chart: typeof Chart });
            }
        } catch (e) { 
            console.error("Error loading categories", e); 
        }
    }

    async function loadUpcomingSection() {
        const el = document.getElementById('upcoming-list');
        const calendarEl = document.getElementById('calendar-view');
        if (!el) return;
        
        try {
            const res = await fetch('/api/upcoming');
            const items = await res.json();
            console.log('Upcoming items received:', items);
            
            // Update upcoming section
            el.innerHTML = `
                <div class="mb-4">
                    <button onclick="openUpcomingModal()" class="btn-primary">+ Add Upcoming Item</button>
                </div>
                ${items.length ? items.map(u => `
                    <div class="flex items-center justify-between py-2 border-b border-gray-100 dark:border-gray-700">
                        <div class="flex items-center gap-2">
                            <span class="text-xl">⏰</span>
                            <span>${u.text}</span>
                        </div>
                        <div class="flex items-center gap-2">
                            <span class="text-xs text-gray-400">${u.due_date}</span>
                            <button onclick="deleteUpcoming(${u.id})" class="delete-btn">Delete</button>
                        </div>
                    </div>
                `).join('') : '<div class="text-xs text-gray-400">No upcoming events</div>'}
            `;
            
            // Update dashboard calendar view
            if (calendarEl) {
                if (items.length) {
                    calendarEl.innerHTML = items.map(u => `
                        <div class="flex items-center justify-between p-2 bg-gray-50 dark:bg-gray-700 rounded">
                            <div class="flex items-center gap-2">
                                <span class="text-lg">⏰</span>
                                <div>
                                    <div class="text-sm font-medium">${u.text}</div>
                                    <div class="text-xs text-gray-400">${u.due_date}</div>
                                </div>
                            </div>
                            <div class="text-right">
                                ${u.amount ? `<div class="text-sm font-medium">₹${u.amount}</div>` : ''}
                                <div class="text-xs text-gray-400">${u.category || 'Uncategorized'}</div>
                            </div>
                        </div>
                    `).join('');
                } else {
                    calendarEl.innerHTML = `
                        <div class="text-center text-gray-400 py-8">
                            <div class="text-4xl mb-2">📅</div>
                            <p class="text-sm">No upcoming bills</p>
                        </div>
                    `;
                }
            }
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
                    <form onsubmit="addUpcomingItem(event)">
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
    }
    
    // Close upcoming modal
    window.closeUpcomingModal = function() {
        const modal = document.getElementById('upcoming-modal');
        if (modal) modal.remove();
    }
    
    // Add upcoming item
    window.addUpcomingItem = async function(event) {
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
                // Also refresh expenses section if it shows upcoming items
                if (typeof loadTransactionsSection === 'function') {
                    loadTransactionsSection();
                }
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
                // Also refresh expenses section if it shows upcoming items
                if (typeof loadTransactionsSection === 'function') {
                    loadTransactionsSection();
                }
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
            
            el.innerHTML = `
                <div class="mb-4">
                    <button onclick="openReminderModal()" class="btn-primary">+ Add Reminder</button>
                </div>
                ${items.length ? items.map(r => `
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
                `).join('') : '<div class="text-xs text-gray-400">No reminders</div>'}
            `;
        } catch (e) { console.error(e); }
    }
    
    // Open reminder modal
    window.openReminderModal = function() {
        const modalHtml = `
            <div id="reminder-modal" class="modal-overlay" style="display: flex;">
                <div class="modal-container">
                    <button onclick="closeReminderModal()" class="modal-close">&times;</button>
                    <h2 class="modal-title">Add Reminder</h2>
                    <form onsubmit="addReminderItem(event)">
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
    }
    
    // Close reminder modal
    window.closeReminderModal = function() {
        const modal = document.getElementById('reminder-modal');
        if (modal) modal.remove();
    }
    
    // Add reminder item
    window.addReminderItem = async function(event) {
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
                // Also refresh expenses section if it shows reminders
                if (typeof loadTransactionsSection === 'function') {
                    loadTransactionsSection();
                }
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
                // Also refresh expenses section if it shows reminders
                if (typeof loadTransactionsSection === 'function') {
                    loadTransactionsSection();
                }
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
    const modalCategoryInput = document.getElementById('modal-expense-category');
    
    if (addNewBtn && addNewModal && closeAddModal && addExpenseForm) {
        addNewBtn.addEventListener('click', () => {
            addNewModal.classList.remove('hidden');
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
            const dateInput = document.getElementById('modal-expense-date');
            if (dateInput) {
                dateInput.valueAsDate = new Date();
            }
            
            // Refresh based on current page
            const currentPath = window.location.pathname;
            if (currentPath === '/' || currentPath === '/dashboard') {
                loadSummaryAndCharts();
                loadTransactionsSection();
                loadCategoriesSection();
                loadUpcomingSection();
                loadRemindersSection();
            } else if (currentPath === '/transactions') {
                loadTransactionsSection();
            } else if (currentPath === '/categories') {
                loadCategoriesSection();
            } else if (currentPath === '/upcoming') {
                loadUpcomingSection();
            } else if (currentPath === '/reminders') {
                loadRemindersSection();
            }
        });
        
        setTimeout(() => {
            document.querySelectorAll('#categories-list .flex.flex-col.items-center').forEach(catEl => {
                catEl.style.cursor = 'pointer';
                catEl.addEventListener('click', () => {
                    const catName = catEl.querySelector('span.text-xs').textContent.trim();
                    if (modalCategoryInput) modalCategoryInput.value = catName;
                    addNewModal.classList.remove('hidden');
                    filterExpensesByCategory(catName);
                });
            });
        }, 500);
        
        // Add missing loadExpenses function
        window.loadExpenses = function(filter = 'all') {
            const el = document.getElementById('transactions-list');
            if (!el) return;

            fetch('/api/transactions')
                .then(res => res.json())
                .then(txs => {
                    const filteredTxs = filter === 'all' ? txs : txs.filter(t => t.category === filter);
                    el.innerHTML = filteredTxs.length ? filteredTxs.map(t => `
                    <div class="flex items-center justify-between py-1 border-b border-gray-200 dark:border-gray-700">
                        <div class="flex items-center gap-2">
                            <span class="text-xl">${t.vibe || ''}</span>
                            <span class="font-semibold">${t.name}</span>
                            <span class="text-xs text-gray-400 ml-2">${t.category}</span>
                        </div>
                        <div class="flex items-center gap-2">
                            <span class="text-xs text-red-400">₹${t.amount}</span>
                            <button onclick="deleteExpense(${t.id})" class="text-red-500 hover:text-red-700 text-xs px-2 py-1 rounded hover:bg-red-50 dark:hover:bg-red-900/20">Delete</button>
                        </div>
                    </div>
                    `).join('') : '<div class="text-xs text-gray-400">No transactions</div>';
                })
                .catch(err => console.error('Error loading expenses:', err));
        };

        // Add delete expense function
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
                    // Refresh the data
                    updateDashboardCards();
                    if (typeof loadExpenses === 'function') loadExpenses(currentFilter);
                    loadSummaryAndCharts();
                    if (typeof loadTransactionsSection === 'function') loadTransactionsSection();
                } else {
                    alert('Failed to delete expense: ' + (result.message || 'Unknown error'));
                }
            } catch (err) {
                console.error('Error deleting expense:', err);
                alert('Failed to delete expense');
            }
        };
    }

    async function filterExpensesByCategory(category) {
        const el = document.getElementById('categories-expenses-container');
        const chartEl = document.getElementById('categories-chart');
        if (!el) return;
        const res = await fetch(`/api/expenses_by_category?category=${encodeURIComponent(category)}`);
        const expenses = await res.json();
        el.innerHTML = expenses.length ? expenses.map(e => `
            <div class="flex items-center justify-between py-1 border-b border-gray-200 dark:border-gray-700">
                <div class="flex items-center gap-2">
                    <span class="text-xl">${e.vibe || ''}</span>
                    <span class="font-semibold">${e.name}</span>
                    <span class="text-xs text-gray-400 ml-2">${e.category}</span>
                </div>
                <div class="flex items-center gap-2">
                    <span class="text-xs ${e.amount < 0 ? 'text-red-400' : 'text-green-400'}">₹${e.amount}</span>
                    <button onclick="deleteExpense(${e.id})" class="text-red-500 hover:text-red-700 text-xs px-2 py-1 rounded hover:bg-red-50 dark:hover:bg-red-900/20">Delete</button>
                </div>
            </div>
        `).join('') : '<div class="text-xs text-gray-400">No expenses for this category</div>';
        
        if (chartEl && typeof Chart !== 'undefined') {
                if (window.categoriesChart) window.categoriesChart.destroy();
                try {
                    window.categoriesChart = new Chart(chartEl, {
                type: 'doughnut',
                data: {
                    labels: [category],
                    datasets: [{
                        data: [expenses.reduce((sum, e) => sum + e.amount, 0)],
                        backgroundColor: ['#6366F1'],
                        borderWidth: 2,
                        borderColor: '#fff'
                    }]
                },
                options: {
                    plugins: { legend: { position: 'bottom' } },
                    cutout: '60%',
                    responsive: true,
                }
            });
            } catch (chartError) {
                console.error('Error creating category filter chart:', chartError);
            }
        }
    }

    // --- Dashboard Cards: Balance, Expense, Income ---
    async function updateDashboardCards() {
        try {
            const res = await fetch('/api/summary');
            if (!res.ok) return;
            const data = await res.json();
            const income = data.by_category && data.by_category['Income'] ? data.by_category['Income'] : 0;
            const expense = data.spent || 0;
            const balance = (income - expense).toFixed(2);
            
            // Update balance card
            const balEl = document.getElementById('dashboard-balance');
            const balTxEl = document.getElementById('dashboard-balance-tx');
            const balPctEl = document.getElementById('dashboard-balance-pct');
            if (balEl) balEl.textContent = `₹${balance}`;
            if (balTxEl) balTxEl.textContent = `${data.total_transactions || 0} Transactions`;
            if (balPctEl) balPctEl.textContent = `${balance > 0 ? '+' : ''}${((balance / (income || 1)) * 100).toFixed(1)}%`;
            
            // Update expense card
            const expEl = document.getElementById('dashboard-expense');
            const expTxEl = document.getElementById('dashboard-expense-tx');
            const expPctEl = document.getElementById('dashboard-expense-pct');
            if (expEl) expEl.textContent = `-₹${expense.toFixed(2)}`;
            if (expTxEl) expTxEl.textContent = `${data.total_transactions || 0} Transactions`;
            if (expPctEl) expPctEl.textContent = `-${((expense / (income || 1)) * 100).toFixed(1)}%`;
            
            // Update income card
            const incEl = document.getElementById('dashboard-income');
            const incTxEl = document.getElementById('dashboard-income-tx');
            const incPctEl = document.getElementById('dashboard-income-pct');
            if (incEl) incEl.textContent = `+₹${income.toFixed(2)}`;
            if (incTxEl) incTxEl.textContent = `${data.total_transactions || 0} Transactions`;
            if (incPctEl) incPctEl.textContent = `+${((income / (income || 1)) * 100).toFixed(1)}%`;
        } catch (error) {
            console.error('Error updating dashboard cards:', error);
        }
    }

    // Initial dashboard data load
    updateDashboardCards();
    let currentFilter = 'all';

    // --- Category Click Handlers ---
    function setupCategoryClickHandlers() {
        const categoryMap = {
            'cat-home': 'Home',
            'cat-groceries': 'Groceries',
            'cat-transport': 'Transport',
            'cat-bills': 'Bills',
            'cat-entertainment': 'Entertainment',
            'cat-other': 'Other'
        };

        Object.entries(categoryMap).forEach(([elementId, categoryName]) => {
            const categoryElement = document.getElementById(elementId);
            if (categoryElement) {
                categoryElement.parentElement.style.cursor = 'pointer';
                categoryElement.parentElement.addEventListener('click', () => {
                    openAddExpenseModal(categoryName);
                });
            }
        });
    }

    function openAddExpenseModal(preselectedCategory = '') {
        const modal = document.getElementById('add-new-modal');
        if (!modal) return;
        
        modal.classList.remove('hidden');
        
        // Pre-fill category if provided
        const categoryInput = document.getElementById('modal-expense-category');
        if (categoryInput && preselectedCategory) {
            categoryInput.value = preselectedCategory;
        }
    }
    
    async function loadSummaryAndCharts() {
        try {
            // Load monthly balance
            const balanceRes = await fetch('/api/monthly_balance');
            if (balanceRes.ok) {
                const balanceData = await balanceRes.json();
                document.getElementById('dashboard-balance').textContent = `₹${balanceData.balance.toFixed(2)}`;
                document.getElementById('dashboard-remaining').textContent = `Remaining: ₹${balanceData.remaining.toFixed(2)}`;
            }
            
            // Load category percentages
            const catRes = await fetch('/api/category_percentages');
            if (catRes.ok) {
                const percentages = await catRes.json();
                console.log('Category percentages loaded:', percentages);
                Object.keys(percentages).forEach(cat => {
                    const el = document.getElementById(`cat-${cat.toLowerCase()}`);
                    if (el) {
                        el.textContent = `${percentages[cat]}%`;
                        console.log(`Updated cat-${cat.toLowerCase()} to ${percentages[cat]}%`);
                    } else {
                        console.log(`Element not found: cat-${cat.toLowerCase()}`);
                    }
                });
            }
            
            // Load 30-day expenses
            const day30Res = await fetch('/api/30_day_expenses');
            if (day30Res.ok) {
                const expenses30 = await day30Res.json();
                update30DayChart(expenses30);
            }
            
            // Load monthly comparison
            const compRes = await fetch('/api/monthly_comparison');
            console.log('Monthly comparison response status:', compRes.status);
            if (compRes.ok) {
                const comp = await compRes.json();
                console.log('Monthly comparison data received:', comp);
                const lastMonthEl = document.getElementById('last-month-total');
                const currentMonthEl = document.getElementById('current-month-total');
                const differenceEl = document.getElementById('month-difference');
                if (lastMonthEl) lastMonthEl.textContent = `₹${comp.last_month.toFixed(2)}`;
                if (currentMonthEl) currentMonthEl.textContent = `₹${comp.current_month.toFixed(2)}`;
                if (differenceEl) differenceEl.textContent = `₹${Math.abs(comp.difference).toFixed(2)}`;
                updateMonthlyComparisonChart(comp);
            } else {
                console.error('Failed to fetch monthly comparison data:', compRes.status);
                const errorText = await compRes.text();
                console.error('Error response:', errorText);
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
            
            // Load upcoming and reminders
            await loadUpcomingSection();
            await loadRemindersSection();
            
        } catch (error) {
            console.error('Error loading dashboard:', error);
        }
    }
    
    let day30ChartType = 'bar';
    
    function update30DayChart(expenses) {
        const ctx = document.getElementById('30day-expense-chart');
        if (!ctx) {
            console.log('30day-expense-chart element not found');
            return;
        }
        
        const canvasCtx = ctx.getContext('2d');
        if (!canvasCtx) {
            console.error('Could not get 2D context for 30-day chart');
            return;
        }
        
        const labels = Object.keys(expenses);
        const data = Object.values(expenses);
        
        if (window.day30Chart) window.day30Chart.destroy();
        
        // Handle case where there's no data
        if (labels.length === 0) {
            // Show empty chart with placeholder data
            window.day30Chart = new Chart(canvasCtx, {
                type: day30ChartType,
                data: {
                    labels: ['No Data'],
                    datasets: [{
                        label: 'Daily Expenses',
                        data: [0],
                        backgroundColor: '#E5E7EB',
                        borderColor: '#E5E7EB',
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
                        legend: { display: false }
                    },
                    scales: {
                        y: { 
                            beginAtZero: true,
                            grid: {
                                color: 'rgba(0, 0, 0, 0.05)'
                            }
                        },
                        x: {
                            grid: {
                                display: false
                            }
                        }
                    }
                }
            });
        } else {
            window.day30Chart = new Chart(canvasCtx, {
                type: day30ChartType,
                data: {
                    labels: labels,
                    datasets: [{
                        label: 'Daily Expenses',
                        data: data,
                        backgroundColor: '#6366F1',
                        borderColor: '#6366F1',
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
                        legend: { display: false }
                    },
                    scales: {
                        y: { 
                            beginAtZero: true,
                            grid: {
                                color: 'rgba(0, 0, 0, 0.05)'
                            }
                        },
                        x: {
                            grid: {
                                display: false
                            }
                        }
                    }
                }
            });
        }
        console.log('30-day chart created successfully with type:', day30ChartType);
    }
    
    function updateMonthlyComparisonChart(comp) {
            console.log('updateMonthlyComparisonChart called with:', comp);
            
            const ctx = document.getElementById('monthly-comparison-chart');
            console.log('Looking for element with id "monthly-comparison-chart":', ctx);
            
            if (!ctx) {
                console.log('monthly-comparison-chart element not found');
                // Check if it exists with a different ID
                const altCtx = document.getElementById('monthly-comparison');
                console.log('Looking for element with id "monthly-comparison":', altCtx);
                return;
            }
            
            const canvasCtx = ctx.getContext('2d');
            if (!canvasCtx) {
                console.error('Could not get 2D context for monthly comparison chart');
                return;
            }
            
            if (window.monthCompChart) {
                console.log('Destroying existing monthly comparison chart');
                window.monthCompChart.destroy();
            }
            
            // Handle case where there's no data
            const lastMonth = comp.last_month || 0;
            const currentMonth = comp.current_month || 0;
            
            console.log('Creating monthly comparison chart with data:', { lastMonth, currentMonth });
            
            try {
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
                            y: { beginAtZero: true }
                        }
                    }
                });
                console.log('Monthly comparison chart created successfully');
            } catch (error) {
                console.error('Error creating monthly comparison chart:', error);
            }
        } // Category modal functions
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
                        <form onsubmit="addCategory(event)">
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
                const categorySelect = document.getElementById('modal-expense-category');
                if (categorySelect) {
                    const catsRes = await fetch('/api/categories');
                    const cats = await catsRes.json();
                    categorySelect.innerHTML = cats.map(cat => `<option value="${cat}">${cat}</option>`).join('');
                }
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
    
        
    // Initialize dashboard on load
    loadSummaryAndCharts();
    
    // Setup category click handlers
    document.querySelectorAll('.category-item').forEach(catEl => {
        catEl.addEventListener('click', () => {
            const catName = catEl.querySelector('span.text-xs').textContent.trim();
            openAddExpenseModal(catName);
        });
    });
});