#!/usr/bin/env python3
"""
Migration script to add missing columns to upcoming and reminders tables
"""

import sqlite3
import os

def get_db_connection():
    """Get a connection to the database."""
    if not os.path.exists('expenses.db'):
        print("Database not found!")
        return None
    conn = sqlite3.connect('expenses.db')
    conn.row_factory = sqlite3.Row
    return conn

def add_missing_columns():
    """Add missing columns to upcoming and reminders tables."""
    conn = get_db_connection()
    if not conn:
        return
    
    cursor = conn.cursor()
    
    try:
        # Check if upcoming table exists and has the required columns
        cursor.execute("PRAGMA table_info(upcoming)")
        upcoming_columns = [row[1] for row in cursor.fetchall()]
        
        if 'upcoming' in upcoming_columns:
            print("Upcoming table exists")
            
            # Add category column if missing
            if 'category' not in upcoming_columns:
                print("Adding category column to upcoming table...")
                cursor.execute("ALTER TABLE upcoming ADD COLUMN category TEXT DEFAULT ''")
                print("✓ Added category column to upcoming table")
            
            # Add amount column if missing
            if 'amount' not in upcoming_columns:
                print("Adding amount column to upcoming table...")
                cursor.execute("ALTER TABLE upcoming ADD COLUMN amount REAL DEFAULT 0")
                print("✓ Added amount column to upcoming table")
        else:
            print("Upcoming table does not exist")
        
        # Check if reminders table exists and has the required columns
        cursor.execute("PRAGMA table_info(reminders)")
        reminders_columns = [row[1] for row in cursor.fetchall()]
        
        if 'reminders' in reminders_columns:
            print("Reminders table exists")
            
            # Add category column if missing
            if 'category' not in reminders_columns:
                print("Adding category column to reminders table...")
                cursor.execute("ALTER TABLE reminders ADD COLUMN category TEXT DEFAULT ''")
                print("✓ Added category column to reminders table")
        else:
            print("Reminders table does not exist")
        
        conn.commit()
        print("Migration completed successfully!")
        
        # Show current table structures
        print("\nCurrent upcoming table structure:")
        cursor.execute("PRAGMA table_info(upcoming)")
        for row in cursor.fetchall():
            print(f"  {row[1]} ({row[2]})")
        
        print("\nCurrent reminders table structure:")
        cursor.execute("PRAGMA table_info(reminders)")
        for row in cursor.fetchall():
            print(f"  {row[1]} ({row[2]})")
        
    except Exception as e:
        print(f"Error during migration: {e}")
        conn.rollback()
    finally:
        conn.close()

if __name__ == '__main__':
    add_missing_columns()
