import sqlite3

conn = sqlite3.connect('expenses.db')
cursor = conn.cursor()

# Check if 'budget' column exists
cursor.execute("PRAGMA table_info(users)")
columns = [col[1] for col in cursor.fetchall()]
if 'budget' not in columns:
    cursor.execute("ALTER TABLE users ADD COLUMN budget REAL DEFAULT 0")
    print("Added 'budget' column to users table.")
else:
    print("'budget' column already exists.")

conn.commit()
conn.close()
