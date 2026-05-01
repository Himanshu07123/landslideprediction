"""
Database Setup Script for Landslide Prediction System
Creates the necessary databases and tables for the application
"""

import mysql.connector
from mysql.connector import Error

def create_databases():
    """Create the required databases"""
    try:
        # Connect to MySQL server (without specifying database)
        connection = mysql.connector.connect(
            host='localhost',
            user='root',
            password=''
        )
        
        cursor = connection.cursor()
        
        # Create databases
        cursor.execute("CREATE DATABASE IF NOT EXISTS landslide_auth")
        cursor.execute("CREATE DATABASE IF NOT EXISTS landslide_db")
        
        print("✅ Databases created successfully")
        
        cursor.close()
        connection.close()
        
        return True
        
    except Error as e:
        print(f"❌ Error creating databases: {e}")
        return False

def create_tables():
    """Create the required tables"""
    try:
        # Connect to landslide_auth database
        connection = mysql.connector.connect(
            host='localhost',
            user='root',
            password='',
            database='landslide_auth'
        )
        
        cursor = connection.cursor()
        
        # Create users table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id         INT AUTO_INCREMENT PRIMARY KEY,
                username   VARCHAR(80)  NOT NULL UNIQUE,
                email      VARCHAR(120) NOT NULL UNIQUE,
                password   VARCHAR(256) NOT NULL,
                phone      VARCHAR(20),
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        """)
        
        cursor.close()
        connection.close()
        
        # Connect to landslide_db database
        connection = mysql.connector.connect(
            host='localhost',
            user='root',
            password='',
            database='landslide_db'
        )
        
        cursor = connection.cursor()
        
        # Create predictions table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS predictions (
                id            INT AUTO_INCREMENT PRIMARY KEY,
                user_id       INT,
                rainfall      FLOAT,
                temperature   FLOAT,
                soil_moisture FLOAT,
                slope         FLOAT,
                elevation     FLOAT,
                vegetation    FLOAT,
                probability   FLOAT,
                risk_level    VARCHAR(20),
                sms_sent      TINYINT(1) DEFAULT 0,
                created_at    DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        """)
        
        # Create sensor_readings table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS sensor_readings (
                id            INT AUTO_INCREMENT PRIMARY KEY,
                location      VARCHAR(100),
                rainfall      FLOAT,
                soil_moisture FLOAT,
                probability   FLOAT,
                risk_level    VARCHAR(20),
                alert_sent    TINYINT(1) DEFAULT 0,
                recorded_at   DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        """)
        
        connection.commit()
        cursor.close()
        connection.close()
        
        print("✅ Tables created successfully")
        return True
        
    except Error as e:
        print(f"❌ Error creating tables: {e}")
        return False

def insert_sample_data():
    """Insert sample data for testing"""
    try:
        connection = mysql.connector.connect(
            host='localhost',
            user='root',
            password='',
            database='landslide_db'
        )
        
        cursor = connection.cursor()
        
        # Sample sensor readings
        sample_readings = [
            ('Joshimath', 185.0, 78.0, 45.2, 'MODERATE', 0),
            ('Kedarnath', 310.0, 92.0, 78.5, 'HIGH', 0),
            ('Chamoli', 195.0, 74.0, 38.1, 'MODERATE', 0),
            ('Rudraprayag', 175.0, 68.0, 25.3, 'LOW', 0),
            ('Uttarkashi', 200.0, 72.0, 42.7, 'MODERATE', 0),
        ]
        
        cursor.executemany("""
            INSERT INTO sensor_readings (location, rainfall, soil_moisture, probability, risk_level, alert_sent)
            VALUES (%s, %s, %s, %s, %s, %s)
        """, sample_readings)
        
        connection.commit()
        cursor.close()
        connection.close()
        
        print("✅ Sample data inserted successfully")
        return True
        
    except Error as e:
        print(f"❌ Error inserting sample data: {e}")
        return False

def main():
    """Main setup function"""
    print("🏗️  Setting up Landslide Prediction System Database...")
    print()
    
    # Check if MySQL is running
    try:
        connection = mysql.connector.connect(
            host='localhost',
            user='root',
            password=''
        )
        connection.close()
        print("✅ MySQL connection successful")
    except Error as e:
        print(f"❌ Cannot connect to MySQL: {e}")
        print("Please ensure MySQL is installed and running")
        print("Default credentials: host=localhost, user=root, password=''")
        return
    
    print()
    
    # Create databases
    if create_databases():
        print()
        
        # Create tables
        if create_tables():
            print()
            
            # Insert sample data
            insert_sample_data()
            print()
            print("🎉 Database setup completed successfully!")
            print()
            print("You can now run the application with:")
            print("python app.py")
        else:
            print("❌ Failed to create tables")
    else:
        print("❌ Failed to create databases")

if __name__ == "__main__":
    main()
