import sqlite3

def migrate_database():
    conn = sqlite3.connect('expenses.db')
    cursor = conn.cursor()
    
    try:
        # Add category and amount columns to upcoming table if they don't exist
        print("Checking upcoming table columns...")
        cursor.execute("PRAGMA table_info(upcoming)")
        columns = [column[1] for column in cursor.fetchall()]
        
        if 'category' not in columns:
            print("Adding category column to upcoming table...")
            cursor.execute("ALTER TABLE upcoming ADD COLUMN category TEXT")
        
        if 'amount' not in columns:
            print("Adding amount column to upcoming table...")
            cursor.execute("ALTER TABLE upcoming ADD COLUMN amount REAL DEFAULT 0")
        
        # Add category column to reminders table if it doesn't exist
        print("Checking reminders table columns...")
        cursor.execute("PRAGMA table_info(reminders)")
        columns = [column[1] for column in cursor.fetchall()]
        
        if 'category' not in columns:
            print("Adding category column to reminders table...")
            cursor.execute("ALTER TABLE reminders ADD COLUMN category TEXT")
        
        conn.commit()
        print("Database migration completed successfully!")
        
    except Exception as e:
        print(f"Migration error: {e}")
        conn.rollback()
    finally:
        conn.close()

if __name__ == "__main__":
    migrate_database()
