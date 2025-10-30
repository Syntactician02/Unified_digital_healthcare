// HealthBridge React Frontend - Connected to Python Flask Backend
// This connects to the Flask API running on http://localhost:5000

import React, { useState, useEffect } from 'react';
import axios from 'axios';

const API_BASE_URL = 'http://localhost:5000/api';

// Configure axios defaults
axios.defaults.baseURL = API_BASE_URL;

// Add auth token to requests
const setAuthToken = (token) => {
  if (token) {
    axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    localStorage.setItem('token', token);
  } else {
    delete axios.defaults.headers.common['Authorization'];
    localStorage.removeItem('token');
  }
};

const App = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [hospitals, setHospitals] = useState([]);
  const [diagnosticCenters, setDiagnosticCenters] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [healthRecords, setHealthRecords] = useState([]);
  const [dashboardStats, setDashboardStats] = useState({});
  const [loading, setLoading] = useState(false);

  // Check for existing token on mount
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      setAuthToken(token);
      setIsAuthenticated(true);
      fetchUserData();
    }
  }, []);

  // API Functions
  const fetchUserData = async () => {
    try {
      const statsRes = await axios.get('/dashboard-stats');
      setDashboardStats(statsRes.data);
      
      const appointmentsRes = await axios.get('/appointments');
      setAppointments(appointmentsRes.data);
      
      const recordsRes = await axios.get('/health-records');
      setHealthRecords(recordsRes.data);
    } catch (error) {
      console.error('Error fetching user data:', error);
    }
  };

  const login = async (email, password) => {
    try {
      setLoading(true);
      const response = await axios.post('/login', { email, password });
      setAuthToken(response.data.token);
      setUser(response.data.user);
      setIsAuthenticated(true);
      await fetchUserData();
      return { success: true };
    } catch (error) {
      return { success: false, message: error.response?.data?.message || 'Login failed' };
    } finally {
      setLoading(false);
    }
  };

  const register = async (userData) => {
    try {
      setLoading(true);
      await axios.post('/register', userData);
      return { success: true, message: 'Registration successful! Please login.' };
    } catch (error) {
      return { success: false, message: error.response?.data?.message || 'Registration failed' };
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    setAuthToken(null);
    setIsAuthenticated(false);
    setUser(null);
    setActiveTab('dashboard');
  };

  const fetchHospitals = async (type = 'all') => {
    try {
      setLoading(true);
      const response = await axios.get('/hospitals', { params: { type } });
      setHospitals(response.data);
    } catch (error) {
      console.error('Error fetching hospitals:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchDiagnostics = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/diagnostics');
      setDiagnosticCenters(response.data);
    } catch (error) {
      console.error('Error fetching diagnostics:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchMedicines = async (search = '') => {
    try {
      setLoading(true);
      const response = await axios.get('/pharmacy', { params: { search } });
      setMedicines(response.data);
    } catch (error) {
      console.error('Error fetching medicines:', error);
    } finally {
      setLoading(false);
    }
  };

  const bookAppointment = async (appointmentData) => {
    try {
      setLoading(true);
      const response = await axios.post('/appointments', appointmentData);
      await fetchUserData(); // Refresh data
      return { success: true, message: 'Appointment booked successfully!' };
    } catch (error) {
      return { success: false, message: error.response?.data?.message || 'Booking failed' };
    } finally {
      setLoading(false);
    }
  };

  const getDoctorAvailability = async (doctorId, date) => {
    try {
      const response = await axios.get(`/doctors/${doctorId}/availability`, {
        params: { date }
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching availability:', error);
      return null;
    }
  };

  // Login Component
  const LoginForm = () => {
    const [isLogin, setIsLogin] = useState(true);
    const [formData, setFormData] = useState({
      email: '',
      password: '',
      name: '',
      phone: ''
    });
    const [message, setMessage] = useState('');

    const handleSubmit = async (e) => {
      e.preventDefault();
      setMessage('');

      if (isLogin) {
        const result = await login(formData.email, formData.password);
        if (!result.success) {
          setMessage(result.message);
        }
      } else {
        const result = await register(formData);
        setMessage(result.message);
        if (result.success) {
          setIsLogin(true);
        }
      }
    };

    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full">
          <h1 className="text-3xl font-bold text-center mb-2 text-gray-800">HealthBridge</h1>
          <p className="text-center text-gray-600 mb-6">Unified Healthcare Access Platform</p>

          <div className="flex gap-2 mb-6">
            <button
              onClick={() => setIsLogin(true)}
              className={`flex-1 py-2 rounded-lg font-medium transition ${
                isLogin ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700'
              }`}
            >
              Login
            </button>
            <button
              onClick={() => setIsLogin(false)}
              className={`flex-1 py-2 rounded-lg font-medium transition ${
                !isLogin ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700'
              }`}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <>
                <input
                  type="text"
                  placeholder="Full Name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  required
                />
                <input
                  type="tel"
                  placeholder="Phone Number"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  required
                />
              </>
            )}
            <input
              type="email"
              placeholder="Email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              required
            />
            <input
              type="password"
              placeholder="Password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              required
            />
            
            {message && (
              <div className={`p-3 rounded-lg text-sm ${
                message.includes('success') ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
              }`}>
                {message}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-medium disabled:opacity-50"
            >
              {loading ? 'Please wait...' : isLogin ? 'Login' : 'Register'}
            </button>
          </form>

          <p className="text-center text-sm text-gray-600 mt-6">
            Demo: email: demo@healthbridge.com | password: demo123
          </p>
        </div>
      </div>
    );
  };

  // Dashboard Component
  const Dashboard = () => {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-gradient-to-br from-blue-500 to-blue-600 text-white p-6 rounded-xl shadow-lg">
            <h3 className="text-sm opacity-90">Upcoming Appointments</h3>
            <p className="text-3xl font-bold mt-2">{dashboardStats.upcoming_appointments || 0}</p>
          </div>
          <div className="bg-gradient-to-br from-green-500 to-green-600 text-white p-6 rounded-xl shadow-lg">
            <h3 className="text-sm opacity-90">Health Records</h3>
            <p className="text-3xl font-bold mt-2">{dashboardStats.health_records || 0}</p>
          </div>
          <div className="bg-gradient-to-br from-purple-500 to-purple-600 text-white p-6 rounded-xl shadow-lg">
            <h3 className="text-sm opacity-90">Active Prescriptions</h3>
            <p className="text-3xl font-bold mt-2">{dashboardStats.active_prescriptions || 0}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-md p-6">
          <h3 className="text-xl font-bold mb-4">Recent Appointments</h3>
          {appointments.length === 0 ? (
            <p className="text-gray-500">No appointments yet</p>
          ) : (
            <div className="space-y-3">
              {appointments.slice(0, 3).map(apt => (
                <div key={apt.id} className="p-4 bg-gray-50 rounded-lg">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-semibold">{apt.doctor.name}</p>
                      <p className="text-sm text-gray-600">{apt.doctor.department}</p>
                      <p className="text-sm text-gray-500 mt-1">
                        {apt.date} at {apt.time}
                      </p>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-sm ${
                      apt.status === 'scheduled' ? 'bg-blue-100 text-blue-700' : 
                      apt.status === 'completed' ? 'bg-green-100 text-green-700' : 
                      'bg-red-100 text-red-700'
                    }`}>
                      {apt.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  // Hospitals Component
  const HospitalsView = () => {
    const [hospitalType, setHospitalType] = useState('all');

    useEffect(() => {
      fetchHospitals(hospitalType);
    }, [hospitalType]);

    return (
      <div className="space-y-6">
        <div className="bg-white rounded-xl shadow-md p-6">
          <div className="flex gap-2 mb-6">
            <button
              onClick={() => setHospitalType('all')}
              className={`px-4 py-2 rounded-lg ${
                hospitalType === 'all' ? 'bg-blue-600 text-white' : 'bg-gray-100'
              }`}
            >
              All Hospitals
            </button>
            <button
              onClick={() => setHospitalType('government')}
              className={`px-4 py-2 rounded-lg ${
                hospitalType === 'government' ? 'bg-blue-600 text-white' : 'bg-gray-100'
              }`}
            >
              Government
            </button>
            <button
              onClick={() => setHospitalType('private')}
              className={`px-4 py-2 rounded-lg ${
                hospitalType === 'private' ? 'bg-blue-600 text-white' : 'bg-gray-100'
              }`}
            >
              Private
            </button>
          </div>

          {loading ? (
            <p className="text-center text-gray-500">Loading hospitals...</p>
          ) : (
            <div className="space-y-4">
              {hospitals.map(hospital => (
                <div key={hospital.id} className="border border-gray-200 rounded-lg p-6">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="text-xl font-bold">{hospital.name}</h3>
                      <p className="text-gray-600">{hospital.location}, {hospital.city}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="text-yellow-500">★</span>
                        <span>{hospital.rating}</span>
                        <span className={`px-2 py-1 rounded text-sm ${
                          hospital.type === 'government' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'
                        }`}>
                          {hospital.type}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="font-semibold">Available Doctors:</p>
                    {hospital.doctors.map(doctor => (
                      <div key={doctor.id} className="flex justify-between items-center p-3 bg-gray-50 rounded">
                        <div>
                          <p className="font-medium">{doctor.name}</p>
                          <p className="text-sm text-gray-600">{doctor.department}</p>
                          {doctor.consultation_fee > 0 && (
                            <p className="text-sm text-blue-600">₹{doctor.consultation_fee}</p>
                          )}
                        </div>
                        <button
                          onClick={() => alert('Booking modal would open here')}
                          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                        >
                          Book Now
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  // Main App Component
  if (!isAuthenticated) {
    return <LoginForm />;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-blue-600">HealthBridge</h1>
          <button
            onClick={logout}
            className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
          >
            Logout
          </button>
        </div>
      </header>

      <nav className="bg-white shadow-sm sticky top-16 z-40">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex gap-2 py-2 overflow-x-auto">
            {['dashboard', 'hospitals', 'diagnostics', 'pharmacy', 'records'].map(tab => (
              <button
                key={tab}
                onClick={() => {
                  setActiveTab(tab);
                  if (tab === 'hospitals') fetchHospitals('all');
                  if (tab === 'diagnostics') fetchDiagnostics();
                  if (tab === 'pharmacy') fetchMedicines();
                }}
                className={`px-4 py-2 rounded-lg capitalize ${
                  activeTab === tab ? 'bg-blue-600 text-white' : 'bg-gray-100'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {activeTab === 'dashboard' && <Dashboard />}
        {activeTab === 'hospitals' && <HospitalsView />}
        {activeTab === 'diagnostics' && (
          <div className="text-center py-12">
            <p className="text-gray-600">Diagnostics view - Connect to API</p>
          </div>
        )}
        {activeTab === 'pharmacy' && (
          <div className="text-center py-12">
            <p className="text-gray-600">Pharmacy view - Connect to API</p>
          </div>
        )}
        {activeTab === 'records' && (
          <div className="bg-white rounded-xl shadow-md p-6">
            <h2 className="text-2xl font-bold mb-4">Health Records</h2>
            {healthRecords.length === 0 ? (
              <p className="text-gray-500">No health records yet</p>
            ) : (
              <div className="space-y-3">
                {healthRecords.map(record => (
                  <div key={record.id} className="p-4 border border-gray-200 rounded-lg">
                    <div className="flex justify-between">
                      <div>
                        <p className="font-semibold capitalize">{record.type.replace('_', ' ')}</p>
                        <p className="text-sm text-gray-600">{record.doctor_name}</p>
                        {record.diagnosis && <p className="text-sm mt-1">{record.diagnosis}</p>}
                      </div>
                      <p className="text-sm text-gray-500">{record.date}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default App;
