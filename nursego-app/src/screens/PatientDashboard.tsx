import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, Alert, Platform, Image, Linking, Modal } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import TermsModal from '../components/TermsModal';
import SideMenu from '../components/SideMenu';
import io from 'socket.io-client';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://nursenow.onrender.com';

const CATEGORIES = ['All', 'Injection', 'Radiology', 'Laboratory', 'Minor procedures', 'Pharmacy'];

const DEFAULT_SERVICES = [
  { id: 1, name: 'IM Injection', desc: 'Intramuscular injection by certified nurse', category: 'Injection', time: '30 min', price: 400, icon: 'pulse-outline', color: '#3b82f6', bg: '#eff6ff', rx: false },
  { id: 2, name: 'IV Injection', desc: 'Intravenous injection and fluid setup', category: 'Injection', time: '45 min', price: 699, icon: 'water-outline', color: '#2563eb', bg: '#eff6ff', rx: true },
  { id: 3, name: 'Catheterisation', desc: 'Urinary catheter insertion by specialist', category: 'Minor procedures', time: '60 min', price: 1000, icon: 'thermometer-outline', color: '#9333ea', bg: '#faf5ff', rx: true },
];

const PACKAGES = [
  { id: 'p1', name: 'Stroke Recovery Package', duration: '30 Days', desc: 'Nurse + Physio + Care Attendant', price: 25000, color: '#4f46e5', bg: '#eef2ff' },
  { id: 'p2', name: 'Elder Care Package', duration: '7 Days', desc: 'Daily Monitoring & Medication', price: 5000, color: '#0891b2', bg: '#ecfeff' }
];

