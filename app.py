import os, datetime, hashlib, secrets, threading, time
from flask import (Flask, render_template, request, jsonify,
                   session, redirect, url_for)

try:
    import mysql.connector
    MYSQL_OK = True
except ImportError:
    mysql = None
    MYSQL_OK = False

try:
    import sqlite3
    SQLITE_OK = True
except ImportError:
    sqlite3 = None
    SQLITE_OK = False

try:
    import importlib
    twilio_rest = importlib.import_module('twilio.rest')
    TwilioClient = twilio_rest.Client
    TWILIO_OK = True
except ImportError:
    TwilioClient = None
    TWILIO_OK = False

try:
    import importlib
    model = importlib.import_module('model')
    predict = model.predict
    chart_dendrogram = model.chart_dendrogram
    chart_scatter = model.chart_scatter
    chart_feature_importance = model.chart_feature_importance
    cluster_info = model.cluster_info
    load_model = model.load_model
    MODEL_OK = True
except ImportError:
    model = None
    predict = chart_dendrogram = chart_scatter = chart_feature_importance = cluster_info = load_model = None
    MODEL_OK = False

app = Flask(__name__, static_folder='static', static_url_path='/static')
app.secret_key = 'landslide_secret_key_2024'

AUTH_DB_CONFIG = {
    'host':     'localhost',
    'user':     'root',
    'password': '',               
    'database': 'landslide_auth'
}


DB_CONFIG = {
    'host':     'localhost',
    'user':     'root',
    'password': '',           
    'database': 'landslide_db'
}


TWILIO_SID   = 'ACba465477940d89ab9b5dccc46e5fdc69'
TWILIO_TOKEN = '94310229722cf5d9fae1fa20ea53e379'
TWILIO_FROM  = '+19383487091'                  

SMS_DEBUG_MODE = False

WARNING_INTERVAL_SECONDS = 60   
HIGH_RISK_THRESHOLD      = 60.0  


def _sqlite_connect(path, retries=3, delay=0.5):
    """Connect to SQLite with retry logic for locked database"""
    for attempt in range(retries):
        try:
            conn = sqlite3.connect(path, timeout=30)
            conn.execute('PRAGMA journal_mode=WAL')
            conn.execute('PRAGMA busy_timeout=5000')
            conn.execute('PRAGMA foreign_keys=ON')
            return conn
        except sqlite3.OperationalError as e:
            if 'locked' in str(e).lower() and attempt < retries - 1:
                print(f"[SQLite] Database locked, retry {attempt + 1}/{retries}...")
                time.sleep(delay * (attempt + 1))
            else:
                raise

def get_auth_db():
    # Try SQLite first, fallback to MySQL
    if SQLITE_OK:
        try:
            return _sqlite_connect('databases/landslide_auth.db')
        except Exception as e:
            print(f"[SQLite Auth DB] Error: {e}")
    
    if MYSQL_OK:
        try:
            return mysql.connector.connect(**AUTH_DB_CONFIG)
        except Exception as e:
            print(f"[MySQL Auth DB] Connection error: {e}")
    
    return None

def get_data_db():
    # Try SQLite first, fallback to MySQL
    if SQLITE_OK:
        try:
            return _sqlite_connect('databases/landslide_db.db')
        except Exception as e:
            print(f"[SQLite Data DB] Error: {e}")
    
    if MYSQL_OK:
        try:
            return mysql.connector.connect(**DB_CONFIG)
        except Exception as e:
            print(f"[MySQL Data DB] Connection error: {e}")
    
    return None

def get_db():
    # Try SQLite first, fallback to MySQL
    if SQLITE_OK:
        try:
            return _sqlite_connect('databases/landslide_db.db')
        except Exception as e:
            print(f"[SQLite DB] Error: {e}")
    
    if MYSQL_OK:
        try:
            return mysql.connector.connect(**DB_CONFIG)
        except Exception as e:
            print(f"[MySQL DB] Connection error: {e}")
    
    return None

