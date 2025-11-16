import sqlite3
from datetime import datetime, timedelta

DATABASE_NAME = 'expenses.db'

def get_db_connection():
    """Establishes a connection to the database."""
    conn = sqlite3.connect(DATABASE_NAME)
    conn.row_factory = sqlite3.Row
    return conn

# --- Table Creation (No changes to expenses) ---
def create_expenses_table():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS expenses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            category TEXT NOT NULL,
            amount REAL NOT NULL,
            date TEXT NOT NULL,
            vibe TEXT DEFAULT '😐',
            user_id INTEGER NOT NULL,
            FOREIGN KEY (user_id) REFERENCES users (id)
        )
    ''')
    conn.commit()
    conn.close()

# --- Budgets table (per-user, per-month) ---
def create_budgets_table():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS budgets (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            month TEXT NOT NULL, -- e.g., 2025-11
            amount REAL NOT NULL,
            UNIQUE(user_id, month),
            FOREIGN KEY (user_id) REFERENCES users (id)
        )
    ''')
    conn.commit()
    conn.close()

# --- Categories (per-user) ---
def create_categories_table():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS categories (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            UNIQUE(user_id, name),
            FOREIGN KEY (user_id) REFERENCES users (id)
        )
    ''')
    conn.commit()
    conn.close()

def add_default_categories(user_id):
    """Add default categories for a new user"""
    default_categories = ['Food', 'Transport', 'Bills', 'Entertainment', 'Shopping', 'Health', 'Education', 'Other']
    conn = get_db_connection()
    cursor = conn.cursor()
    for category in default_categories:
        try:
            cursor.execute('INSERT INTO categories (user_id, name) VALUES (?, ?)', (user_id, category))
        except sqlite3.IntegrityError:
            # Category already exists, skip
            pass
    conn.commit()
    conn.close()

def sync_expense_categories(user_id):
    """Add categories from existing expenses to categories table"""
    conn = get_db_connection()
    cursor = conn.cursor()
    # Get all unique categories from expenses
    cursor.execute("SELECT DISTINCT category FROM expenses WHERE user_id = ? AND category IS NOT NULL AND category != ''", (user_id,))
    expense_categories = [row[0] for row in cursor.fetchall()]
    
    # Get existing categories
    cursor.execute("SELECT name FROM categories WHERE user_id = ?", (user_id,))
    existing_categories = [row[0] for row in cursor.fetchall()]
    
    # Add missing categories
    for category in expense_categories:
        if category not in existing_categories:
            try:
                cursor.execute('INSERT INTO categories (user_id, name) VALUES (?, ?)', (user_id, category))
            except sqlite3.IntegrityError:
                pass
    
    conn.commit()
    conn.close()

def get_categories(user_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT name FROM categories WHERE user_id = ? ORDER BY name", (user_id,))
    rows = cursor.fetchall()
    conn.close()
    return [r[0] for r in rows]

def add_category(user_id, name):
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("INSERT INTO categories (user_id, name) VALUES (?, ?)", (user_id, name))
        conn.commit()
        return True
    except sqlite3.IntegrityError:
        return False
    finally:
        conn.close()
# --- MODIFIED: Upgraded the users table ---
def create_users_table():
    """Creates the users table with email and full_name."""
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # First, check if budget column exists
    cursor.execute("PRAGMA table_info(users)")
    columns = cursor.fetchall()
    has_budget = any(col[1] == 'budget' for col in columns)
    
    # Create table if it doesn't exist
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            full_name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            reset_token TEXT,
            reset_token_expiry TIMESTAMP,
            budget REAL DEFAULT 0
        )
    ''')
    
    # Add budget column if it doesn't exist
    if not has_budget:
        try:
            cursor.execute('ALTER TABLE users ADD COLUMN budget REAL DEFAULT 0')
        except sqlite3.OperationalError:
            pass  # Column might have been added by another process
    
    conn.commit()
    conn.close()
    print("Users table checked/created successfully.")