export default function PatientDashboard({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const [activeCategory, setActiveCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [locationText, setLocationText] = useState('Fetching location...');
  const [coords, setCoords] = useState<{latitude: number, longitude: number} | null>(null);
  const [isMapFullScreen, setIsMapFullScreen] = useState(false);
  const [isSideMenuVisible, setSideMenuVisible] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [services, setServices] = useState<any[]>(DEFAULT_SERVICES);
  const [nearbyNurses, setNearbyNurses] = useState<Record<string, any>>({});
  const [recordsCount, setRecordsCount] = useState<number>(0);
  const [savedAddresses, setSavedAddresses] = useState<any[]>([]);
  const [saveAddressModal, setSaveAddressModal] = useState(false);
  const [addressLabel, setAddressLabel] = useState('Home');
  const mapRef = useRef<any>(null);
  const fullMapRef = useRef<any>(null);
  const lastGeocodeRef = useRef<number>(0);
  const hasCenteredRef = useRef<boolean>(false);

  const fetchNearbyNurses = async () => {
    try {
      const res = await fetch(`${BASE_URL}/api/bookings/nearby-nurses`);
      const data = await res.json();
      if (data.success && Array.isArray(data.nurses)) {
        const mapped: Record<string, any> = {};
        data.nurses.forEach((n: any) => {
          if (typeof n.latitude === 'number' && typeof n.longitude === 'number') {
            mapped[n.nurseId || n.id] = n;
          }
        });
        setNearbyNurses(mapped);
      }
    } catch (err) {
      console.log('Failed to fetch nearby nurses');
    }
  };

  const fetchServices = async () => {
    try {
      const res = await fetch(`${BASE_URL}/api/services`);
      const data = await res.json();
      if (data.success && data.data.length > 0) {
        // Map database services to UI format, matching against DEFAULT_SERVICES for rich UI
        const dynamicServices = data.data.map((s: any, idx: number) => {
          // Flexible name matching to handle spelling differences (e.g. Catheterization vs Catheterisation)
          const ds = DEFAULT_SERVICES.find(d => d.name.toLowerCase().replace(/z/g, 's') === s.name.toLowerCase().replace(/z/g, 's'));
          
          let cat = 'Minor procedures';
          const lowerName = s.name.toLowerCase();
          if (lowerName.includes('injection')) cat = 'Injection';
          else if (lowerName.includes('catheter') || lowerName.includes('dressing') || lowerName.includes('removal') || lowerName.includes('tube')) cat = 'Minor procedures';
          else if (lowerName.includes('test') || lowerName.includes('sample') || lowerName.includes('diagnostic')) cat = 'Laboratory';
          else if (lowerName.includes('x-ray') || lowerName.includes('scan') || lowerName.includes('radiology')) cat = 'Radiology';
          else if (lowerName.includes('medicine') || lowerName.includes('pharmacy')) cat = 'Pharmacy';

          return {
            id: s.id,
            name: s.name,
            desc: ds ? ds.desc : 'Professional service by certified nurse',
            category: ds ? ds.category : cat,
            time: ds ? ds.time : '45 min',
            price: s.basePrice || s.price || 400,
            icon: ds ? ds.icon : (cat === 'Injection' ? 'pulse-outline' : (cat === 'Minor procedures' ? 'bandage-outline' : 'medkit-outline')),
            color: ds ? ds.color : (idx % 2 === 0 ? '#ea580c' : '#3b82f6'),
            bg: ds ? ds.bg : (idx % 2 === 0 ? '#fff7ed' : '#eff6ff'),
            rx: ds ? ds.rx : false
          };
        });
        setServices(dynamicServices);
      }
    } catch (err) {
      console.log('Failed to fetch services, using defaults');
    }
  };

  useEffect(() => {
    fetchServices();
    fetchNearbyNurses();

    const socket = io(BASE_URL);
    socket.emit('join_global_patients');

    socket.on('nearby_nurse_update', (nurseData: any) => {
      const id = nurseData?.nurseId || nurseData?.id;
      if (!id || typeof nurseData.latitude !== 'number' || typeof nurseData.longitude !== 'number') return;
      setNearbyNurses((prev) => ({
        ...prev,
        [id]: {
          ...prev[id],
          ...nurseData,
          nurseId: id,
        },
      }));
    });

    socket.on('nearby_nurse_offline', (data: { nurseId?: string }) => {
      if (!data?.nurseId) return;
      setNearbyNurses((prev) => {
        const copy = { ...prev };
        delete copy[data.nurseId!];
        return copy;
      });
    });

    const nursesInterval = setInterval(fetchNearbyNurses, 30000);

    const loadUser = async () => {
      const u = await AsyncStorage.getItem('user');
      if (u) setUser(JSON.parse(u));
    };
    loadUser();
    
    let locationSubscription: any = null;
    let isMounted = true;

    const updatePatientPosition = async (latitude: number, longitude: number, forceGeocode = false) => {
      if (!isMounted) return;
      setCoords({ latitude, longitude });

      if (!hasCenteredRef.current) {
        hasCenteredRef.current = true;
        mapRef.current?.animateToRegion({
          latitude,
          longitude,
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        }, 500);
      }

      const now = Date.now();
      if (forceGeocode || now - lastGeocodeRef.current > 30000) {
        lastGeocodeRef.current = now;
        try {
          let geocode = await Location.reverseGeocodeAsync({ latitude, longitude });
          if (isMounted && geocode && geocode.length > 0) {
            const p = geocode[0];
            setLocationText(`${p.street || p.name || ''}, ${p.city || p.subregion || ''}`.replace(/^,\s*/, ''));
          }
        } catch (err) {
          // Ignore reverse geocode failures while keeping live GPS coordinates
        }
      }
    };

    const startLocationTracking = async () => {
      try {
        let { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          if (isMounted) setLocationText('Permission denied. Please enter location.');
          return;
        }

        // Instant cached position so the map never hangs waiting for a cold GPS fix
        const lastKnown = await Location.getLastKnownPositionAsync({});
        if (lastKnown?.coords) {
          await updatePatientPosition(lastKnown.coords.latitude, lastKnown.coords.longitude, true);
        }

        // Fresh current position
        try {
          const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          await updatePatientPosition(current.coords.latitude, current.coords.longitude, true);
        } catch (e) {
          // Live watcher below will still deliver updates
        }

        if (!isMounted) return;
        locationSubscription = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.High,
            distanceInterval: 5,
            timeInterval: 3000,
          },
          (location) => {
            updatePatientPosition(location.coords.latitude, location.coords.longitude);
          }
        );
      } catch (err) {
        if (isMounted && !coords) setLocationText('Failed to get location');
      }
    };
    startLocationTracking();

    return () => {
      isMounted = false;
      if (locationSubscription) {
        locationSubscription.remove();
      }
      clearInterval(nursesInterval);
      socket.off('nearby_nurse_update');
      socket.off('nearby_nurse_offline');
      socket.disconnect();
    };
  }, []);

  const filteredServices = services.filter(s => {
    const matchesCategory = activeCategory === 'All' || s.category === activeCategory;
    const matchesSearch = s.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const fetchAccountMeta = async () => {
    try {
      const userStr = await AsyncStorage.getItem('user');
      const u = userStr ? JSON.parse(userStr) : null;
      if (u) setUser(u);
      const token = u?.token || (await AsyncStorage.getItem('token'));
      if (!token) return;

      const [recRes, addrRes, meRes] = await Promise.all([
        fetch(`${BASE_URL}/api/bookings/records-count`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${BASE_URL}/api/addresses`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${BASE_URL}/api/auth/me`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      const recData = await recRes.json();
      if (recData.success && typeof recData.count === 'number') setRecordsCount(recData.count);

      const addrData = await addrRes.json();
      if (addrData.success && Array.isArray(addrData.addresses)) setSavedAddresses(addrData.addresses);

      const meData = await meRes.json();
      if (meData.success && meData.user) {
        const merged = { ...meData.user, token };
        setUser(merged);
        await AsyncStorage.setItem('user', JSON.stringify(merged));
      }
    } catch {}
  };

  useFocusEffect(
    useCallback(() => {
      fetchAccountMeta();
      fetchServices();
      fetchNearbyNurses();
    }, [])
  );

  const handleSaveCurrentAddress = async () => {
    if (!locationText.trim() || locationText === 'Fetching location...') {
      Alert.alert('Enter Address', 'Please enter or wait for a valid address before saving.');
      return;
    }
    try {
      const userStr = await AsyncStorage.getItem('user');
      const u = userStr ? JSON.parse(userStr) : null;
      const token = u?.token || (await AsyncStorage.getItem('token'));
      if (!token) return;

      const res = await fetch(`${BASE_URL}/api/addresses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          label: addressLabel || 'Home',
          addressLine: locationText.trim(),
          latitude: coords?.latitude ?? null,
          longitude: coords?.longitude ?? null,
        }),
      });
      const data = await res.json();
      if (data.success && data.address) {
        setSavedAddresses((prev) => [data.address, ...prev]);
        setSaveAddressModal(false);
        Alert.alert('Saved', `"${data.address.label}" address saved to your account.`);
      }
    } catch {
      Alert.alert('Error', 'Could not save address.');
    }
  };

  const handleBookService = (service: any) => {
    // Determine the base price. If user is subscribed, apply 10% discount to base!
    const discount = user?.isSubscribed ? 0.10 : 0;
    const finalBasePrice = service.price * (1 - discount);

    navigation.navigate('FindingNurse', { 
      serviceName: service.name, 
      basePrice: finalBasePrice, 
      distance: 2.5,
      requiresPrescription: service.rx,
      patientLat: coords?.latitude ?? null,
      patientLng: coords?.longitude ?? null,
      address: locationText && locationText !== 'Fetching location...' ? locationText : null,
    });
  };

  return (
    <SafeAreaView style={styles.container} edges={['right', 'left']}>
      <TermsModal />
      {/* Dynamic Header */}
      <View style={[styles.headerBackground, { paddingTop: Math.max(insets.top, 20) }]}>
        <View style={styles.headerTop}>
          <TouchableOpacity onPress={() => setSideMenuVisible(true)} style={{ marginRight: 16 }}>
            <Ionicons name="menu" size={28} color="#f8fafc" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.greetingText}>Good Morning,</Text>
            <Text style={styles.nameText}>{user?.name ? user.name.split(' ')[0] : 'Guest'}</Text>
          </View>
          <TouchableOpacity onPress={() => navigation.navigate('Profile')}>
            <View style={styles.uhidBadge}>
              <Ionicons name="person" size={14} color="#f8fafc" />
              <Text style={styles.uhidText}>PROFILE</Text>
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.statsRow}>
          <TouchableOpacity style={styles.statColumn} onPress={() => navigation.navigate('HealthRecords')}>
            <Text style={styles.statValue}>{recordsCount}</Text>
            <Text style={styles.statLabel}>Records</Text>
          </TouchableOpacity>
          <View style={styles.statDivider} />
          <TouchableOpacity style={styles.statColumn} onPress={() => navigation.navigate('FamilyDashboard')}>
            <Text style={styles.statValue}>Family</Text>
            <Text style={styles.statLabel}>Dashboard</Text>
          </TouchableOpacity>
          <View style={styles.statDivider} />
          <TouchableOpacity style={styles.statColumn} onPress={() => navigation.navigate('Subscription')}>
            <Text style={styles.statValue}>{user?.isSubscribed ? 'Active' : 'Upgrade'}</Text>
            <Text style={styles.statLabel}>Care+</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.scrollContainer} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* Interactive Location Card */}
        <View style={styles.locationCard}>
          <View style={styles.mapContainer}>
             {Platform.OS === 'web' ? (
                <iframe 
                  src="https://www.openstreetmap.org/export/embed.html?bbox=77.10%2C28.50%2C77.30%2C28.70&layer=mapnik"
                  style={{ position: 'absolute', width: '100%', height: '100%', border: 'none' }}
                />
              ) : (
                <MapView
                  ref={mapRef}
                  provider={PROVIDER_GOOGLE}
                  style={{ flex: 1, width: '100%', height: '100%' }}
                  showsUserLocation={true}
                  showsMyLocationButton={true}
                  initialRegion={{
                    latitude: coords ? coords.latitude : 30.7463,
                    longitude: coords ? coords.longitude : 76.6469,
                    latitudeDelta: 0.02,
                    longitudeDelta: 0.02,
                  }}
                >
                  {coords && <Marker coordinate={coords} title="Your Location (Live)" pinColor="blue" />}
                  {Object.values(nearbyNurses).map((nurse: any) => (
                    <Marker
                      key={nurse.nurseId || nurse.id}
                      coordinate={{ latitude: nurse.latitude, longitude: nurse.longitude }}
                      title={nurse.name || 'Certified Nurse'}
                      description={`${nurse.skills || 'Registered Nurse'} • ${(nurse.rating || 4.8).toFixed(1)}★`}
                      pinColor="red"
                    />
                  ))}
                </MapView>
              )}
            <View style={styles.liveNursesBadge}>
              <View style={styles.liveDot} />
              <Text style={styles.liveNursesText}>
                {Object.keys(nearbyNurses).length} live {Object.keys(nearbyNurses).length === 1 ? 'nurse' : 'nurses'} nearby
              </Text>
            </View>
            <TouchableOpacity style={styles.expandBtn} onPress={() => setIsMapFullScreen(true)}>
              <Ionicons name="expand" size={16} color="#0f172a" />
            </TouchableOpacity>
          </View>
          
          <View style={styles.destinationInputContainer}>
            <Ionicons name="location" size={20} color="#1d4ed8" style={{ marginRight: 8 }} />
            <TextInput 
              style={{ flex: 1, fontSize: 14, color: '#0f172a', fontWeight: '500' }}
              value={locationText}
              onChangeText={setLocationText}
              placeholder="Enter patient location"
              placeholderTextColor="#94a3b8"
            />
            <TouchableOpacity 
              style={styles.setLocationBtn}
              onPress={async () => {
                try {
                  const results = await Location.geocodeAsync(locationText);
                  if (results && results.length > 0) {
                    const next = { latitude: results[0].latitude, longitude: results[0].longitude };
                    setCoords(next);
                    mapRef.current?.animateToRegion({ ...next, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 500);
                  }
                } catch (e) {}
                Alert.alert('Location Set', `Your location has been set to: ${locationText}`);
              }}
            >
              <Text style={styles.setLocationBtnText}>Set</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.setLocationBtn, { backgroundColor: '#eff6ff', marginLeft: 6 }]}
              onPress={() => setSaveAddressModal(true)}
            >
              <Ionicons name="bookmark-outline" size={16} color="#1d4ed8" />
            </TouchableOpacity>
          </View>

          {savedAddresses.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
              {savedAddresses.map((addr) => (
                <TouchableOpacity
                  key={addr.id}
                  style={styles.savedAddrChip}
                  onPress={() => {
                    setLocationText(addr.addressLine);
                    if (typeof addr.latitude === 'number' && typeof addr.longitude === 'number') {
                      const next = { latitude: addr.latitude, longitude: addr.longitude };
                      setCoords(next);
                      mapRef.current?.animateToRegion({ ...next, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 500);
                    }
                  }}
                >
                  <Ionicons name="bookmark" size={12} color="#1d4ed8" />
                  <Text style={styles.savedAddrText} numberOfLines={1}>
                    {addr.label}: {addr.addressLine}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>

        {/* Care+ Subscription Banner */}
        {!user?.isSubscribed && (
          <TouchableOpacity 
            style={styles.carePlusBanner}
            onPress={() => navigation.navigate('Subscription')}
            activeOpacity={0.9}
          >
            <View style={styles.carePlusContent}>
              <View style={styles.carePlusBadge}><Text style={styles.carePlusBadgeText}>NEW</Text></View>
              <Text style={styles.carePlusTitle}>NurseGo <Text style={{color: '#fff'}}>Care+</Text></Text>
              <Text style={styles.carePlusSub}>Get priority booking & 10% off every service.</Text>
            </View>
            <Ionicons name="chevron-forward" size={24} color="#fff" />
          </TouchableOpacity>
        )}

        {/* Feature Icons Grid (Phase 2 Additions) */}
        <View style={styles.featuresGrid}>
          <TouchableOpacity style={styles.featureItem} onPress={() => navigation.navigate('AIChat')}>
             <View style={[styles.featureIconBox, { backgroundColor: '#f0fdf4' }]}>
               <Ionicons name="chatbubbles-outline" size={24} color="#16a34a" />
             </View>
             <Text style={styles.featureItemText}>AI Nurse</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.featureItem} onPress={() => navigation.navigate('DeviceSync')}>
             <View style={[styles.featureIconBox, { backgroundColor: '#fef2f2' }]}>
               <Ionicons name="pulse-outline" size={24} color="#ef4444" />
             </View>
             <Text style={styles.featureItemText}>Vitals Sync</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.featureItem} onPress={() => navigation.navigate('Medication')}>
             <View style={[styles.featureIconBox, { backgroundColor: '#eff6ff' }]}>
               <Ionicons name="medical-outline" size={24} color="#3b82f6" />
             </View>
             <Text style={styles.featureItemText}>Pill Reminder</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.featureItem} onPress={() => navigation.navigate('VideoConsult')}>
             <View style={[styles.featureIconBox, { backgroundColor: '#faf5ff' }]}>
               <Ionicons name="videocam-outline" size={24} color="#9333ea" />
             </View>
             <Text style={styles.featureItemText}>Telehealth</Text>
          </TouchableOpacity>
        </View>

        {/* Chronic Care Banner (Phase 2 Additions) */}
        <TouchableOpacity 
          style={styles.chronicBanner}
          onPress={() => navigation.navigate('ChronicDisease')}
          activeOpacity={0.9}
        >
          <View style={styles.chronicIconBox}>
             <Ionicons name="medical" size={28} color="#0f766e" />
          </View>
          <View style={{ flex: 1, marginLeft: 16 }}>
             <Text style={styles.chronicTitle}>Chronic Care Hub</Text>
             <Text style={styles.chronicSub}>Manage Diabetes, Hypertension & Asthma.</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#0f766e" />
        </TouchableOpacity>

        {/* Recovery Packages */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recovery Packages</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}>
          {PACKAGES.map(pkg => (
            <TouchableOpacity 
              key={pkg.id} 
              style={[styles.packageCard, { backgroundColor: pkg.bg, borderColor: pkg.color }]}
              onPress={() => handleBookService({ name: pkg.name, price: pkg.price })}
            >
              <Text style={[styles.pkgDuration, { color: pkg.color }]}>{pkg.duration}</Text>
              <Text style={styles.pkgTitle}>{pkg.name}</Text>
              <Text style={styles.pkgDesc}>{pkg.desc}</Text>
              <Text style={[styles.pkgPrice, { color: pkg.color }]}>₹{pkg.price.toLocaleString()}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Search Bar */}
        <View style={styles.searchSection}>
          <View style={styles.searchBar}>
            <Ionicons name="search" size={20} color="#64748b" />
            <TextInput 
              style={styles.searchInput}
              placeholder="Search for injections, dressing, etc."
              placeholderTextColor="#94a3b8"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>
          <TouchableOpacity 
            style={styles.filterBtn}
            onPress={() => Alert.alert('Filters', 'Advanced filtering options will be available soon.')}
          >
            <Ionicons name="options" size={20} color="#ffffff" />
          </TouchableOpacity>
        </View>

        {/* Categories */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoriesContainer}>
          {CATEGORIES.map((cat, index) => (
            <TouchableOpacity 
              key={index}
              style={[styles.categoryBadge, activeCategory === cat && styles.categoryBadgeActive]}
              onPress={() => setActiveCategory(cat)}
            >
              <Text style={[styles.categoryText, activeCategory === cat && styles.categoryTextActive]}>{cat}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Section Title */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Available Services</Text>
          <Text style={styles.sectionSubtitle}>{filteredServices.length} services</Text>
        </View>

        {/* Services List */}
        <View style={styles.servicesGrid}>
          {filteredServices.length === 0 ? (
            <View style={styles.emptyStateContainer}>
              <Ionicons name="search-outline" size={48} color="#cbd5e1" />
              <Text style={styles.emptyStateTitle}>No Services Found</Text>
              <Text style={styles.emptyStateSub}>There are currently no services available in the "{activeCategory}" category.</Text>
            </View>
          ) : (
            filteredServices.map(service => (
              <TouchableOpacity 
                key={service.id} 
                style={styles.serviceCard}
                onPress={() => handleBookService(service)}
              >
                <View style={[styles.serviceIconContainer, { backgroundColor: service.bg }]}>
                  <Ionicons name={service.icon as any} size={28} color={service.color} />
                </View>
                <View style={styles.serviceInfo}>
                  <Text style={styles.serviceName}>{service.name}</Text>
                  <Text style={styles.serviceDesc} numberOfLines={1}>{service.desc}</Text>
                  <View style={styles.serviceMeta}>
                    <View style={styles.metaBadge}>
                      <Ionicons name="time-outline" size={12} color="#64748b" />
                      <Text style={styles.metaText}>{service.time}</Text>
                    </View>
                    {service.rx && (
                       <View style={[styles.metaBadge, { backgroundColor: '#fef2f2', marginLeft: 6 }]}>
                         <Text style={[styles.metaText, { color: '#ef4444' }]}>Rx Required</Text>
                       </View>
                    )}
                  </View>
                </View>
                <View style={styles.priceContainer}>
                  <Text style={styles.priceText}>
                    ₹{(service.price * (user?.isSubscribed ? 0.9 : 1)).toFixed(0)}
                  </Text>
                  {user?.isSubscribed && (
                    <Text style={{fontSize: 10, color: '#16a34a', fontWeight: '800', marginBottom: 4}}>10% OFF</Text>
                  )}
                  <View style={styles.bookBtn}>
                    <Text style={styles.bookBtnText}>Book</Text>
                  </View>
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>
      </ScrollView>

      {/* Full Screen Map Modal */}
      {isMapFullScreen && (
        <View style={styles.fullScreenMapContainer}>
          {Platform.OS === 'web' ? (
             <iframe 
               src="https://www.openstreetmap.org/export/embed.html?bbox=77.10%2C28.50%2C77.30%2C28.70&layer=mapnik"
               style={{ position: 'absolute', width: '100%', height: '100%', border: 'none' }}
             />
           ) : (
             <MapView
               ref={fullMapRef}
               provider={PROVIDER_GOOGLE}
               style={{ flex: 1, width: '100%', height: '100%' }}
               showsUserLocation={true}
               showsMyLocationButton={true}
               initialRegion={{
                 latitude: coords ? coords.latitude : 30.7463,
                 longitude: coords ? coords.longitude : 76.6469,
                 latitudeDelta: 0.02,
                 longitudeDelta: 0.02,
               }}
             >
               {coords && <Marker coordinate={coords} title="Your Location (Live)" pinColor="blue" />}
               {Object.values(nearbyNurses).map((nurse: any) => (
                 <Marker
                   key={`full-${nurse.nurseId || nurse.id}`}
                   coordinate={{ latitude: nurse.latitude, longitude: nurse.longitude }}
                   title={nurse.name || 'Certified Nurse'}
                   description={`${nurse.skills || 'Registered Nurse'} • ${(nurse.rating || 4.8).toFixed(1)}★`}
                   pinColor="red"
                 />
               ))}
             </MapView>
           )}
          <TouchableOpacity style={[styles.mapBackBtn, { top: Math.max(insets.top, 20) }]} onPress={() => setIsMapFullScreen(false)}>
            <Ionicons name="arrow-back" size={24} color="#0f172a" />
          </TouchableOpacity>
        </View>
      )}

      <SideMenu 
        visible={isSideMenuVisible} 
        onClose={() => setSideMenuVisible(false)} 
        navigation={navigation} 
      />

      <Modal visible={saveAddressModal} transparent animationType="fade" onRequestClose={() => setSaveAddressModal(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.6)', justifyContent: 'center', padding: 20 }}>
          <View style={{ backgroundColor: '#fff', borderRadius: 20, padding: 20 }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: '#0f172a', marginBottom: 12 }}>Save This Address</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              {['Home', 'Work', 'Parents'].map((lbl) => (
                <TouchableOpacity
                  key={lbl}
                  onPress={() => setAddressLabel(lbl)}
                  style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, backgroundColor: addressLabel === lbl ? '#1d4ed8' : '#f1f5f9' }}
                >
                  <Text style={{ fontWeight: '700', color: addressLabel === lbl ? '#fff' : '#475569' }}>{lbl}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={{ backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, padding: 12, marginBottom: 10, color: '#0f172a' }}
              value={addressLabel}
              onChangeText={setAddressLabel}
              placeholder="Label (e.g. Home)"
              placeholderTextColor="#64748b"
            />
            <TextInput
              style={{ backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, padding: 12, marginBottom: 16, color: '#0f172a' }}
              value={locationText}
              onChangeText={setLocationText}
              placeholder="Full address"
              placeholderTextColor="#64748b"
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                style={{ flex: 1, backgroundColor: '#f1f5f9', paddingVertical: 14, borderRadius: 12, alignItems: 'center' }}
                onPress={() => setSaveAddressModal(false)}
              >
                <Text style={{ fontWeight: '700', color: '#475569' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ flex: 1, backgroundColor: '#1d4ed8', paddingVertical: 14, borderRadius: 12, alignItems: 'center' }}
                onPress={handleSaveCurrentAddress}
              >
                <Text style={{ fontWeight: '700', color: '#fff' }}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  headerBackground: { backgroundColor: '#1d4ed8', paddingBottom: 24, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: 20, marginBottom: 24 },
  greetingText: { color: '#bfdbfe', fontSize: 16, fontWeight: '500' },
  nameText: { color: '#ffffff', fontSize: 28, fontWeight: '800', marginTop: 4 },
  uhidBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  uhidText: { color: '#f8fafc', fontSize: 12, fontWeight: '600', marginLeft: 6 },
  statsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  statColumn: { flex: 1, alignItems: 'center' },
  statValue: { color: '#ffffff', fontSize: 20, fontWeight: '800' },
  statLabel: { color: '#bfdbfe', fontSize: 12, fontWeight: '500', marginTop: 4 },
  statDivider: { width: 1, height: 30, backgroundColor: 'rgba(255,255,255,0.2)' },
  scrollContainer: { flex: 1, marginTop: 16 },
  scrollContent: { paddingBottom: 40 },
  locationCard: { marginHorizontal: 16, marginBottom: 20, backgroundColor: '#ffffff', borderRadius: 20, padding: 12, borderWidth: 1, borderColor: '#e2e8f0' },
  mapContainer: { height: 140, width: '100%', borderRadius: 12, backgroundColor: '#e2e8f0', marginBottom: 12 },
  liveNursesBadge: { position: 'absolute', top: 8, left: 8, flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.92)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, zIndex: 5 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#16a34a', marginRight: 6 },
  liveNursesText: { fontSize: 11, fontWeight: '700', color: '#0f172a' },
  expandBtn: { position: 'absolute', top: 8, right: 8, backgroundColor: 'rgba(255,255,255,0.9)', width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', zIndex: 5 },
  fullScreenMapContainer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 100, backgroundColor: '#fff' },
  mapBackBtn: { position: 'absolute', left: 20, width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 8, elevation: 5, zIndex: 10 },
  destinationInputContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8fafc', height: 52, borderRadius: 12, paddingLeft: 16, paddingRight: 6, borderWidth: 1, borderColor: '#e2e8f0' },
  setLocationBtn: { backgroundColor: '#1d4ed8', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  setLocationBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  savedAddrChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#eff6ff', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, marginRight: 8, maxWidth: 220, borderWidth: 1, borderColor: '#bfdbfe' },
  savedAddrText: { fontSize: 12, fontWeight: '600', color: '#1e3a8a', marginLeft: 5 },
  searchSection: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, marginBottom: 20 },
  searchBar: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#ffffff', height: 50, borderRadius: 12, paddingHorizontal: 16, borderWidth: 1, borderColor: '#e2e8f0', marginRight: 12 },
  searchInput: { flex: 1, marginLeft: 8, fontSize: 15, color: '#0f172a' },
  filterBtn: { width: 50, height: 50, backgroundColor: '#0f172a', borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  categoriesContainer: { paddingHorizontal: 16, marginBottom: 24, height: 40 },
  categoryBadge: { paddingHorizontal: 20, paddingVertical: 8, borderRadius: 20, backgroundColor: '#f1f5f9', marginRight: 12, height: 36, justifyContent: 'center' },
  categoryBadgeActive: { backgroundColor: '#1d4ed8' },
  categoryText: { color: '#64748b', fontSize: 14, fontWeight: '600' },
  categoryTextActive: { color: '#ffffff' },
  carePlusBanner: { backgroundColor: '#1d4ed8', marginHorizontal: 16, marginBottom: 24, borderRadius: 16, padding: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', shadowColor: '#1d4ed8', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 6 },
  carePlusContent: { flex: 1 },
  carePlusBadge: { backgroundColor: '#fbbf24', alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, marginBottom: 8 },
  carePlusBadgeText: { fontSize: 10, fontWeight: '800', color: '#b45309' },
  carePlusTitle: { fontSize: 20, fontWeight: '900', color: '#60a5fa', marginBottom: 4 },
  carePlusSub: { color: '#bfdbfe', fontSize: 13, lineHeight: 18 },
  featuresGrid: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 24, marginBottom: 24 },
  featureItem: { alignItems: 'center', width: 70 },
  featureIconBox: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  featureItemText: { fontSize: 12, fontWeight: '600', color: '#475569', textAlign: 'center' },
  chronicBanner: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#ccfbf1', marginHorizontal: 20, marginBottom: 32, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: '#99f6e4' },
  chronicIconBox: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  chronicTitle: { fontSize: 16, fontWeight: '800', color: '#0f766e', marginBottom: 2 },
  chronicSub: { fontSize: 12, color: '#115e59' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingHorizontal: 20, marginBottom: 16 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  sectionSubtitle: { fontSize: 14, color: '#64748b', fontWeight: '500' },
  packageCard: { width: 260, padding: 16, borderRadius: 16, borderWidth: 1, marginRight: 16 },
  pkgDuration: { fontSize: 12, fontWeight: '800', marginBottom: 8 },
  pkgTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a', marginBottom: 4 },
  pkgDesc: { fontSize: 13, color: '#64748b', marginBottom: 16 },
  pkgPrice: { fontSize: 18, fontWeight: '900' },
  servicesGrid: { paddingHorizontal: 16 },
  serviceCard: { flexDirection: 'row', backgroundColor: '#ffffff', borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#f1f5f9', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.02, shadowRadius: 6, elevation: 1 },
  serviceIconContainer: { width: 56, height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginRight: 16 },
  serviceInfo: { flex: 1, justifyContent: 'center' },
  serviceName: { fontSize: 16, fontWeight: '800', color: '#0f172a', marginBottom: 4 },
  serviceDesc: { fontSize: 13, color: '#64748b', marginBottom: 8 },
  serviceMeta: { flexDirection: 'row', alignItems: 'center' },
  metaBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f1f5f9', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  metaText: { fontSize: 11, color: '#475569', fontWeight: '600', marginLeft: 4 },
  priceContainer: { alignItems: 'flex-end', justifyContent: 'space-between' },
  priceText: { fontSize: 18, fontWeight: '900', color: '#1d4ed8' },
  bookBtn: { backgroundColor: '#0f172a', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 },
  bookBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  emptyStateContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40, paddingHorizontal: 20 },
  emptyStateTitle: { fontSize: 18, fontWeight: '700', color: '#334155', marginTop: 16, marginBottom: 8 },
  emptyStateSub: { fontSize: 14, color: '#64748b', textAlign: 'center', lineHeight: 20 }
});