def init_db():
    
    conn = get_auth_db()
    if conn:
        cur = conn.cursor()
        cur.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id         INTEGER PRIMARY KEY AUTOINCREMENT,
                username   TEXT  NOT NULL UNIQUE,
                email      TEXT NOT NULL UNIQUE,
                password   TEXT NOT NULL,
                phone      TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        """)
        conn.commit()
        cur.close(); conn.close()
        print("[Auth DB] Ready — landslide_auth")
    else:
        print("[Auth DB] Not available")

    
    conn = get_data_db()
    if conn:
        cur = conn.cursor()
        cur.execute("""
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
                created_at    DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        """)
        cur.execute("""
            CREATE TABLE IF NOT EXISTS sensor_readings (
                id            INTEGER PRIMARY KEY AUTOINCREMENT,
                location      TEXT,
                rainfall      REAL,
                soil_moisture REAL,
                probability   REAL,
                risk_level    TEXT,
                alert_sent    INTEGER DEFAULT 0,
                recorded_at   DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        """)
        conn.commit()
        cur.close(); conn.close()
        print("[Data DB] Ready — landslide_data")
    else:
        print("[Data DB] Not available")

def hash_password(password):
    return hashlib.sha256(password.encode()).hexdigest()



def register_user(username, email, password, phone=''):
    conn = get_auth_db()   
    if not conn:
        return False, 'Database not available'
    try:
        cur = conn.cursor()
        hashed_password = hash_password(password)
        cur.execute("INSERT INTO users (username, password, phone, email) VALUES (%s, %s, %s, %s)", (username, hashed_password, phone or '+918273388910', email))
        conn.commit()
        cur.close(); conn.close()
        return True, 'Registered successfully'
    except Exception as e:
        if "UNIQUE constraint failed" in str(e) or "IntegrityError" in str(e):
            return False, 'Username or email already exists'
        return False, str(e)


def login_user(username, password):
    conn = get_auth_db()   
    if not conn:
        return None
    try:
        cur = conn.cursor()
        cur.execute(
            "SELECT * FROM users WHERE username=? AND password=?",
            (username, hash_password(password))
        )
        user = cur.fetchone()
        cur.close(); conn.close()
        
        # Convert tuple to dict for compatibility
        if user:
            columns = ['id', 'username', 'email', 'password', 'phone', 'created_at']
            user = dict(zip(columns, user))
        
        return user
    except Exception:
        return None


def get_user_by_id(user_id):
    conn = get_auth_db()   
    if not conn:
        return None
    try:
        cur = conn.cursor()
        cur.execute(
            "SELECT id,username,email,phone,created_at FROM users WHERE id=?",
            (user_id,))
        user = cur.fetchone()
        cur.close(); conn.close()
        
        # Convert tuple to dict for compatibility
        if user:
            columns = ['id', 'username', 'email', 'phone', 'created_at']
            user = dict(zip(columns, user))
        
        return user
    except Exception:
        return None


def save_prediction(data, result, user_id=None, sms_sent=0):
    conn = get_db()   
    if not conn:
        return
    try:
        cur = conn.cursor()
        cur.execute("INSERT INTO predictions (user_id, rainfall, temperature, soil_moisture, slope, elevation, vegetation, probability, risk_level, sms_sent) VALUES (?,?,?,?,?,?,?,?,?,?)", (user_id, data.get('rainfall'), data.get('temperature'), data.get('soil_moisture'), data.get('slope'), data.get('elevation'), data.get('vegetation'), result['probability'], result['risk_level'], sms_sent))
        conn.commit()
        cur.close()
        conn.close()
    except Exception as e:
        print(f"[DB] Save prediction error: {e}")


def get_history(user_id=None, limit=15):
    conn = get_db()   
    if not conn:
        return []
    try:
        cur = conn.cursor()
        if user_id:
            cur.execute("SELECT * FROM predictions WHERE user_id=? ORDER BY created_at DESC LIMIT ?", (user_id, limit))
        else:
            cur.execute("SELECT * FROM predictions ORDER BY created_at DESC LIMIT ?", (limit,))
        rows = cur.fetchall()
        cur.close()
        conn.close()
        
        result = []
        for r in rows:
            columns = ['id', 'user_id', 'rainfall', 'temperature', 'soil_moisture', 'slope', 'elevation', 'vegetation', 'probability', 'risk_level', 'sms_sent', 'created_at']
            row_dict = dict(zip(columns, r))
            if row_dict.get('created_at'):
                row_dict['created_at'] = str(row_dict['created_at'])
            result.append(row_dict)
        return result
    except Exception:
        return []


def send_email_alert(to_email, location, probability, risk_level):
    """Send email alert as backup to SMS"""
    try:
        import smtplib
        from email.mime.text import MIMEText
        from email.mime.multipart import MIMEMultipart
        
        # Gmail SMTP (use app password)
        smtp_server = "smtp.gmail.com"
        smtp_port = 587
        sender_email = "landslide.alert@gmail.com"
        sender_password = "app_password_here"  # User needs to set this
        
        msg = MIMEMultipart()
        msg['From'] = sender_email
        msg['To'] = to_email
        msg['Subject'] = f"LANDSLIDE ALERT - {risk_level} RISK"
        
        body = f"""
        LANDSLIDE RISK ALERT
        
        Location: {location}
        Risk Level: {risk_level}
        Probability: {probability}%
        Time: {datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S')}
        
        Please take immediate precautions!
        """
        
        msg.attach(MIMEText(body, 'plain'))
        
        server = smtplib.SMTP(smtp_server, smtp_port)
        server.starttls()
        server.login(sender_email, sender_password)
        text = msg.as_string()
        server.sendmail(sender_email, to_email, text)
        server.quit()
        
        print(f"[EMAIL] Alert sent to {to_email}")
        return True
    except Exception as e:
        print(f"[EMAIL] Error: {e}")
        return False

def send_whatsapp_alert(to_number, location, probability, risk_level):
    """Send WhatsApp alert using Twilio WhatsApp"""
    try:
        client = TwilioClient(TWILIO_SID, TWILIO_TOKEN)
        msg = f"LANDSLIDE ALERT - Location: {location}, Risk: {risk_level}, Probability: {probability}%"
        
        # Send WhatsApp message
        client.messages.create(
            body=msg,
            from_='whatsapp:+14155238886',  # Twilio WhatsApp sandbox number
            to=f'whatsapp:{to_number}'
        )
        print(f"[WHATSAPP] Alert sent to {to_number}")
        return True
    except Exception as e:
        print(f"[WHATSAPP] Error: {e}")
        return False

def send_sms_alert(to_number, location, probability, risk_level):
    # Check if Twilio is properly configured
    twilio_configured = TWILIO_OK and TWILIO_SID and TWILIO_TOKEN and TWILIO_FROM
    
    # Try SMS first (direct)
    if twilio_configured and not SMS_DEBUG_MODE:
        try:
            client = TwilioClient(TWILIO_SID, TWILIO_TOKEN)
            msg = f"WARNING: HEAVY LANDSLIDE RISK - HIGH risk of landslides in your area. Location: {location}, Risk: {risk_level}, Probability: {probability}%"
            client.messages.create(body=msg, from_=TWILIO_FROM, to=to_number)
            print(f"[SMS] Sent to {to_number}: {location} - {risk_level}")
            return True
        except Exception as e:
            print(f"[SMS] Error: {e}")
            # Try WhatsApp as backup
            if send_whatsapp_alert(to_number, location, probability, risk_level):
                return True
            print(f"[SMS] Both SMS and WhatsApp failed, falling back to debug mode")
    
    # Debug mode or fallback
    msg = f"WARNING: HEAVY LANDSLIDE RISK - HIGH risk of landslides in your area. Location: {location}, Risk: {risk_level}, Probability: {probability}%"
    print(f"[SMS DEBUG] To: {to_number}")
    print(f"[SMS DEBUG] Message: {msg}")
    if not TWILIO_OK:
        print("[SMS DEBUG] Twilio library not installed - SMS simulated")
    elif not twilio_configured:
        print("[SMS DEBUG] Twilio credentials not configured - SMS simulated")
    elif SMS_DEBUG_MODE:
        print("[SMS DEBUG] Debug mode enabled - SMS simulated")
    return True


def notify_all_users(location, probability, risk_level):
    conn = get_auth_db()
    if not conn:
        return 0
    try:
        cur = conn.cursor()
        cur.execute("SELECT phone FROM users WHERE phone IS NOT NULL AND phone != ''")
        users = cur.fetchall()
        cur.close()
        conn.close()
        count = 0
        for u in users:
            phone = u[0]
            sent = send_sms_alert(phone, location, probability, risk_level)
            if sent:
                count += 1
            else:
                print(f"[SMS Simulated] Alert to {phone}: {location} - {risk_level} ({probability}%)")
                count += 1
        return count
    except Exception as e:
        print(f"[SMS] Notify error: {e}")
        return 0


SENSOR_LOCATIONS = [
    {"name": "Joshimath",   "base_rain": 185, "base_moist": 78, "slope": 42, "elevation": 1890, "temp": 19, "veg": 0.28},
    {"name": "Kedarnath",   "base_rain": 310, "base_moist": 92, "slope": 60, "elevation": 3580, "temp": 14, "veg": 0.18},
    {"name": "Chamoli",     "base_rain": 195, "base_moist": 74, "slope": 40, "elevation": 1450, "temp": 20, "veg": 0.35},
    {"name": "Rudraprayag", "base_rain": 175, "base_moist": 68, "slope": 36, "elevation": 895,  "temp": 22, "veg": 0.40},
    {"name": "Uttarkashi",  "base_rain": 200, "base_moist": 72, "slope": 38, "elevation": 1165, "temp": 18, "veg": 0.38},
]


live_sensor_data = []
warning_log      = []


def simulate_sensor_reading(location):
    """Add small random variation to simulate real-time sensor data."""
    import random
    rain  = max(10,  location['base_rain']  + random.uniform(-20, 30))
    moist = max(10,  location['base_moist'] + random.uniform(-5,  10))
    moist = min(99, moist)
    return round(rain, 1), round(moist, 1)


def early_warning_loop():
    """Background thread — polls sensor data and sends SMS alerts."""
    import random
    print("[EWS] Early Warning System started.")
    while True:
        try:
            # Skip if model not available
            if not predict:
                time.sleep(60)
                continue
                
            new_readings = []
            for loc in SENSOR_LOCATIONS:
                rain, moist = simulate_sensor_reading(loc)
                result = predict(rain, loc['temp'], moist, loc['slope'],
                                 loc['elevation'], loc['veg'])
                prob  = result['probability']
                risk  = result['risk_level']

                reading = {
                    'name':         loc['name'],
                    'rainfall':     rain,
                    'soil_moisture': moist,
                    'probability':  prob,
                    'risk_level':   risk,
                    'timestamp':    datetime.datetime.now().strftime('%H:%M:%S'),
                    'alert_sent':   False,
                }

                # Save to DB
                save_sensor_reading(loc['name'], rain, moist, prob, risk, 0)

                # Trigger SMS if HIGH risk
                if risk == 'HIGH' and prob > HIGH_RISK_THRESHOLD:
                    sent_count = notify_all_users(loc['name'], prob, risk)
                    reading['alert_sent'] = True
                    warning_log.insert(0, {
                        'location':    loc['name'],
                        'probability': prob,
                        'risk_level':  risk,
                        'sms_count':   sent_count,
                        'time':        datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
                    })
                    if len(warning_log) > 20:
                        warning_log.pop()

                new_readings.append(reading)

            live_sensor_data.clear()
            live_sensor_data.extend(new_readings)

        except Exception as e:
            print(f"[EWS] Error: {e}")

        time.sleep(WARNING_INTERVAL_SECONDS)


def save_sensor_reading(location, rainfall, soil_moisture, probability, risk_level, alert_sent):
    conn = get_db()
    if not conn:
        return
    try:
        cur = conn.cursor()
        cur.execute("INSERT INTO sensor_readings (location, rainfall, soil_moisture, probability, risk_level, alert_sent) VALUES (?,?,?,?,?,?)", (location, rainfall, soil_moisture, probability, risk_level, alert_sent))
        conn.commit()
        cur.close()
        conn.close()
    except Exception as e:
        print(f"[DB] Sensor save error: {e}")


print("[Startup] Loading ML model …")
if MODEL_OK and load_model:
    load_model()
else:
    print("[Startup] ML model not available - running in demo mode")
init_db()

ews_thread = threading.Thread(target=early_warning_loop, daemon=True)
ews_thread.start()
print("[Startup] Ready.")



def login_required(f):
    from functools import wraps
    @wraps(f)
    def decorated(*args, **kwargs):
        if 'user_id' not in session:
            return redirect(url_for('login_page'))
        return f(*args, **kwargs)
    return decorated



@app.route('/')
def index():
    if 'user_id' not in session:
        return redirect(url_for('login_page'))
    return render_template('index.html',
                           username=session.get('username', ''))


@app.route('/login', methods=['GET'])
def login_page():
    if 'user_id' in session:
        return redirect(url_for('index'))
    return render_template('login.html')


@app.route('/predict')
@login_required
def predict_page():
    return render_template('predict.html', username=session.get('username', ''))


@app.route('/map')
@login_required
def map_page():
    return render_template('map.html', username=session.get('username', ''))


@app.route('/analytics')
@login_required
def analytics_page():
    return render_template('analytics.html', username=session.get('username', ''))


@app.route('/warning')
@login_required
def warning_page():
    return render_template('warning.html', username=session.get('username', ''))


@app.route('/profile')
@login_required
def profile_page():
    user = get_user_by_id(session['user_id'])
    return render_template('profile.html',
                           user=user,
                           username=session.get('username', ''),
                           email=user.get('email', '') if user else '',
                           phone=user.get('phone', '') if user else '',
                           created_at=user.get('created_at', '') if user else '')




@app.route('/api/auth/register', methods=['POST'])
def api_register():
    d = request.get_json()
    username = d.get('username', '').strip()
    email    = d.get('email', '').strip()
    password = d.get('password', '')
    phone    = d.get('phone', '').strip()

    if not username or not email or not password:
        return jsonify({'ok': False, 'error': 'All fields are required'}), 400
    if len(password) < 6:
        return jsonify({'ok': False, 'error': 'Password must be at least 6 characters'}), 400

    ok, msg = register_user(username, email, password, phone)
    if ok:
        return jsonify({'ok': True, 'message': msg})
    else:
        return jsonify({'ok': False, 'error': msg})


@app.route('/api/auth/login', methods=['POST'])
def api_login():
    d = request.get_json()
    username = d.get('username', '').strip()
    password = d.get('password', '')

    user = login_user(username, password)
    if user:
        session['user_id']  = user['id']
        session['username'] = user['username']
        session['email']    = user['email']
        return jsonify({'ok': True, 'username': user['username']})
    return jsonify({'ok': False, 'error': 'Invalid username or password'}), 401


@app.route('/api/auth/logout', methods=['POST'])
def api_logout():
    session.clear()
    return jsonify({'ok': True})


@app.route('/api/auth/update-phone', methods=['POST'])
@login_required
def api_update_phone():
    d = request.get_json()
    phone = d.get('phone', '').strip()
    conn = get_auth_db()
    if not conn:
        return jsonify({'ok': False, 'error': 'DB not available'})
    try:
        cur = conn.cursor()
        cur.execute("UPDATE users SET phone=? WHERE id=?",
                    (phone, session['user_id']))
        conn.commit()
        cur.close(); conn.close()
        return jsonify({'ok': True})
    except Exception as e:
        return jsonify({'ok': False, 'error': str(e)})


@app.route('/api/auth/update-email', methods=['POST'])
@login_required
def api_update_email():
    d = request.get_json()
    email = d.get('email', '').strip()
    conn = get_auth_db()
    if not conn:
        return jsonify({'ok': False, 'error': 'DB not available'})
    try:
        cur = conn.cursor()
        cur.execute("UPDATE users SET email=? WHERE id=?",
                    (email, session['user_id']))
        conn.commit()
        cur.close(); conn.close()
        return jsonify({'ok': True})
    except Exception as e:
        return jsonify({'ok': False, 'error': str(e)})



@app.route('/api/predict', methods=['POST'])
@login_required
def api_predict():
    try:
        d             = request.get_json()
        rainfall      = float(d['rainfall'])
        temperature   = float(d['temperature'])
        soil_moisture = float(d['soil_moisture'])
        slope         = float(d['slope'])
        elevation     = float(d['elevation'])
        vegetation    = float(d['vegetation'])

        result = predict(rainfall, temperature, soil_moisture,
                         slope, elevation, vegetation)

        sms_sent = 0
        # Auto-send SMS if HIGH risk
        if result['risk_level'] == 'HIGH':
            user = get_user_by_id(session['user_id'])
            if user and user.get('phone'):
                sent = send_sms_alert(
                    user['phone'],
                    d.get('location', 'Custom Location'),
                    result['probability'],
                    result['risk_level']
                )
                sms_sent = 1 if sent else 0

        save_prediction(d, result, user_id=session['user_id'], sms_sent=sms_sent)
        result['sms_sent'] = bool(sms_sent)
        return jsonify({'ok': True, 'result': result})
    except Exception as e:
        return jsonify({'ok': False, 'error': str(e)}), 400


@app.route('/api/history')
@login_required
def api_history():
    records = get_history(user_id=session['user_id'])
    return jsonify({'ok': True, 'records': records})




@app.route('/api/sensor-data')
@login_required
def api_sensor_data():
    return jsonify({'ok': True, 'sensors': live_sensor_data})


@app.route('/api/warning-log')
@login_required
def api_warning_log():
    return jsonify({'ok': True, 'warnings': warning_log})


@app.route('/api/send-test-sms', methods=['POST'])
@login_required
def api_test_sms():
    user = get_user_by_id(session['user_id'])
    if not user or not user.get('phone'):
        return jsonify({'ok': False, 'error': 'No phone number registered. Add your phone in Profile first.'})
    sent = send_sms_alert(user['phone'], 'Test Location', 85.0, 'HIGH')
    if sent:
        return jsonify({'ok': True, 'message': f'Test SMS sent to {user["phone"]}'})
    else:
        return jsonify({'ok': True, 'message': 'SMS simulated (Twilio not configured). Check console.'})




@app.route('/api/charts/dendrogram')
@login_required
def api_dendrogram():
    return jsonify({'ok': True, 'image': chart_dendrogram()})

@app.route('/api/charts/scatter')
@login_required
def api_scatter():
    return jsonify({'ok': True, 'image': chart_scatter()})

@app.route('/api/charts/importance')
@login_required
def api_importance():
    return jsonify({'ok': True, 'image': chart_feature_importance()})

@app.route('/api/clusters')
@login_required
def api_clusters():
    return jsonify({'ok': True, 'clusters': cluster_info()})


MAP_LOCATIONS = [
    {"name":"Joshimath",   "lat":30.558,"lng":79.564,"rainfall":185,"temperature":19,"soil_moisture":78,"slope":42,"elevation":1890,"vegetation":0.28},
    {"name":"Kedarnath",   "lat":30.735,"lng":79.067,"rainfall":310,"temperature":14,"soil_moisture":92,"slope":60,"elevation":3580,"vegetation":0.18},
    {"name":"Badrinath",   "lat":30.743,"lng":79.494,"rainfall":260,"temperature":16,"soil_moisture":85,"slope":50,"elevation":3100,"vegetation":0.22},
    {"name":"Chamoli",     "lat":30.402,"lng":79.325,"rainfall":195,"temperature":20,"soil_moisture":74,"slope":40,"elevation":1450,"vegetation":0.35},
    {"name":"Rudraprayag", "lat":30.285,"lng":78.981,"rainfall":175,"temperature":22,"soil_moisture":68,"slope":36,"elevation":895, "vegetation":0.40},
    {"name":"Uttarkashi",  "lat":30.727,"lng":78.435,"rainfall":200,"temperature":18,"soil_moisture":72,"slope":38,"elevation":1165,"vegetation":0.38},
    {"name":"Tehri",       "lat":30.378,"lng":78.480,"rainfall":155,"temperature":23,"soil_moisture":62,"slope":32,"elevation":770, "vegetation":0.48},
    {"name":"Pauri",       "lat":29.897,"lng":78.777,"rainfall":130,"temperature":24,"soil_moisture":55,"slope":25,"elevation":1814,"vegetation":0.55},
    {"name":"Nainital",    "lat":29.392,"lng":79.454,"rainfall":120,"temperature":25,"soil_moisture":50,"slope":22,"elevation":2084,"vegetation":0.60},
    {"name":"Almora",      "lat":29.597,"lng":79.659,"rainfall":110,"temperature":26,"soil_moisture":45,"slope":20,"elevation":1604,"vegetation":0.63},
    {"name":"Pithoragarh", "lat":29.583,"lng":80.218,"rainfall":210,"temperature":18,"soil_moisture":76,"slope":46,"elevation":1814,"vegetation":0.32},
    {"name":"Bageshwar",   "lat":29.837,"lng":79.773,"rainfall":145,"temperature":23,"soil_moisture":60,"slope":28,"elevation":954, "vegetation":0.50},
    {"name":"Champawat",   "lat":29.335,"lng":80.091,"rainfall":100,"temperature":27,"soil_moisture":42,"slope":18,"elevation":1615,"vegetation":0.65},
    {"name":"Haridwar",    "lat":29.946,"lng":78.164,"rainfall":80, "temperature":32,"soil_moisture":28,"slope":5, "elevation":314, "vegetation":0.75},
    {"name":"Dehradun",    "lat":30.317,"lng":78.032,"rainfall":92, "temperature":30,"soil_moisture":33,"slope":10,"elevation":435, "vegetation":0.70},
    {"name":"Mussoorie",   "lat":30.460,"lng":78.066,"rainfall":135,"temperature":24,"soil_moisture":57,"slope":28,"elevation":2005,"vegetation":0.55},
    {"name":"Rishikesh",   "lat":30.087,"lng":78.268,"rainfall":88, "temperature":31,"soil_moisture":34,"slope":8, "elevation":356, "vegetation":0.72},
    {"name":"Gauchar",     "lat":30.283,"lng":79.127,"rainfall":170,"temperature":21,"soil_moisture":70,"slope":37,"elevation":762, "vegetation":0.40},
    {"name":"Karnaprayag", "lat":30.267,"lng":79.246,"rainfall":180,"temperature":21,"soil_moisture":71,"slope":39,"elevation":855, "vegetation":0.38},
    {"name":"Devprayag",   "lat":30.146,"lng":78.599,"rainfall":155,"temperature":22,"soil_moisture":63,"slope":33,"elevation":830, "vegetation":0.45},
]

@app.route('/api/map-data')
@login_required
def api_map_data():
    results = []
    for loc in MAP_LOCATIONS:
        r = predict(loc['rainfall'], loc['temperature'], loc['soil_moisture'],
                    loc['slope'],    loc['elevation'],   loc['vegetation'])
        results.append({
            'name':        loc['name'],
            'lat':         loc['lat'],
            'lng':         loc['lng'],
            'risk_level':  r['risk_level'],
            'probability': r['probability'],
            'rainfall':    loc['rainfall'],
            'slope':       loc['slope'],
        })
    return jsonify({'ok': True, 'locations': results})


@app.route('/api/location-data/<location_name>')
@login_required
def api_location_data(location_name):
    """Get detailed data for a specific location"""
    try:
        # Find location in MAP_LOCATIONS
        for loc in MAP_LOCATIONS:
            if loc['name'].lower() == location_name.lower():
                # Get prediction for this location
                if predict:
                    r = predict(loc['rainfall'], loc['temperature'], loc['soil_moisture'],
                                loc['slope'], loc['elevation'], loc['vegetation'])
                else:
                    r = {'probability': 0, 'risk_level': 'Unknown'}
                
                return jsonify({
                    'ok': True,
                    'location': {
                        'name': loc['name'],
                        'lat': loc['lat'],
                        'lng': loc['lng'],
                        'rainfall': loc['rainfall'],
                        'temperature': loc['temperature'],
                        'soil_moisture': loc['soil_moisture'],
                        'slope': loc['slope'],
                        'elevation': loc['elevation'],
                        'vegetation': loc['vegetation'],
                        'probability': r.get('probability', 0),
                        'risk_level': r.get('risk_level', 'Unknown')
                    }
                })
        
        return jsonify({'ok': False, 'error': 'Location not found'}), 404
    except Exception as e:
        return jsonify({'ok': False, 'error': str(e)}), 400


user_location = {'lat': None, 'lng': None, 'timestamp': None, 'accuracy': None}

@app.route('/api/user-location', methods=['POST'])
@login_required
def api_user_location():
    """Update user's current location for real-time GIS monitoring"""
    try:
        d = request.get_json()
        lat = d.get('lat')
        lng = d.get('lng')
        accuracy = d.get('accuracy', 0)
        
        if lat is None or lng is None:
            return jsonify({'ok': False, 'error': 'Latitude and longitude required'}), 400
        
        # Validate coordinates
        if not (-90 <= lat <= 90) or not (-180 <= lng <= 180):
            return jsonify({'ok': False, 'error': 'Invalid coordinates'}), 400
        
        user_location['lat'] = lat
        user_location['lng'] = lng
        user_location['accuracy'] = accuracy
        user_location['timestamp'] = datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S')
        
        print(f"[GIS] User location updated: {lat}, {lng} (accuracy: {accuracy}m)")
        
        return jsonify({'ok': True, 'message': 'Location updated'})
    except Exception as e:
        return jsonify({'ok': False, 'error': str(e)}), 400


@app.route('/api/user-location')
@login_required
def api_get_user_location():
    """Get user's current location for GIS monitoring"""
    return jsonify({'ok': True, 'location': user_location})


@app.route('/api/nearby-risk', methods=['GET'])
@login_required
def api_nearby_risk():
    """Get risk assessment for user's current location"""
    if not user_location['lat'] or not user_location['lng']:
        return jsonify({'ok': False, 'error': 'User location not available. Enable location services.'}), 400
    
    try:
        lat = user_location['lat']
        lng = user_location['lng']
        
        # Find nearest monitoring location
        min_distance = float('inf')
        nearest_location = None
        
        for loc in MAP_LOCATIONS:
            import math
            dlat = lat - loc['lat']
            dlng = lng - loc['lng']
            distance = math.sqrt(dlat**2 + dlng**2) * 111  # Approximate km
            
            if distance < min_distance:
                min_distance = distance
                nearest_location = loc
        
        if nearest_location:
            r = predict(nearest_location['rainfall'], nearest_location['temperature'], 
                       nearest_location['soil_moisture'], nearest_location['slope'],
                       nearest_location['elevation'], nearest_location['vegetation'])
            
            return jsonify({
                'ok': True,
                'user_location': {'lat': lat, 'lng': lng},
                'nearest_location': {
                    'name': nearest_location['name'],
                    'lat': nearest_location['lat'],
                    'lng': nearest_location['lng'],
                    'distance_km': round(min_distance, 2)
                },
                'risk_level': r['risk_level'],
                'probability': r['probability']
            })
        
        return jsonify({'ok': False, 'error': 'Could not determine nearby risk'})
    except Exception as e:
        return jsonify({'ok': False, 'error': str(e)}), 400


OPENWEATHER_API_KEY = '369ce692bfe2487db02607cabae00032'  # OpenWeatherMap API key

def _fetch_json(url, timeout=8):
    """Helper to fetch JSON from a URL"""
    import urllib.request, json as _json
    req = urllib.request.Request(url, headers={'User-Agent': 'LandslidePrediction/1.0'})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return _json.loads(resp.read().decode())


@app.route('/api/gis/reverse-geocode')
@login_required
def api_reverse_geocode():
    """Reverse geocode lat/lng to location name using Nominatim"""
    lat = request.args.get('lat')
    lng = request.args.get('lng')
    if not lat or not lng:
        return jsonify({'ok': False, 'error': 'lat and lng required'}), 400
    try:
        data = _fetch_json(
            f'https://nominatim.openstreetmap.org/reverse?format=json&lat={lat}&lon={lng}'
        )
        name = data.get('display_name', '').split(',')[:3]
        return jsonify({'ok': True, 'name': ', '.join(name), 'full': data.get('display_name', '')})
    except Exception as e:
        return jsonify({'ok': False, 'error': str(e)})


@app.route('/api/gis/elevation')
@login_required
def api_elevation():
    """Get real elevation from Open Elevation API"""
    lat = request.args.get('lat')
    lng = request.args.get('lng')
    if not lat or not lng:
        return jsonify({'ok': False, 'error': 'lat and lng required'}), 400
    try:
        data = _fetch_json(
            f'https://api.open-elevation.com/v1/lookup?locations={lat},{lng}'
        )
        elev = data['results'][0]['elevation']
        return jsonify({'ok': True, 'elevation': elev})
    except Exception as e:
        return jsonify({'ok': False, 'error': str(e), 'elevation': None})


@app.route('/api/gis/weather')
@login_required
def api_weather():
    """Get real weather data from OpenWeatherMap (or simulated if no API key)"""
    lat = request.args.get('lat')
    lng = request.args.get('lng')
    if not lat or not lng:
        return jsonify({'ok': False, 'error': 'lat and lng required'}), 400

    if OPENWEATHER_API_KEY:
        try:
            data = _fetch_json(
                f'https://api.openweathermap.org/data/2.5/weather?lat={lat}&lon={lng}&appid={OPENWEATHER_API_KEY}&units=metric'
            )
            temp = data['main']['temp']
            humidity = data['main']['humidity']
            # Rainfall in last 1h (mm) if available
            rain_1h = 0
            if 'rain' in data and '1h' in data['rain']:
                rain_1h = data['rain']['1h']
            elif 'rain' in data and '3h' in data['rain']:
                rain_1h = round(data['rain']['3h'] / 3, 1)
            # Cloud cover as proxy
            clouds = data.get('clouds', {}).get('all', 0)
            weather_desc = data['weather'][0]['description']
            location_name = data.get('name', '')

            return jsonify({
                'ok': True,
                'source': 'openweathermap',
                'temperature': round(temp, 1),
                'humidity': humidity,
                'rainfall_1h': rain_1h,
                'clouds': clouds,
                'description': weather_desc,
                'location_name': location_name,
                'soil_moisture_est': min(100, max(0, round(humidity * 0.7 + rain_1h * 0.5, 1)))
            })
        except Exception as e:
            print(f"[GIS] Weather API error: {e}")

    # Fallback: simulated weather based on coordinates
    import random
    base_temp = 30 - abs(float(lat) - 30) * 1.5
    base_rain = max(0, 150 - abs(float(lat) - 30) * 8 + random.uniform(-20, 20))
    humidity = min(100, max(20, round(60 + (float(lat) - 30) * -2 + random.uniform(-10, 10))))

    return jsonify({
        'ok': True,
        'source': 'simulated',
        'temperature': round(base_temp, 1),
        'humidity': humidity,
        'rainfall_1h': round(base_rain / 24, 1),
        'clouds': round(min(100, base_rain / 3), 0),
        'description': 'Simulated data (set OPENWEATHER_API_KEY for real data)',
        'location_name': '',
        'soil_moisture_est': min(100, max(0, round(humidity * 0.7 + base_rain / 24 * 0.5, 1)))
    })


@app.route('/api/gis/predict', methods=['POST'])
@login_required
def api_gis_predict():
    """Fetch real environmental data by coordinates and predict landslide risk"""
    try:
        d = request.get_json()
        lat = float(d.get('lat', 0))
        lng = float(d.get('lng', 0))

        if not (-90 <= lat <= 90 and -180 <= lng <= 180):
            return jsonify({'ok': False, 'error': 'Invalid coordinates'}), 400

        # 1. Get real elevation
        elevation = 500
        try:
            elev_data = _fetch_json(
                f'https://api.open-elevation.com/v1/lookup?locations={lat},{lng}'
            )
            elevation = elev_data['results'][0]['elevation']
        except Exception as e:
            print(f"[GIS] Elevation API error: {e}")

        # 2. Get weather data
        temperature = 25
        rainfall = 100
        soil_moisture = 50
        weather_source = 'simulated'

        if OPENWEATHER_API_KEY:
            try:
                w_data = _fetch_json(
                    f'https://api.openweathermap.org/data/2.5/weather?lat={lat}&lon={lng}&appid={OPENWEATHER_API_KEY}&units=metric'
                )
                temperature = round(w_data['main']['temp'], 1)
                humidity = w_data['main']['humidity']
                rain_1h = 0
                if 'rain' in w_data:
                    rain_1h = w_data['rain'].get('1h', w_data['rain'].get('3h', 0) / 3)
                rainfall = round(rain_1h * 24, 1)  # extrapolate to daily
                soil_moisture = min(100, max(0, round(humidity * 0.7 + rain_1h * 0.5, 1)))
                weather_source = 'openweathermap'
            except Exception as e:
                print(f"[GIS] Weather API error: {e}")

        # 3. Estimate slope from terrain (rough approximation from elevation)
        slope = min(60, max(5, round(elevation / 100 + abs(lat - 30) * 2, 1)))

        # 4. Estimate vegetation (NDVI proxy - higher at lower elevations in tropics)
        vegetation = min(1.0, max(0.1, round(1.0 - elevation / 5000, 2)))

        # 5. Get location name
        location_name = f'Lat {lat:.4f}, Lng {lng:.4f}'
        try:
            geo_data = _fetch_json(
                f'https://nominatim.openstreetmap.org/reverse?format=json&lat={lat}&lon={lng}'
            )
            if geo_data.get('display_name'):
                parts = geo_data['display_name'].split(',')
                location_name = ', '.join(parts[:3]).strip()
        except Exception:
            pass

        # 6. Run prediction
        if not predict:
            return jsonify({'ok': False, 'error': 'ML model not available'}), 500

        result = predict(rainfall, temperature, soil_moisture, slope, elevation, vegetation)

        # 7. Save prediction
        sms_sent = 0
        if result['risk_level'] == 'HIGH':
            user = get_user_by_id(session['user_id'])
            if user and user.get('phone'):
                sent = send_sms_alert(user['phone'], location_name, result['probability'], result['risk_level'])
                sms_sent = 1 if sent else 0

        save_prediction({
            'rainfall': rainfall, 'temperature': temperature,
            'soil_moisture': soil_moisture, 'slope': slope,
            'elevation': elevation, 'vegetation': vegetation
        }, result, user_id=session['user_id'], sms_sent=sms_sent)
        result['sms_sent'] = bool(sms_sent)

        return jsonify({
            'ok': True,
            'source': weather_source,
            'location_name': location_name,
            'coordinates': {'lat': lat, 'lng': lng},
            'environmental_data': {
                'rainfall': rainfall,
                'temperature': temperature,
                'soil_moisture': soil_moisture,
                'slope': slope,
                'elevation': elevation,
                'vegetation': vegetation
            },
            'result': result
        })

    except Exception as e:
        return jsonify({'ok': False, 'error': str(e)}), 400


if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)