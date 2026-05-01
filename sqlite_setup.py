"""
SQLite Database Setup for Landslide Prediction System
Alternative to MySQL - works without any installation
"""

import sqlite3
import os
from datetime import datetime
import hashlib

def create_sqlite_databases():
    """Create SQLite databases for the system"""
    
    # Create databases directory if it doesn't exist
    if not os.path.exists('databases'):
        os.makedirs('databases')
    
    # Create auth database
    auth_conn = sqlite3.connect('databases/landslide_auth.db')
    auth_cursor = auth_conn.cursor()
    
    auth_cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            username   TEXT NOT NULL UNIQUE,
            email      TEXT NOT NULL UNIQUE,
            password   TEXT NOT NULL,
            phone      TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
    """)
    
    # Create data database
    data_conn = sqlite3.connect('databases/landslide_db.db')
    data_cursor = data_conn.cursor()
    
    data_cursor.execute("""
        CREATE TABLE IF NOT EXISTS predictions (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id       INTEGER,
            rainfall      REAL,
            temperature   REAL,
            soil_moisture REAL,
            slope         REAL,
            elevation     REAL,
            vegetation    REAL,
            probability   REAL,
            risk_level    TEXT,
            sms_sent      INTEGER DEFAULT 0,
            created_at    TEXT DEFAULT CURRENT_TIMESTAMP
        )
    """)
    
    data_cursor.execute("""
        CREATE TABLE IF NOT EXISTS sensor_readings (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            location      TEXT,
            rainfall      REAL,
            soil_moisture REAL,
            probability   REAL,
            risk_level    TEXT,
            alert_sent    INTEGER DEFAULT 0,
            recorded_at   TEXT DEFAULT CURRENT_TIMESTAMP
        )
    """)
    
    # Insert sample data
    sample_readings = [
        ('Joshimath', 185.0, 78.0, 45.2, 'MODERATE', 0),
        ('Kedarnath', 310.0, 92.0, 78.5, 'HIGH', 0),
        ('Chamoli', 195.0, 74.0, 38.1, 'MODERATE', 0),
        ('Rudraprayag', 175.0, 68.0, 25.3, 'LOW', 0),
        ('Uttarkashi', 200.0, 72.0, 42.7, 'MODERATE', 0),
        ('Badrinath', 260.0, 85.0, 65.4, 'HIGH', 0),
        ('Tehri', 155.0, 62.0, 18.9, 'LOW', 0),
        ('Pauri', 130.0, 55.0, 12.3, 'SAFE', 0),
        ('Nainital', 120.0, 50.0, 8.7, 'SAFE', 0),
        ('Almora', 110.0, 45.0, 15.2, 'SAFE', 0),
    ]
    
    data_cursor.executemany("""
        INSERT INTO sensor_readings (location, rainfall, soil_moisture, probability, risk_level, alert_sent)
        VALUES (?, ?, ?, ?, ?, ?)
    """, sample_readings)
    
    # Create a demo user
    demo_password = hashlib.sha256('demo123'.encode()).hexdigest()
    auth_cursor.execute("""
        INSERT INTO users (username, email, password, phone)
        VALUES (?, ?, ?, ?)
    """, ('demo', 'demo@landslide.com', demo_password, '+1234567890'))
    
    # Commit and close
    auth_conn.commit()
    data_conn.commit()
    auth_conn.close()
    data_conn.close()
    
    print("SQLite databases created successfully!")
    print("   - databases/landslide_auth.db")
    print("   - databases/landslide_db.db")
    print()
    print("Demo user created:")
    print("   Username: demo")
    print("   Password: demo123")
    print()
    print("Sample sensor data inserted for testing")

def test_sqlite_connection():
    """Test SQLite database connections"""
    try:
        # Test auth database
        auth_conn = sqlite3.connect('databases/landslide_auth.db')
        auth_cursor = auth_conn.cursor()
        auth_cursor.execute("SELECT COUNT(*) FROM users")
        user_count = auth_cursor.fetchone()[0]
        
        # Test data database
        data_conn = sqlite3.connect('databases/landslide_db.db')
        data_cursor = data_conn.cursor()
        data_cursor.execute("SELECT COUNT(*) FROM sensor_readings")
        sensor_count = data_cursor.fetchone()[0]
        
        auth_conn.close()
        data_conn.close()
        
        print(f"SQLite connection test successful!")
        print(f"   Users: {user_count}")
        print(f"   Sensor readings: {sensor_count}")
        
        return True
        
    except Exception as e:
        print(f"SQLite connection test failed: {e}")
        return False

if __name__ == "__main__":
    print("SQLite Database Setup for Landslide System")
    print("=" * 50)
    print()
    
    create_sqlite_databases()
    print()
    
    if test_sqlite_connection():
        print("\nSQLite setup completed successfully!")
        print("\nNext steps:")
        print("1. Update app.py to use SQLite instead of MySQL")
        print("2. Run the application: python app.py")
        print("3. Login with demo user")
    else:
        print("\nSQLite setup failed!")
