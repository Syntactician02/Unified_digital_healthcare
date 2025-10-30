"""
HealthBridge - Unified Healthcare Access Platform
Python Flask Backend with SQLite Database
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy
from datetime import datetime, timedelta
import jwt
from functools import wraps
import os

app = Flask(__name__)
CORS(app)

# Configuration
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///healthbridge.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['SECRET_KEY'] = 'your-secret-key-here'

db = SQLAlchemy(app)

# Database Models
class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    phone = db.Column(db.String(15), nullable=False)
    abha_id = db.Column(db.String(20), unique=True, nullable=True)
    password_hash = db.Column(db.String(200), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    appointments = db.relationship('Appointment', backref='user', lazy=True)
    health_records = db.relationship('HealthRecord', backref='user', lazy=True)

class Hospital(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(200), nullable=False)
    type = db.Column(db.String(20), nullable=False)  # 'government' or 'private'
    location = db.Column(db.String(200), nullable=False)
    city = db.Column(db.String(100), nullable=False)
    state = db.Column(db.String(100), nullable=False)
    rating = db.Column(db.Float, default=0.0)
    departments = db.Column(db.Text, nullable=True)  # JSON string
    facilities = db.Column(db.Text, nullable=True)  # JSON string
    contact = db.Column(db.String(15), nullable=True)
    doctors = db.relationship('Doctor', backref='hospital', lazy=True)

class Doctor(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    hospital_id = db.Column(db.Integer, db.ForeignKey('hospital.id'), nullable=False)
    department = db.Column(db.String(100), nullable=False)
    specialization = db.Column(db.String(200), nullable=True)
    qualification = db.Column(db.String(200), nullable=True)
    experience = db.Column(db.Integer, nullable=True)  # years
    rating = db.Column(db.Float, default=0.0)
    consultation_fee = db.Column(db.Float, default=0.0)
    is_available = db.Column(db.Boolean, default=True)
    appointments = db.relationship('Appointment', backref='doctor', lazy=True)

class Appointment(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    doctor_id = db.Column(db.Integer, db.ForeignKey('doctor.id'), nullable=False)
    appointment_date = db.Column(db.Date, nullable=False)
    appointment_time = db.Column(db.String(10), nullable=False)
    status = db.Column(db.String(20), default='scheduled')  # scheduled, completed, cancelled
    reason = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class HealthRecord(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    record_type = db.Column(db.String(50), nullable=False)  # consultation, lab_test, prescription
    date = db.Column(db.Date, nullable=False)
    doctor_name = db.Column(db.String(100), nullable=True)
    diagnosis = db.Column(db.Text, nullable=True)
    prescription = db.Column(db.Text, nullable=True)
    lab_test_name = db.Column(db.String(200), nullable=True)
    lab_result = db.Column(db.Text, nullable=True)
    document_url = db.Column(db.String(500), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class DiagnosticCenter(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(200), nullable=False)
    type = db.Column(db.String(20), nullable=False)  # 'government' or 'private'
    location = db.Column(db.String(200), nullable=False)
    city = db.Column(db.String(100), nullable=False)
    tests_available = db.Column(db.Text, nullable=True)  # JSON string
    price_range = db.Column(db.String(50), nullable=True)
    rating = db.Column(db.Float, default=0.0)
    home_collection = db.Column(db.Boolean, default=False)
    contact = db.Column(db.String(15), nullable=True)

class Pharmacy(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    medicine_name = db.Column(db.String(200), nullable=False)
    category = db.Column(db.String(100), nullable=False)
    price = db.Column(db.Float, nullable=False)
    discount = db.Column(db.Integer, default=0)
    manufacturer = db.Column(db.String(200), nullable=True)
    description = db.Column(db.Text, nullable=True)
    stock = db.Column(db.Integer, default=0)

# Authentication decorator
def token_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        token = request.headers.get('Authorization')
        if not token:
            return jsonify({'message': 'Token is missing'}), 401
        try:
            data = jwt.decode(token.split()[1], app.config['SECRET_KEY'], algorithms=["HS256"])
            current_user = User.query.get(data['user_id'])
        except:
            return jsonify({'message': 'Token is invalid'}), 401
        return f(current_user, *args, **kwargs)
    return decorated

# API Routes

@app.route('/api/register', methods=['POST'])
def register():
    data = request.json
    
    if User.query.filter_by(email=data['email']).first():
        return jsonify({'message': 'Email already exists'}), 400
    
    new_user = User(
        name=data['name'],
        email=data['email'],
        phone=data['phone'],
        password_hash=data['password']  # In production, hash this!
    )
    
    db.session.add(new_user)
    db.session.commit()
    
    return jsonify({'message': 'User registered successfully', 'user_id': new_user.id}), 201

@app.route('/api/login', methods=['POST'])
def login():
    data = request.json
    user = User.query.filter_by(email=data['email']).first()
    
    if user and user.password_hash == data['password']:  # In production, verify hash!
        token = jwt.encode({
            'user_id': user.id,
            'exp': datetime.utcnow() + timedelta(days=7)
        }, app.config['SECRET_KEY'], algorithm="HS256")
        
        return jsonify({
            'token': token,
            'user': {
                'id': user.id,
                'name': user.name,
                'email': user.email,
                'abha_id': user.abha_id
            }
        }), 200
    
    return jsonify({'message': 'Invalid credentials'}), 401

@app.route('/api/hospitals', methods=['GET'])
def get_hospitals():
    hospital_type = request.args.get('type', 'all')
    city = request.args.get('city', '')
    
    query = Hospital.query
    
    if hospital_type != 'all':
        query = query.filter_by(type=hospital_type)
    
    if city:
        query = query.filter_by(city=city)
    
    hospitals = query.all()
    
    result = []
    for hospital in hospitals:
        doctors = Doctor.query.filter_by(hospital_id=hospital.id).all()
        result.append({
            'id': hospital.id,
            'name': hospital.name,
            'type': hospital.type,
            'location': hospital.location,
            'city': hospital.city,
            'rating': hospital.rating,
            'contact': hospital.contact,
            'doctors': [{
                'id': doc.id,
                'name': doc.name,
                'department': doc.department,
                'specialization': doc.specialization,
                'rating': doc.rating,
                'consultation_fee': doc.consultation_fee,
                'is_available': doc.is_available
            } for doc in doctors]
        })
    
    return jsonify(result), 200

@app.route('/api/doctors/<int:doctor_id>/availability', methods=['GET'])
def get_doctor_availability(doctor_id):
    date = request.args.get('date', datetime.now().date().isoformat())
    
    # Get existing appointments for the doctor on that date
    appointments = Appointment.query.filter_by(
        doctor_id=doctor_id,
        appointment_date=date,
        status='scheduled'
    ).all()
    
    booked_slots = [apt.appointment_time for apt in appointments]
    
    # Generate available time slots
    all_slots = [
        "09:00 AM", "09:30 AM", "10:00 AM", "10:30 AM",
        "11:00 AM", "11:30 AM", "02:00 PM", "02:30 PM",
        "03:00 PM", "03:30 PM", "04:00 PM", "04:30 PM"
    ]
    
    available_slots = [slot for slot in all_slots if slot not in booked_slots]
    
    return jsonify({
        'date': date,
        'available_slots': available_slots,
        'booked_slots': booked_slots
    }), 200

@app.route('/api/appointments', methods=['POST'])
@token_required
def book_appointment(current_user):
    data = request.json
    
    new_appointment = Appointment(
        user_id=current_user.id,
        doctor_id=data['doctor_id'],
        appointment_date=datetime.strptime(data['date'], '%Y-%m-%d').date(),
        appointment_time=data['time'],
        reason=data.get('reason', '')
    )
    
    db.session.add(new_appointment)
    db.session.commit()
    
    return jsonify({
        'message': 'Appointment booked successfully',
        'appointment_id': new_appointment.id
    }), 201

@app.route('/api/appointments', methods=['GET'])
@token_required
def get_appointments(current_user):
    appointments = Appointment.query.filter_by(user_id=current_user.id).all()
    
    result = []
    for apt in appointments:
        doctor = Doctor.query.get(apt.doctor_id)
        hospital = Hospital.query.get(doctor.hospital_id)
        result.append({
            'id': apt.id,
            'date': apt.appointment_date.isoformat(),
            'time': apt.appointment_time,
            'status': apt.status,
            'doctor': {
                'name': doctor.name,
                'department': doctor.department
            },
            'hospital': {
                'name': hospital.name,
                'location': hospital.location
            }
        })
    
    return jsonify(result), 200

@app.route('/api/health-records', methods=['GET'])
@token_required
def get_health_records(current_user):
    records = HealthRecord.query.filter_by(user_id=current_user.id).order_by(HealthRecord.date.desc()).all()
    
    result = [{
        'id': rec.id,
        'type': rec.record_type,
        'date': rec.date.isoformat(),
        'doctor_name': rec.doctor_name,
        'diagnosis': rec.diagnosis,
        'prescription': rec.prescription,
        'lab_test_name': rec.lab_test_name,
        'lab_result': rec.lab_result
    } for rec in records]
    
    return jsonify(result), 200

@app.route('/api/health-records', methods=['POST'])
@token_required
def add_health_record(current_user):
    data = request.json
    
    new_record = HealthRecord(
        user_id=current_user.id,
        record_type=data['type'],
        date=datetime.strptime(data['date'], '%Y-%m-%d').date(),
        doctor_name=data.get('doctor_name'),
        diagnosis=data.get('diagnosis'),
        prescription=data.get('prescription'),
        lab_test_name=data.get('lab_test_name'),
        lab_result=data.get('lab_result')
    )
    
    db.session.add(new_record)
    db.session.commit()
    
    return jsonify({'message': 'Health record added successfully'}), 201

@app.route('/api/diagnostics', methods=['GET'])
def get_diagnostic_centers():
    center_type = request.args.get('type', 'all')
    city = request.args.get('city', '')
    
    query = DiagnosticCenter.query
    
    if center_type != 'all':
        query = query.filter_by(type=center_type)
    
    if city:
        query = query.filter_by(city=city)
    
    centers = query.all()
    
    result = [{
        'id': center.id,
        'name': center.name,
        'type': center.type,
        'location': center.location,
        'city': center.city,
        'price_range': center.price_range,
        'rating': center.rating,
        'home_collection': center.home_collection,
        'contact': center.contact
    } for center in centers]
    
    return jsonify(result), 200

@app.route('/api/pharmacy', methods=['GET'])
def get_medicines():
    category = request.args.get('category', '')
    search = request.args.get('search', '')
    
    query = Pharmacy.query
    
    if category:
        query = query.filter_by(category=category)
    
    if search:
        query = query.filter(Pharmacy.medicine_name.ilike(f'%{search}%'))
    
    medicines = query.all()
    
    result = [{
        'id': med.id,
        'name': med.medicine_name,
        'category': med.category,
        'price': med.price,
        'discount': med.discount,
        'final_price': med.price * (1 - med.discount / 100),
        'manufacturer': med.manufacturer,
        'stock': med.stock
    } for med in medicines]
    
    return jsonify(result), 200

@app.route('/api/dashboard-stats', methods=['GET'])
@token_required
def get_dashboard_stats(current_user):
    appointments_count = Appointment.query.filter_by(
        user_id=current_user.id,
        status='scheduled'
    ).count()
    
    records_count = HealthRecord.query.filter_by(user_id=current_user.id).count()
    
    prescriptions_count = HealthRecord.query.filter_by(
        user_id=current_user.id,
        record_type='prescription'
    ).count()
    
    return jsonify({
        'upcoming_appointments': appointments_count,
        'health_records': records_count,
        'active_prescriptions': prescriptions_count
    }), 200

# Initialize database with sample data
@app.route('/api/init-db', methods=['GET'])
def init_database():
    db.create_all()
    
    # Add sample hospitals
    if Hospital.query.count() == 0:
        hospitals = [
            Hospital(name="AIIMS Delhi", type="government", location="Ansari Nagar", city="New Delhi", state="Delhi", rating=4.6),
            Hospital(name="Safdarjung Hospital", type="government", location="Ring Road", city="New Delhi", state="Delhi", rating=4.4),
            Hospital(name="Max Super Speciality", type="private", location="Saket", city="New Delhi", state="Delhi", rating=4.8),
            Hospital(name="Fortis Hospital", type="private", location="Vasant Kunj", city="New Delhi", state="Delhi", rating=4.7)
        ]
        db.session.add_all(hospitals)
        db.session.commit()
        
        # Add sample doctors
        doctors = [
            Doctor(name="Dr. Rajesh Kumar", hospital_id=1, department="Cardiology", rating=4.8, consultation_fee=0),
            Doctor(name="Dr. Priya Singh", hospital_id=1, department="Pediatrics", rating=4.9, consultation_fee=0),
            Doctor(name="Dr. Amit Sharma", hospital_id=2, department="Orthopedics", rating=4.7, consultation_fee=0),
            Doctor(name="Dr. Anil Verma", hospital_id=3, department="Cardiology", rating=4.9, consultation_fee=1500),
            Doctor(name="Dr. Kavita Nair", hospital_id=4, department="Oncology", rating=4.8, consultation_fee=2000)
        ]
        db.session.add_all(doctors)
        db.session.commit()
    
    return jsonify({'message': 'Database initialized successfully'}), 200

if __name__ == '__main__':
    app.run(debug=True, port=5000)