def store_reset_token(email, token, expiry):
    """Stores a password reset token for a user."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('''
        UPDATE users 
        SET reset_token = ?, reset_token_expiry = ? 
        WHERE email = ?
    ''', (token, expiry, email))
    conn.commit()
    conn.close()

def verify_reset_token(token):
    """Verifies if a reset token is valid and not expired."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('''
        SELECT email, reset_token_expiry 
        FROM users 
        WHERE reset_token = ?
    ''', (token,))
    result = cursor.fetchone()
    conn.close()
    
    if not result:
        return None
        
    expiry = datetime.strptime(result['reset_token_expiry'], '%Y-%m-%d %H:%M:%S.%f')
    if expiry < datetime.now():
        return None
        
    return result['email']

# --- MODIFIED: Adds user with new fields ---
def add_user_to_db(full_name, email, password_hash):
    """Adds a new user to the users table."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("INSERT INTO users (full_name, email, password_hash) VALUES (?, ?, ?)", 
                       (full_name, email, password_hash))
        conn.commit()
        return True
    except sqlite3.IntegrityError:
        # This error happens if the email is already taken
        return False
    finally:
        conn.close()

# --- MODIFIED: Finds user by EMAIL now ---
def get_user_by_email(email):
    """Gets a user's data from the database by their email."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE email = ?", (email,))
    user = cursor.fetchone() # fetchone() gets one matching user
    conn.close()
    return user

# --- (No changes to these expense functions) ---
def add_expense_to_db(name, category, amount, vibe, user_id, date_str=None):
    conn = get_db_connection()
    today_date = datetime.now().date()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO expenses (name, category, amount, date, vibe, user_id) VALUES (?, ?, ?, ?, ?, ?)",
        (name, category, amount, str(date_str or today_date), vibe, user_id)
    )
    conn.commit()
    conn.close()

def get_expenses_from_db(user_id, start_date=None):
    conn = get_db_connection()
    cursor = conn.cursor()
    query = "SELECT * FROM expenses WHERE user_id = ? AND date >= ? ORDER BY date DESC" if start_date else "SELECT * FROM expenses WHERE user_id = ? ORDER BY date DESC"
    params = [user_id, str(start_date)] if start_date else [user_id]
    cursor.execute(query, params)
    expenses = cursor.fetchall()
    conn.close()
    return [dict(expense) for expense in expenses]

def delete_expense_from_db(user_id, expense_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM expenses WHERE id = ? AND user_id = ?", (expense_id, user_id))
    deleted = cursor.rowcount
    conn.commit()
    conn.close()
    print(f"Deleted {deleted} rows for expense_id {expense_id}, user_id {user_id}")
    return deleted > 0

def upsert_budget(user_id, month_str, amount):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT OR REPLACE INTO budgets (user_id, month, amount) 
        VALUES (?, ?, ?)
    """, (user_id, month_str, amount))
    conn.commit()
    conn.close()

def get_budget(user_id, month_str):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT amount FROM budgets WHERE user_id = ? AND month = ?", (user_id, month_str))
    row = cursor.fetchone()
    conn.close()
    return row[0] if row else None

def get_summary_for_month(user_id, year, month):
    conn = get_db_connection()
    cursor = conn.cursor()
    start_date = datetime(year, month, 1).date()
    next_month = datetime(year + (month // 12), ((month % 12) + 1), 1).date()
    
    # Get category totals
    cursor.execute(
        """
        SELECT category, ROUND(SUM(amount), 2) as total
        FROM expenses
        WHERE user_id = ? AND date >= ? AND date < ?
        GROUP BY category
        ORDER BY total DESC
        """,
        (user_id, str(start_date), str(next_month))
    )
    by_category = {row[0]: float(row[1]) for row in cursor.fetchall()}

    # Get daily totals
    cursor.execute(
        """
        SELECT date, ROUND(SUM(amount), 2) as total
        FROM expenses
        WHERE user_id = ? AND date >= ? AND date < ?
        GROUP BY date
        ORDER BY date
        """,
        (user_id, str(start_date), str(next_month))
    )
    by_day_rows = cursor.fetchall()
    by_day = [{"date": row[0], "total": float(row[1])} for row in by_day_rows]
    
    conn.close()
    return {"by_category": by_category, "by_day": by_day}

# --- Reminders table (per-user) ---
def create_reminders_table():
    """Creates the reminders table for user reminders."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS reminders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            text TEXT NOT NULL,
            due_date TEXT NOT NULL,
            category TEXT DEFAULT '',
            done INTEGER DEFAULT 0,
            FOREIGN KEY (user_id) REFERENCES users (id)
        )
    ''')
    conn.commit()
    conn.close()

# --- Upcoming table (per-user) ---
def create_upcoming_table():
    """Creates the upcoming table for upcoming expenses/bills."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS upcoming (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            text TEXT NOT NULL,
            due_date TEXT NOT NULL,
            category TEXT DEFAULT '',
            amount REAL DEFAULT 0,
            FOREIGN KEY (user_id) REFERENCES users (id)
        )
    ''')
    conn.commit()
    conn.close()

# --- Helper functions for reminders and upcoming ---
def add_reminder(user_id, text, due_date, category='', done=0):
    """Add a new reminder for a user."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('INSERT INTO reminders (user_id, text, due_date, category, done) VALUES (?, ?, ?, ?, ?)',
                   (user_id, text, due_date, category, done))
    conn.commit()
    conn.close()

