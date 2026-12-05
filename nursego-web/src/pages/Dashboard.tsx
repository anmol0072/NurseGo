import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Activity, Stethoscope, FileText, Pill, LogOut, ChevronRight, Syringe, MapPin, Clock, User, Settings, Shield } from 'lucide-react';
import { GoogleMap, useJsApiLoader, Marker } from '@react-google-maps/api';
import { io } from 'socket.io-client';

const mapContainerStyle = { width: '100%', height: '300px', borderRadius: '1rem' };
const defaultCenter = { lat: 28.6139, lng: 77.2090 };

export default function Dashboard() {
  const [user, setUser] = useState<any>(null);
  
  const [services, setServices] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [patientLocation, setPatientLocation] = useState(defaultCenter);
  const [nearbyNurses, setNearbyNurses] = useState<Record<string, {lat: number, lng: number}>>({});
  
  const navigate = useNavigate();

  const { isLoaded } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: 'AIzaSyD0zm_7Fy1g-MJ7UVZKvkjQfM_c3BTacX8'
  });

  useEffect(() => {
    const userData = localStorage.getItem('user');
    const userToken = localStorage.getItem('token');
    if (!userData || !userToken) {
      navigate('/login');
      return;
    } 
    const parsedUser = JSON.parse(userData);
    setUser(parsedUser);
    

    // Get patient's live location
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setPatientLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude
          });
        },
        (err) => console.error("Location error:", err),
        { enableHighAccuracy: true }
      );
    }

    // Fetch initial live nurses from DB
    fetch('https://nursenow.onrender.com/api/bookings/nearby-nurses')
      .then(res => res.json())
      .then(data => {
        if (data.success && Array.isArray(data.nurses)) {
          const initial: Record<string, { lat: number; lng: number; name?: string }> = {};
          data.nurses.forEach((n: any) => {
            if (typeof n.latitude === 'number' && typeof n.longitude === 'number') {
              initial[n.nurseId || n.id] = { lat: n.latitude, lng: n.longitude, name: n.name };
            }
          });
          setNearbyNurses(initial);
        }
      })
      .catch(err => console.error('Failed to load nearby nurses', err));

    // Connect to WebSocket for nearby nurses
    const socket = io('https://nursenow.onrender.com');
    socket.emit('join_global_patients');
    
    socket.on('nearby_nurse_update', (data) => {
      setNearbyNurses(prev => ({
        ...prev,
        [data.nurseId]: { lat: data.latitude, lng: data.longitude, name: data.name }
      }));
    });

    socket.on('nearby_nurse_offline', (data) => {
      if (!data?.nurseId) return;
      setNearbyNurses(prev => {
        const copy = { ...prev };
        delete copy[data.nurseId];
        return copy;
      });
    });

    // Fetch dynamic services
    fetch('https://nursenow.onrender.com/api/services')
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setServices(data.data);
        }
      })
      .catch(err => console.error('Failed to load services', err));

    // Fetch patient bookings
    if (userToken) {
      fetch('https://nursenow.onrender.com/api/bookings/patient', {
        headers: { 'Authorization': `Bearer ${userToken}` }
      })
        .then(res => res.json())
        .then(data => {
          if (data.success) {
            setBookings(data.bookings);
          }
        })
        .catch(err => console.error('Failed to load bookings', err));
    }

    return () => {
      socket.disconnect();
    };
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    navigate('/');
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar */}
      <div className="w-64 bg-white shadow-sm hidden md:flex flex-col">
        <div className="h-16 flex items-center px-6 border-b border-slate-100">
          <Activity className="h-6 w-6 text-blue-600 mr-2" />
          <span className="font-bold text-xl text-slate-900">NurseGo</span>
        </div>
        <div className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 px-3 mt-2">Main</div>
          <button 
            onClick={() => setActiveTab('dashboard')}
            className={`w-full flex items-center px-3 py-2.5 rounded-lg font-medium transition-colors ${activeTab === 'dashboard' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <Activity className="h-5 w-5 mr-3" /> Dashboard
          </button>
          <button 
            onClick={() => setActiveTab('bookings')}
            className={`w-full flex items-center px-3 py-2.5 rounded-lg font-medium transition-colors ${activeTab === 'bookings' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <FileText className="h-5 w-5 mr-3" /> My Bookings
          </button>

          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 px-3 mt-6">Health & Family</div>
          <button onClick={() => setActiveTab('health-records')} className={`w-full flex items-center px-3 py-2.5 rounded-lg font-medium transition-colors ${activeTab === 'health-records' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}>
            <Stethoscope className="h-5 w-5 mr-3" /> Health Records
          </button>
          <button onClick={() => setActiveTab('medications')} className={`w-full flex items-center px-3 py-2.5 rounded-lg font-medium transition-colors ${activeTab === 'medications' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}>
            <Pill className="h-5 w-5 mr-3" /> Medications
          </button>
          <button onClick={() => setActiveTab('chronic')} className={`w-full flex items-center px-3 py-2.5 rounded-lg font-medium transition-colors ${activeTab === 'chronic' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}>
            <Activity className="h-5 w-5 mr-3" /> Chronic Disease
          </button>

          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 px-3 mt-6">More</div>
          <button onClick={() => setActiveTab('ai-assistant')} className={`w-full flex items-center px-3 py-2.5 rounded-lg font-medium transition-colors ${activeTab === 'ai-assistant' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}>
            <Activity className="h-5 w-5 mr-3" /> AI Assistant
          </button>
          <button onClick={() => setActiveTab('offers')} className={`w-full flex items-center px-3 py-2.5 rounded-lg font-medium transition-colors ${activeTab === 'offers' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}>
            <Activity className="h-5 w-5 mr-3" /> Offers & Promos
          </button>
          <button onClick={() => setActiveTab('refer')} className={`w-full flex items-center px-3 py-2.5 rounded-lg font-medium transition-colors ${activeTab === 'refer' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}>
            <Activity className="h-5 w-5 mr-3" /> Refer a Friend
          </button>
          <button onClick={() => setActiveTab('emergency')} className={`w-full flex items-center px-3 py-2.5 rounded-lg font-medium transition-colors ${activeTab === 'emergency' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}>
            <Activity className="h-5 w-5 mr-3" /> Emergency Contacts
          </button>

          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 px-3 mt-6">Account & Settings</div>
          <button onClick={() => setActiveTab('profile')} className={`w-full flex items-center px-3 py-2.5 rounded-lg font-medium transition-colors ${activeTab === 'profile' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}>
            <User className="h-5 w-5 mr-3" /> Profile & Personal Info
          </button>
          <button onClick={() => setActiveTab('settings')} className={`w-full flex items-center px-3 py-2.5 rounded-lg font-medium transition-colors ${activeTab === 'settings' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}>
            <Settings className="h-5 w-5 mr-3" /> Settings
          </button>
          <button onClick={() => setActiveTab('terms')} className={`w-full flex items-center px-3 py-2.5 rounded-lg font-medium transition-colors ${activeTab === 'terms' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}>
            <FileText className="h-5 w-5 mr-3" /> Terms & Conditions
          </button>
          <button onClick={() => setActiveTab('legal')} className={`w-full flex items-center px-3 py-2.5 rounded-lg font-medium transition-colors ${activeTab === 'legal' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}>
            <Shield className="h-5 w-5 mr-3" /> Legal & Policies
          </button>
        </div>
        <div className="p-4 border-t border-slate-100">
          <button onClick={handleLogout} className="flex items-center px-3 py-2 text-slate-600 hover:text-red-600 font-medium w-full">
            <LogOut className="h-5 w-5 mr-3" /> Sign out
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        <header className="h-16 bg-white shadow-sm flex items-center justify-between px-8 md:hidden">
          <div className="flex items-center">
            <Activity className="h-6 w-6 text-blue-600 mr-2" />
            <span className="font-bold text-xl text-slate-900">NurseGo</span>
          </div>
          <button onClick={handleLogout} className="text-slate-500"><LogOut className="h-5 w-5" /></button>
        </header>

        <main className="flex-1 p-8 overflow-auto">
          <div className="max-w-5xl mx-auto">
            {activeTab === 'dashboard' ? (
              <>
                <div className="mb-8">
                  <h1 className="text-3xl font-bold text-slate-900">Welcome back, {user.name.split(' ')[0]}!</h1>
                  <p className="text-slate-500 mt-2">What healthcare service do you need today?</p>
                </div>

                {isLoaded && (
                  <div className="mb-8 bg-white p-4 rounded-2xl shadow-sm border border-slate-100 relative overflow-hidden">
                    <div className="absolute top-6 left-6 z-10 bg-white/90 backdrop-blur px-4 py-2 rounded-lg shadow-sm font-bold text-slate-800 text-sm flex items-center">
                      <span className="flex h-2 w-2 rounded-full bg-green-500 mr-2 animate-pulse"></span>
                      {Object.keys(nearbyNurses).length} Nurses Nearby
                    </div>
                    <GoogleMap
                      mapContainerStyle={mapContainerStyle}
                      center={patientLocation}
                      zoom={14}
                      options={{ disableDefaultUI: true, zoomControl: true }}
                    >
                      {/* Patient Marker */}
                      <Marker position={patientLocation} icon={{ url: 'https://maps.google.com/mapfiles/ms/icons/blue-dot.png' }} />
                      
                      {/* Nearby Nurses Markers */}
                      {Object.values(nearbyNurses).map((loc, idx) => (
                        <Marker key={idx} position={loc} icon={{ url: 'https://cdn-icons-png.flaticon.com/512/3004/3004455.png', scaledSize: new window.google.maps.Size(30, 30) }} />
                      ))}
                    </GoogleMap>
                  </div>
                )}

                <h2 className="text-xl font-bold text-slate-900 mb-4">Available Services</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
                  {services.map(service => (
                    <Link to={`/checkout?serviceId=${service.id}&name=${encodeURIComponent(service.name)}&price=${service.basePrice}`} key={service.id} className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 hover:border-blue-300 hover:shadow-md transition-all group cursor-pointer flex flex-col justify-between">
                      <div>
                        <div className="h-12 w-12 bg-blue-50 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                          <Syringe className="h-6 w-6 text-blue-600" />
                        </div>
                        <h3 className="text-lg font-bold text-slate-900 mb-1">{service.name}</h3>
                      </div>
                      <div className="mt-4 flex items-center justify-between">
                        <span className="font-bold text-blue-600 text-xl">₹{service.basePrice}</span>
                        <ChevronRight className="h-5 w-5 text-slate-400 group-hover:text-blue-600" />
                      </div>
                    </Link>
                  ))}
                  {services.length === 0 && (
                    <p className="text-slate-500 col-span-3">Loading services from backend...</p>
                  )}
                </div>

                <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-3xl p-8 text-white flex flex-col md:flex-row items-center justify-between shadow-lg">
                  <div className="mb-6 md:mb-0">
                    <h2 className="text-2xl font-bold mb-2">Need a quick consultation?</h2>
                    <p className="text-blue-100 max-w-md">Connect with a certified nurse online before booking a home visit.</p>
                  </div>
                  <button className="bg-white text-blue-600 px-6 py-3 rounded-xl font-bold hover:bg-slate-50 transition-colors">Chat Now</button>
                </div>
              </>
            ) : activeTab === 'bookings' ? (
              <>
                <div className="mb-8">
                  <h1 className="text-3xl font-bold text-slate-900">My Bookings</h1>
                  <p className="text-slate-500 mt-2">Track and view your healthcare service history.</p>
                </div>

                <div className="space-y-4">
                  {bookings.length === 0 ? (
                    <div className="bg-white p-8 rounded-2xl border border-slate-100 text-center">
                      <p className="text-slate-500">You don't have any bookings yet.</p>
                    </div>
                  ) : (
                    bookings.map(booking => (
                      <div key={booking.id} className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="font-bold text-lg text-slate-900">{booking.serviceName}</h3>
                            <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                              booking.status === 'PENDING' ? 'bg-yellow-100 text-yellow-700' :
                              booking.status === 'ACCEPTED' ? 'bg-blue-100 text-blue-700' :
                              booking.status === 'COMPLETED' ? 'bg-green-100 text-green-700' :
                              'bg-slate-100 text-slate-700'
                            }`}>
                              {booking.status}
                            </span>
                          </div>
                          <div className="flex items-center text-slate-500 text-sm gap-4">
                            <span className="flex items-center"><Clock className="h-4 w-4 mr-1" /> {new Date(booking.createdAt).toLocaleDateString()}</span>
                            <span className="flex items-center"><MapPin className="h-4 w-4 mr-1" /> {booking.distance} km</span>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-4">
                          <div className="text-right mr-4">
                            <p className="text-xs text-slate-500 uppercase font-bold">Paid</p>
                            <p className="text-lg font-bold text-slate-900">₹{booking.totalAmount}</p>
                          </div>
                          {(booking.status === 'PENDING' || booking.status === 'ACCEPTED' || booking.status === 'IN_PROGRESS') && (
                            <Link 
                              to={`/tracking?bookingId=${booking.id}`}
                              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl font-bold transition-colors"
                            >
                              Track Live
                            </Link>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            ) : activeTab === 'profile' ? (
              <>
                <div className="mb-8">
                  <h1 className="text-3xl font-bold text-slate-900">Profile & Personal Info</h1>
                  <p className="text-slate-500 mt-2">Manage your account details and preferences.</p>
                </div>
                
                <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                  <div className="p-8 border-b border-slate-100 flex items-center gap-6">
                    <div className="h-24 w-24 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-bold text-3xl">
                      {user.name.charAt(0)}
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-slate-900">{user.name}</h2>
                      <p className="text-slate-500">{user.email}</p>
                      <span className="inline-block mt-2 px-3 py-1 bg-blue-50 text-blue-700 text-sm font-bold rounded-full">Patient Account</span>
                    </div>
                  </div>
                  <div className="p-8 space-y-6">
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-2">Full Name</label>
                      <input type="text" className="w-full border border-slate-200 rounded-xl px-4 py-3 bg-slate-50 text-slate-900 focus:outline-none" defaultValue={user.name} />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-2">Email Address</label>
                      <input type="email" className="w-full border border-slate-200 rounded-xl px-4 py-3 bg-slate-50 text-slate-900 focus:outline-none" defaultValue={user.email} disabled />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-2">Phone Number</label>
                      <input type="tel" className="w-full border border-slate-200 rounded-xl px-4 py-3 bg-slate-50 text-slate-900 focus:outline-none focus:border-blue-500" placeholder="Add phone number..." />
                    </div>
                    <button className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-6 rounded-xl transition-colors">
                      Save Changes
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="mb-8">
                  <h1 className="text-3xl font-bold text-slate-900 capitalize">
                    {activeTab.replace('-', ' ')}
                  </h1>
                  <p className="text-slate-500 mt-2">Manage your {activeTab.replace('-', ' ')} here.</p>
                </div>
                
                <div className="bg-white p-12 rounded-2xl border border-slate-100 text-center shadow-sm">
                  <Activity className="h-16 w-16 text-slate-200 mx-auto mb-4" />
                  <h3 className="text-xl font-bold text-slate-900 mb-2">Coming Soon</h3>
                  <p className="text-slate-500 max-w-md mx-auto">
                    The {activeTab.replace('-', ' ')} feature is currently under development for the web version. Check back soon or use our mobile app for full access.
                  </p>
                </div>
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
