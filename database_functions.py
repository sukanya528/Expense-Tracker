# Additional database functions for monthly balance

def create_monthly_balance_table():
    """Creates the monthly_balance table for storing user monthly balances."""
    import sqlite3
    DATABASE_NAME = 'expenses.db'
    conn = sqlite3.connect(DATABASE_NAME)
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS monthly_balance (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            month TEXT NOT NULL,
            balance REAL NOT NULL,
            UNIQUE(user_id, month),
            FOREIGN KEY (user_id) REFERENCES users (id)
        )
    ''')
    conn.commit()
    conn.close()

def set_monthly_balance(user_id, month_str, balance):
    """Set the monthly balance for a user"""
    import sqlite3
    DATABASE_NAME = 'expenses.db'
    conn = sqlite3.connect(DATABASE_NAME)
    cursor = conn.cursor()
    cursor.execute("""
        INSERT OR REPLACE INTO monthly_balance (user_id, month, balance) 
        VALUES (?, ?, ?)
    """, (user_id, month_str, balance))
    conn.commit()
    conn.close()

def get_monthly_balance(user_id, month_str):
    """Get the monthly balance for a user"""
    import sqlite3
    DATABASE_NAME = 'expenses.db'
    conn = sqlite3.connect(DATABASE_NAME)
    cursor = conn.cursor()
    cursor.execute("SELECT balance FROM monthly_balance WHERE user_id = ? AND month = ?", (user_id, month_str))
    result = cursor.fetchone()
    conn.close()
    return result[0] if result else 0

def get_current_month_expenses(user_id):
    """Get total expenses for current month"""
    import sqlite3
    from datetime import datetime
    DATABASE_NAME = 'expenses.db'
    current_month = datetime.now().strftime('%Y-%m')
    conn = sqlite3.connect(DATABASE_NAME)
    cursor = conn.cursor()
    cursor.execute("""
        SELECT COALESCE(SUM(amount), 0) as total 
        FROM expenses 
        WHERE user_id = ? AND strftime('%Y-%m', date) = ?
    """, (user_id, current_month))
    result = cursor.fetchone()
    conn.close()
    return abs(result[0]) if result[0] else 0

def get_monthly_expenses_by_category(user_id, month_str):
    """Get expenses by category for a specific month"""
    import sqlite3
    DATABASE_NAME = 'expenses.db'
    conn = sqlite3.connect(DATABASE_NAME)
    cursor = conn.cursor()
    cursor.execute("""
        SELECT category, COALESCE(SUM(amount), 0) as total
        FROM expenses 
        WHERE user_id = ? AND strftime('%Y-%m', date) = ?
        GROUP BY category
        ORDER BY total DESC
    """, (user_id, month_str))
    results = cursor.fetchall()
    conn.close()
    return {row[0]: abs(row[1]) for row in results}

def get_last_month_expenses(user_id):
    """Get total expenses for last month"""
    import sqlite3
    from datetime import datetime, date
    DATABASE_NAME = 'expenses.db'
    today = date.today()
    if today.month == 1:
        last_month = today.replace(year=today.year-1, month=12)
    else:
        last_month = today.replace(month=today.month-1)
    last_month_str = last_month.strftime('%Y-%m')
    
    conn = sqlite3.connect(DATABASE_NAME)
    cursor = conn.cursor()
    cursor.execute("""
        SELECT COALESCE(SUM(amount), 0) as total 
        FROM expenses 
        WHERE user_id = ? AND strftime('%Y-%m', date) = ?
    """, (user_id, last_month_str))
    result = cursor.fetchone()
    conn.close()
    return abs(result[0]) if result[0] else 0

def get_30_day_expenses(user_id):
    """Get expenses for the last 30 days grouped by date"""
    import sqlite3
    from datetime import datetime, timedelta
    DATABASE_NAME = 'expenses.db'
    end_date = datetime.now()
    start_date = end_date - timedelta(days=30)
    
    conn = sqlite3.connect(DATABASE_NAME)
    cursor = conn.cursor()
    cursor.execute("""
        SELECT date, COALESCE(SUM(amount), 0) as total
        FROM expenses 
        WHERE user_id = ? AND date >= ? AND date <= ?
        GROUP BY date
        ORDER BY date
    """, (user_id, start_date.strftime('%Y-%m-%d'), end_date.strftime('%Y-%m-%d')))
    results = cursor.fetchall()
    conn.close()
    return {row[0]: abs(row[1]) for row in results}