def add_upcoming(user_id, text, due_date, category='', amount=0):
    """Add a new upcoming expense/bill for a user."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('INSERT INTO upcoming (user_id, text, due_date, category, amount) VALUES (?, ?, ?, ?, ?)', 
                   (user_id, text, due_date, category, amount))
    conn.commit()
    conn.close()

def get_reminders(user_id):
    """Get all reminders for a user."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('SELECT id, text, due_date, category, done FROM reminders WHERE user_id = ? ORDER BY due_date ASC', (user_id,))
    reminders = cursor.fetchall()
    conn.close()
    return [dict(row) for row in reminders]

def get_upcoming(user_id):
    """Get all upcoming items for a user."""
    conn = get_db_connection()
    cur = conn.cursor()
    cur.execute("SELECT id, text, due_date, category, amount FROM upcoming WHERE user_id = ? ORDER BY due_date", (user_id,))
    items = [{"id": row[0], "text": row[1], "due_date": row[2], "category": row[3], "amount": row[4]} for row in cur.fetchall()]
    conn.close()
    return items

def get_monthly_expenses_by_category(user_id, month_str):
    """Get expenses grouped by category for a specific month"""
    conn = get_db_connection()
    cur = conn.cursor()
    # month_str format: 'YYYY-MM'
    cur.execute("""
        SELECT category, SUM(amount) as total
        FROM expenses 
        WHERE user_id = ? AND strftime('%Y-%m', date) = ? AND amount < 0
        GROUP BY category
    """, (user_id, month_str))
    result = {row[0]: abs(row[1]) for row in cur.fetchall()}
    conn.close()
    return result

def get_current_month_expenses(user_id):
    """Get total expenses for current month"""
    from datetime import datetime
    conn = get_db_connection()
    cur = conn.cursor()
    current_month = datetime.now().strftime('%Y-%m')
    cur.execute("""
        SELECT SUM(amount) 
        FROM expenses 
        WHERE user_id = ? AND strftime('%Y-%m', date) = ? AND amount < 0
    """, (user_id, current_month))
    result = cur.fetchone()
    conn.close()
    return abs(result[0]) if result and result[0] else 0

def get_last_month_expenses(user_id):
    """Get total expenses for last month"""
    from datetime import datetime, date
    conn = get_db_connection()
    cur = conn.cursor()
    today = date.today()
    if today.month == 1:
        last_month = today.replace(year=today.year-1, month=12)
    else:
        last_month = today.replace(month=today.month-1)
    last_month_str = last_month.strftime('%Y-%m')
    cur.execute("""
        SELECT SUM(amount) 
        FROM expenses 
        WHERE user_id = ? AND strftime('%Y-%m', date) = ? AND amount < 0
    """, (user_id, last_month_str))
    result = cur.fetchone()
    conn.close()
    return abs(result[0]) if result and result[0] else 0

def get_30_day_expenses(user_id):
    """Get daily expenses for last 30 days"""
    from datetime import datetime, timedelta
    conn = get_db_connection()
    cur = conn.cursor()
    end_date = datetime.now().date()
    start_date = end_date - timedelta(days=29)
    
    cur.execute("""
        SELECT date, SUM(amount) as daily_total
        FROM expenses 
        WHERE user_id = ? AND date >= ? AND date <= ? AND amount < 0
        GROUP BY date
        ORDER BY date
    """, (user_id, str(start_date), str(end_date)))
    
    # Create a dict with all dates (including zeros for days with no expenses)
    expenses_by_date = {}
    current_date = start_date
    while current_date <= end_date:
        expenses_by_date[current_date.strftime('%Y-%m-%d')] = 0
        current_date += timedelta(days=1)
    
    # Fill in actual expenses
    for row in cur.fetchall():
        expenses_by_date[row[0]] = abs(row[1])
    
    conn.close()
    return expenses_by_date

def create_requirements_file():
    """Create requirements.txt file with necessary dependencies."""
    requirements_content = '''Flask==3.1.2
Flask-Login==0.6.3
Flask-Bcrypt==1.0.1
Werkzeug==3.1.3
reportlab==4.2.2'''
    try:
        with open('requirements.txt', 'w') as f:
            f.write(requirements_content)
        print("requirements.txt created successfully.")
        return True
    except Exception as e:
        print(f"Error creating requirements.txt: {e}")
        return False

if __name__ == '__main__':
    # Create requirements.txt first
    create_requirements_file()
    
    # Initialize database tables
    create_users_table()
    create_expenses_table()
    create_budgets_table()
    create_categories_table()
    create_reminders_table()
    create_upcoming_table()
    create_monthly_balance_table()