"""
MySQL Configuration Helper
Tests different MySQL connection configurations
"""

import mysql.connector
from mysql.connector import Error

def test_mysql_connection():
    """Test various MySQL connection configurations"""
    
    configs = [
        # Try with no password
        {
            'host': 'localhost',
            'user': 'root',
            'password': ''
        },
        # Try with common default passwords
        {
            'host': 'localhost',
            'user': 'root',
            'password': 'root'
        },
        {
            'host': 'localhost',
            'user': 'root',
            'password': 'password'
        },
        {
            'host': 'localhost',
            'user': 'root',
            'password': 'mysql'
        },
        # Try with different users
        {
            'host': 'localhost',
            'user': 'mysql',
            'password': ''
        },
        {
            'host': 'localhost',
            'user': 'mysql',
            'password': 'mysql'
        }
    ]
    
    for i, config in enumerate(configs, 1):
        try:
            print(f"Testing configuration {i}: {config['user']}@{config['host']} with password '{config['password']}'")
            
            connection = mysql.connector.connect(**config)
            cursor = connection.cursor()
            cursor.execute("SELECT VERSION()")
            version = cursor.fetchone()[0]
            
            print(f"SUCCESS! MySQL Version: {version}")
            print(f"   Working configuration: {config}")
            
            cursor.close()
            connection.close()
            return config
            
        except Error as e:
            print(f"Failed: {e}")
            print()
    
    print("No working configuration found!")
    print("\nSolutions:")
    print("1. Reset MySQL root password")
    print("2. Create a new MySQL user")
    print("3. Use SQLite instead of MySQL")
    print("4. Run without database (demo mode)")
    
    return None

def create_mysql_user():
    """Instructions for creating a new MySQL user"""
    print("\nTo create a new MySQL user, run these commands in MySQL:")
    print("""
-- Connect to MySQL as root (you'll need the root password)
mysql -u root -p

-- Create a new user for the landslide system
CREATE USER 'landslide_user'@'localhost' IDENTIFIED BY 'landslide123';

-- Grant necessary permissions
GRANT ALL PRIVILEGES ON landslide_auth.* TO 'landslide_user'@'localhost';
GRANT ALL PRIVILEGES ON landslide_db.* TO 'landslide_user'@'localhost';

-- Apply changes
FLUSH PRIVILEGES;

-- Exit
EXIT;
""")

def reset_root_password():
    """Instructions for resetting MySQL root password"""
    print("\nTo reset MySQL root password on Windows:")
    print("""
1. Stop MySQL service:
   net stop mysql

2. Create a text file with the command:
   ALTER USER 'root'@'localhost' IDENTIFIED BY 'new_password';

3. Save it as C:\\mysql-init.txt

4. Start MySQL with init file:
   mysqld --init-file=C:\\mysql-init.txt --console

5. Remove the init file and restart MySQL:
   net start mysql
""")

def main():
    """Main configuration helper"""
    print("MySQL Configuration Helper for Landslide System")
    print("=" * 50)
    print()
    
    config = test_mysql_connection()
    
    if config:
        print("\nFound working configuration!")
        print("Update your app.py with these database settings:")
        print(f"""
AUTH_DB_CONFIG = {{
    'host': '{config['host']}',
    'user': '{config['user']}',
    'password': '{config['password']}',
    'database': 'landslide_auth'
}}

DB_CONFIG = {{
    'host': '{config['host']}',
    'user': '{config['user']}',
    'password': '{config['password']}',
    'database': 'landslide_db'
}}
""")
    else:
        create_mysql_user()
        reset_root_password()

if __name__ == "__main__":
    main()
