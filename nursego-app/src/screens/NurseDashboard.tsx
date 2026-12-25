import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Alert, StyleSheet, Switch, Platform, Image, Linking, Modal, TextInput } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as WebBrowser from 'expo-web-browser';
import { useFocusEffect } from '@react-navigation/native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import SideMenu from '../components/SideMenu';
import ProfileMenu from '../components/ProfileMenu';
import TermsModal from '../components/TermsModal';
import io from 'socket.io-client';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://nursenow.onrender.com';
const socket = io(BASE_URL);

export default function NurseDashboard({ navigation }: any) {
  const [isOnline, setIsOnline] = useState(false);
  const [availableJobs, setAvailableJobs] = useState<any[]>([]);
  const [activeJob, setActiveJob] = useState<any>(null);
  const [locationSet, setLocationSet] = useState(false);
  const [nurseCoords, setNurseCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [isMapFullScreen, setIsMapFullScreen] = useState(false);
  const insets = useSafeAreaInsets();
  
  const mapRef = useRef<View>(null);
  const mapInstanceRef = useRef<any>(null);
  const nurseMarkerRef = useRef<any>(null);
  
  // Menu States
  const [isSideMenuVisible, setSideMenuVisible] = useState(false);
  const [isProfileMenuVisible, setProfileMenuVisible] = useState(false);
  const [user, setUser] = useState<any>(null);
  const userRef = useRef<any>(null);
  const lastLocationPostRef = useRef<number>(0);
  const addressSyncedRef = useRef<boolean>(false);
  const promptShownRef = useRef<boolean>(false);

  const [locationPromptVisible, setLocationPromptVisible] = useState(false);
  const [serviceAddress, setServiceAddress] = useState('');
  const [savingLocation, setSavingLocation] = useState(false);

  const [earnings, setEarnings] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);
  const [telehealthList, setTelehealthList] = useState<any[]>([]);
  const [adviceModalConsult, setAdviceModalConsult] = useState<any>(null);
  const [adviceText, setAdviceText] = useState('');
  const [notesText, setNotesText] = useState('');

  const loadNurseStatsAndTelehealth = async () => {
    try {
      const userStr = await AsyncStorage.getItem('user');
      const u = userStr ? JSON.parse(userStr) : null;
      const token = u?.token || (await AsyncStorage.getItem('token'));
      if (!token) return;

      const [histRes, teleRes] = await Promise.all([
        fetch(`${BASE_URL}/api/bookings/nurse`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${BASE_URL}/api/telehealth/nurse`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      const histData = await histRes.json();
      if (histData.success && Array.isArray(histData.bookings)) {
        const completed = histData.bookings.filter((b: any) => b.status === 'COMPLETED');
        setCompletedCount(completed.length);
        const totalEarn = completed.reduce((acc: number, b: any) => acc + Number(b.totalAmount || 0) * 0.8, 0);
        setEarnings(totalEarn);
        const active = histData.bookings.find((b: any) => b.status === 'ACCEPTED');
        if (active && !activeJob) setActiveJob(active);
      }
      const teleData = await teleRes.json();
      if (teleData.success && Array.isArray(teleData.consults)) {
        setTelehealthList(teleData.consults.filter((c: any) => c.status !== 'COMPLETED'));
      }
    } catch {}
  };

  useFocusEffect(
    useCallback(() => {
      loadNurseStatsAndTelehealth();
    }, [])
  );

  const formatReverseAddress = (g?: Location.LocationGeocodedAddress | null) => {
    if (!g) return '';
    return [g.name, g.street, g.district || g.subregion, g.city, g.region, g.postalCode]
      .filter((p): p is string => Boolean(p && p.trim()))
      .filter((p, idx, arr) => arr.indexOf(p) === idx)
      .join(', ');
  };

  const getStoredAuth = async () => {
    const uStr = await AsyncStorage.getItem('user');
    const parsed = uStr ? JSON.parse(uStr) : null;
    const token = parsed?.token || (await AsyncStorage.getItem('token'));
    return { user: parsed, token };
  };

  const persistLocalUser = async (patch: Record<string, any>) => {
    const { user: stored } = await getStoredAuth();
    const merged = { ...(stored || userRef.current || {}), ...patch };
    setUser(merged);
    userRef.current = merged;
    await AsyncStorage.setItem('user', JSON.stringify(merged));
    return merged;
  };

  const captureAndSaveLocation = async ({
    goOnline = false,
    addressOverride,
    closeModal = true,
  }: {
    goOnline?: boolean;
    addressOverride?: string;
    closeModal?: boolean;
  }) => {
    setSavingLocation(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Location Permission Required',
          'Please allow location access so NurseGo can show you on the live patient map and save your service area.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Linking.openSettings() },
          ]
        );
        return false;
      }

      let coords = nurseCoords;
      try {
        const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        coords = { latitude: current.coords.latitude, longitude: current.coords.longitude };
      } catch {
        const lastKnown = await Location.getLastKnownPositionAsync({});
        if (lastKnown?.coords) {
          coords = { latitude: lastKnown.coords.latitude, longitude: lastKnown.coords.longitude };
        }
      }

      if (!coords) {
        Alert.alert('GPS Unavailable', 'Turn on device GPS/Location services and try again.');
        return false;
      }

      let resolvedAddress = (addressOverride ?? serviceAddress).trim();
      if (!resolvedAddress) {
        try {
          const geos = await Location.reverseGeocodeAsync(coords);
          resolvedAddress = formatReverseAddress(geos?.[0]);
        } catch {}
      }
      if (resolvedAddress) {
        setServiceAddress(resolvedAddress);
        addressSyncedRef.current = true;
      }

      const { token } = await getStoredAuth();
      if (token) {
        if (goOnline) {
          await fetch(`${BASE_URL}/api/bookings/location`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              lat: coords.latitude,
              lng: coords.longitude,
              ...(resolvedAddress ? { address: resolvedAddress } : {}),
            }),
          });
        }

        await fetch(`${BASE_URL}/api/auth/me`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            ...(resolvedAddress ? { address: resolvedAddress } : {}),
            currentLat: coords.latitude,
            currentLng: coords.longitude,
          }),
        });
      }

      setNurseCoords(coords);
      setLocationSet(true);
      if (goOnline) {
        setIsOnline(true);
      }
      await persistLocalUser({
        ...(resolvedAddress ? { address: resolvedAddress } : {}),
        currentLat: coords.latitude,
        currentLng: coords.longitude,
      });

      if (closeModal) {
        setLocationPromptVisible(false);
      }
      return true;
    } catch {
      Alert.alert('Location Error', 'Could not save your GPS location. Please try again.');
      return false;
    } finally {
      setSavingLocation(false);
    }
  };

  useEffect(() => {
    const loadUser = async () => {
      const { user: parsed, token } = await getStoredAuth();
      if (parsed) {
        setUser(parsed);
        userRef.current = parsed;
        if (parsed.address) setServiceAddress(parsed.address);
      }

      if (token) {
        try {
          const meRes = await fetch(`${BASE_URL}/api/auth/me`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          const meData = await meRes.json();
          if (meData.success && meData.user) {
            const fresh = await persistLocalUser(meData.user);
            if (fresh.address) setServiceAddress(fresh.address);
            if (typeof fresh.currentLat === 'number' && typeof fresh.currentLng === 'number') {
              setNurseCoords({ latitude: fresh.currentLat, longitude: fresh.currentLng });
            }

            const missingLocation =
              typeof fresh.currentLat !== 'number' ||
              typeof fresh.currentLng !== 'number' ||
              !fresh.address;

            if (missingLocation && !promptShownRef.current) {
              promptShownRef.current = true;
              const perm = await Location.getForegroundPermissionsAsync();
              if (perm.status === 'granted') {
                await captureAndSaveLocation({ goOnline: false, addressOverride: fresh.address || '', closeModal: false });
              } else {
                setLocationPromptVisible(true);
              }
            }
          }
        } catch {}
      }
    };
    loadUser();

    // Socket.io listeners
    socket.emit('join_nurse_room');

    socket.on('new_booking', (booking: any) => {
      setAvailableJobs((prev: any) => [booking, ...prev]);
    });

    socket.on('booking_removed', (bookingId: string) => {
      setAvailableJobs((prev: any) => prev.filter((job: any) => job.id !== bookingId));
    });

    socket.on('new_telehealth_request', (consult: any) => {
      setTelehealthList((prev) => [consult, ...prev.filter((c) => c.id !== consult.id)]);
    });

    socket.on('telehealth_updated', (updated: any) => {
      setTelehealthList((prev) => {
        if (updated.status === 'COMPLETED') {
          return prev.filter((c) => c.id !== updated.id);
        }
        const exists = prev.some((c) => c.id === updated.id);
        return exists ? prev.map((c) => (c.id === updated.id ? updated : c)) : [updated, ...prev];
      });
    });

    return () => {
      socket.off('new_booking');
      socket.off('booking_removed');
      socket.off('new_telehealth_request');
      socket.off('telehealth_updated');
    };
  }, []);

  // Live location tracking logic (both idle online visibility and active job tracking)
  useEffect(() => {
    let locationSubscription: any = null;
    let cancelled = false;

    const pushLocation = async (latitude: number, longitude: number) => {
      setNurseCoords({ latitude, longitude });
      setLocationSet(true);

      if (activeJob) {
        socket.emit('update_nurse_location', {
          bookingId: activeJob.id,
          latitude,
          longitude,
        });
      }

      if (isOnline) {
        const u = userRef.current;
        if (u?.id) {
          socket.emit('idle_nurse_location', {
            nurseId: u.id,
            name: u.name || 'Certified Nurse',
            skills: u.skills || 'Registered Nurse',
            rating: u.rating || 4.8,
            experience: u.experience || 1,
            latitude,
            longitude,
          });
        }

        const now = Date.now();
        if (now - lastLocationPostRef.current > 8000) {
          lastLocationPostRef.current = now;
          try {
            const token = u?.token || (await AsyncStorage.getItem('token'));
            let resolvedAddress: string | undefined;
            if (!u?.address && !addressSyncedRef.current) {
              addressSyncedRef.current = true;
              try {
                const geos = await Location.reverseGeocodeAsync({ latitude, longitude });
                const formatted = formatReverseAddress(geos?.[0]);
                if (formatted) {
                  resolvedAddress = formatted;
                  setServiceAddress(formatted);
                  await persistLocalUser({ address: formatted, currentLat: latitude, currentLng: longitude });
                }
              } catch {}
            }
            if (token) {
              await fetch(`${BASE_URL}/api/bookings/location`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                  lat: latitude,
                  lng: longitude,
                  ...(resolvedAddress ? { address: resolvedAddress } : {}),
                }),
              });
            }
          } catch (err) {
            console.log('Failed to persist nurse location');
          }
        }
      }
    };

    const startTracking = async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Location permission is needed to broadcast your live location.');
        return;
      }

      try {
        const lastKnown = await Location.getLastKnownPositionAsync({});
        if (!cancelled && lastKnown?.coords) {
          await pushLocation(lastKnown.coords.latitude, lastKnown.coords.longitude);
        }
        const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        if (!cancelled) {
          await pushLocation(current.coords.latitude, current.coords.longitude);
        }
      } catch (err) {
        console.log('Initial nurse GPS read failed');
      }

      if (cancelled) return;
      locationSubscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          distanceInterval: 10,
          timeInterval: 5000,
        },
        (location) => {
          pushLocation(location.coords.latitude, location.coords.longitude);
        }
      );
    };

    if (isOnline || activeJob) {
      startTracking();
    }

    return () => {
      cancelled = true;
      if (locationSubscription) {
        locationSubscription.remove();
      }
    };
  }, [isOnline, activeJob]);

  const handleToggleOnline = async () => {
    const nextOnline = !isOnline;
    if (nextOnline) {
      await captureAndSaveLocation({ goOnline: true });
      return;
    }

    setIsOnline(false);
    setLocationSet(false);
    if (!activeJob) {
      try {
        const u = userRef.current;
        const token = u?.token || (await AsyncStorage.getItem('token'));
        if (token) {
          await fetch(`${BASE_URL}/api/bookings/location`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ offline: true }),
          });
        }
      } catch (err) {
        console.log('Failed to mark nurse offline');
      }
    }
  };

  const fetchJobs = async () => {
    if (!isOnline) return;
    try {
      const userStr = await AsyncStorage.getItem('user');
      const u = userStr ? JSON.parse(userStr) : null;
      const token = u?.token || (await AsyncStorage.getItem('token'));
      if (!token) return;

      const res = await fetch(`${BASE_URL}/api/bookings/available`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      
      if (data.success) {
        setAvailableJobs(data.bookings);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    let interval: any;
    if (isOnline) {
      fetchJobs();
      interval = setInterval(fetchJobs, 10000); // Polling every 10s
    } else {
      setAvailableJobs([]);
    }
    return () => clearInterval(interval);
  }, [isOnline]);

  const triggerMockJob = fetchJobs;

  const handleAccept = async (jobId: string) => {
    try {
      const userStr = await AsyncStorage.getItem('user');
      const u = userStr ? JSON.parse(userStr) : null;
      const token = u?.token || (await AsyncStorage.getItem('token'));
      
      const res = await fetch(`${BASE_URL}/api/bookings/${jobId}/accept`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        Alert.alert('Job Accepted', 'Navigate to Patient Location.');
        setActiveJob(data.booking);
        fetchJobs(); // Refresh jobs
      } else {
        Alert.alert('Error', data.message);
      }
    } catch(err) {
      Alert.alert('Error', 'Network error');
    }
  };

  const handleCancelAssignment = async () => {
    if (!activeJob) return;
    try {
      const userStr = await AsyncStorage.getItem('user');
      const u = userStr ? JSON.parse(userStr) : null;
      const token = u?.token || (await AsyncStorage.getItem('token'));
      
      const res = await fetch(`${BASE_URL}/api/bookings/${activeJob.id}/cancel-assignment`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setActiveJob(null);
        fetchJobs();
      }
    } catch(err) {
      Alert.alert('Error', 'Failed to cancel assignment.');
    }
  };

  const handleComplete = () => {
    if (!activeJob) return;
    navigation.navigate('TreatmentReportForm', { bookingId: activeJob.id });
    setActiveJob(null); // Clear from dashboard once they go to the form
  };

  const handleAcceptTelehealth = async (consultId: string) => {
    try {
      const userStr = await AsyncStorage.getItem('user');
      const u = userStr ? JSON.parse(userStr) : null;
      const token = u?.token || (await AsyncStorage.getItem('token'));
      const res = await fetch(`${BASE_URL}/api/telehealth/${consultId}/accept`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setTelehealthList((prev) => prev.map((c) => (c.id === consultId ? data.consult : c)));
        Alert.alert('Consult Accepted', 'You can now start the video call with the patient.');
      } else {
        Alert.alert('Error', data.message || 'Could not accept request.');
      }
    } catch {
      Alert.alert('Network Error', 'Failed to accept telehealth request.');
    }
  };

  const handleStartTelehealthCall = async (consult: any) => {
    try {
      const userStr = await AsyncStorage.getItem('user');
      const u = userStr ? JSON.parse(userStr) : null;
      const token = u?.token || (await AsyncStorage.getItem('token'));
      const res = await fetch(`${BASE_URL}/api/telehealth/${consult.id}/start-call`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setTelehealthList((prev) => prev.map((c) => (c.id === consult.id ? data.consult : c)));
      }
      const roomUrl = `https://vdo.ninja/?room=${encodeURIComponent(consult.meetingRoom)}&wc`;
      await WebBrowser.openBrowserAsync(roomUrl);
    } catch {
      Alert.alert('Error', 'Could not launch video call room.');
    }
  };

  const handleCompleteTelehealth = async () => {
    if (!adviceModalConsult) return;
    if (!adviceText.trim()) {
      Alert.alert('Advice Required', 'Please provide clinical advice or details for the patient.');
      return;
    }
    try {
      const userStr = await AsyncStorage.getItem('user');
      const u = userStr ? JSON.parse(userStr) : null;
      const token = u?.token || (await AsyncStorage.getItem('token'));
      const res = await fetch(`${BASE_URL}/api/telehealth/${adviceModalConsult.id}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ advice: adviceText.trim(), nurseNotes: notesText.trim() }),
      });
      const data = await res.json();
      if (data.success) {
        setTelehealthList((prev) => prev.filter((c) => c.id !== adviceModalConsult.id));
        setAdviceModalConsult(null);
        setAdviceText('');
        setNotesText('');
        Alert.alert('Completed', 'Your clinical advice has been sent to the patient.');
      } else {
        Alert.alert('Error', data.message || 'Could not complete consultation.');
      }
    } catch {
      Alert.alert('Network Error', 'Failed to complete consultation.');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <TermsModal />
      {/* Floating Header similar to Patient Dashboard */}
      <View style={[styles.floatingHeader, { top: Math.max(insets.top, 20) }]}>
        <TouchableOpacity style={styles.menuButton} onPress={() => setSideMenuVisible(true)}>
          <Ionicons name="menu" size={28} color="#0f172a" />
        </TouchableOpacity>
        
        <View style={{ flex: 1 }} />

        <TouchableOpacity 
          onPress={() => setProfileMenuVisible(true)}
          style={styles.profileButton}
        >
          <Text style={styles.profileText}>
            {user?.name ? user.name.substring(0, 2).toUpperCase() : 'JD'}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={[styles.scrollView, { marginTop: 60 }]} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        <View style={styles.headerRow}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={styles.greeting}>Hi, {user?.name ? user.name.split(' ')[0] : 'Nurse'} 👋</Text>
            <Text style={styles.subGreeting}>Ready to save lives today?</Text>
            <TouchableOpacity
              onPress={() => setLocationPromptVisible(true)}
              style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}
            >
              <Ionicons name="location" size={14} color="#0f766e" style={{ marginRight: 4 }} />
              <Text style={{ fontSize: 12, color: '#0f766e', fontWeight: '700', flexShrink: 1 }} numberOfLines={1}>
                {user?.address || serviceAddress || 'Tap to set your service address & GPS'}
              </Text>
            </TouchableOpacity>
          </View>
          <View style={styles.statusToggle}>
            <Text style={[styles.statusText, isOnline ? styles.textOnline : styles.textOffline]}>
              {isOnline ? 'ONLINE' : 'OFFLINE'}
            </Text>
            <Switch
              trackColor={{ false: '#cbd5e1', true: '#5eead4' }}
              thumbColor={isOnline ? '#0f766e' : '#f8fafc'}
              ios_backgroundColor="#cbd5e1"
              onValueChange={handleToggleOnline}
              value={isOnline}
            />
          </View>
        </View>

        {user && user.isVerified === false && (
          <View style={{ backgroundColor: '#fef3c7', borderColor: '#fcd34d', borderWidth: 1, borderRadius: 14, padding: 12, marginBottom: 18 }}>
            <Text style={{ color: '#92400e', fontSize: 12, fontWeight: '700' }}>
              Account Verification Pending: Your GPS and address are saved for admin approval so you appear on the live patient map.
            </Text>
          </View>
        )}

        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Total Earnings</Text>
            <Text style={styles.statValue}>₹{earnings.toFixed(0)}</Text>
          </View>
          <TouchableOpacity style={styles.statBox} onPress={() => navigation.navigate('BookingHistory')}>
            <Text style={styles.statLabel}>Completed Visits</Text>
            <Text style={styles.statValue}>{completedCount}</Text>
          </TouchableOpacity>
        </View>

        {/* Map & Live Location */}
        <View style={locationSet ? styles.mapActive : styles.mapPlaceholder}>
          {locationSet && Platform.OS === 'web' && (
            <iframe 
              src="https://www.openstreetmap.org/export/embed.html?bbox=77.10%2C28.50%2C77.30%2C28.70&layer=mapnik"
              style={{ position: 'absolute', width: '100%', height: '100%', border: 'none' }}
            />
          )}
          {locationSet && Platform.OS !== 'web' && (
            nurseCoords ? (
              <MapView
                provider={PROVIDER_GOOGLE}
                style={{ flex: 1, width: '100%', height: '100%' }}
                showsUserLocation={true}
                region={{
                  latitude: nurseCoords.latitude,
                  longitude: nurseCoords.longitude,
                  latitudeDelta: 0.015,
                  longitudeDelta: 0.015,
                }}
              >
                <Marker coordinate={nurseCoords} title="Your Live Location" pinColor="teal" />
              </MapView>
            ) : (
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: '#64748b' }}>Fetching Live GPS...</Text>
              </View>
            )
          )}

          {!locationSet && (
            <>
              <Text style={styles.mapIcon}>📍</Text>
              <Text style={styles.mapText}>Location Not Set</Text>
              <Text style={styles.mapSubText}>Go online to broadcast your live location to patients</Text>
              <TouchableOpacity
                style={[styles.testBtn, { backgroundColor: '#0f766e' }]}
                onPress={() => captureAndSaveLocation({ goOnline: true })}
                disabled={savingLocation}
              >
                <Text style={styles.testBtnText}>{savingLocation ? 'Getting GPS...' : 'Go Online & Share GPS'}</Text>
              </TouchableOpacity>
            </>
          )}
          {locationSet && (
            <View style={styles.mapOverlayControls}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={styles.mapOverlayText}>Broadcasting...</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <TouchableOpacity style={[styles.testBtnOverlay, { marginRight: 8 }]} onPress={fetchJobs}>
                  <Text style={styles.testBtnText}>Refresh Jobs</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.fullScreenBtn} onPress={() => setIsMapFullScreen(true)}>
                  <Ionicons name="expand" size={20} color="#0f172a" />
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        {/* Active Job UI */}
        {activeJob && (
          <View style={[styles.alertCard, { borderColor: '#1d4ed8', backgroundColor: '#eff6ff' }]}>
            <View style={styles.alertHeader}>
              <Text style={[styles.alertTitle, { color: '#1d4ed8' }]}>🟢 Active Assignment</Text>
              <Text style={styles.alertDistance}>En Route</Text>
            </View>
            <View style={styles.jobDetails}>
              <Text style={styles.jobPatient}>Patient ID: {activeJob.patientId.substring(0, 8)}</Text>
              <Text style={styles.jobPrice}>Service: To be completed</Text>
              {activeJob.prescriptionUrl && (
                <TouchableOpacity onPress={() => Linking.openURL(activeJob.prescriptionUrl)} style={{marginTop: 8}}>
                   <Text style={{color: '#1d4ed8', fontWeight: '700'}}>📋 View Prescription Sheet</Text>
                </TouchableOpacity>
              )}
            </View>
            <View style={styles.alertActions}>
              <TouchableOpacity style={[styles.actionBtn, styles.declineBtn]} onPress={handleCancelAssignment}>
                <Text style={styles.declineBtnText}>Cancel Assignment</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.actionBtn, styles.acceptBtn, { backgroundColor: '#1d4ed8' }]} onPress={handleComplete}>
                <Text style={styles.acceptBtnText}>Complete & Report</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Incoming Jobs */}
        {!activeJob && availableJobs.map((job: any) => (
          <View style={[styles.alertCard, job.isEmergency && styles.emergencyAlertCard]} key={job.id}>
            <View style={styles.alertHeader}>
              <Text style={[styles.alertTitle, job.isEmergency && {color: '#ef4444'}]}>
                {job.isEmergency ? '🚨 EMERGENCY REQUEST!' : '🚨 New Request!'}
              </Text>
              <Text style={styles.alertDistance}>{job.distance.toFixed(1)} km away</Text>
            </View>
            
            <View style={styles.jobDetails}>
              <Text style={styles.jobService}>{job.service?.name}</Text>
              <Text style={[styles.jobPrice, job.isEmergency && {color: '#ef4444'}]}>Est. Earning: ₹{(job.totalAmount * 0.8).toFixed(2)}</Text>
              <Text style={styles.jobPatient}>Patient: {job.patient?.name}</Text>
              {job.prescriptionUrl && (
                <TouchableOpacity onPress={() => Linking.openURL(job.prescriptionUrl)} style={{marginTop: 8}}>
                   <Text style={{color: '#3b82f6', fontWeight: '700'}}>📋 View Prescription Sheet</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.alertActions}>
              <TouchableOpacity style={[styles.actionBtn, styles.declineBtn]} onPress={() => setAvailableJobs(availableJobs.filter(j => j.id !== job.id))}>
                <Text style={styles.declineBtnText}>Decline</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.actionBtn, styles.acceptBtn, job.isEmergency && {backgroundColor: '#ef4444'}]} onPress={() => handleAccept(job.id)}>
                <Text style={styles.acceptBtnText}>Accept Job</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}

        {!activeJob && availableJobs.length === 0 && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateIcon}>🩺</Text>
            <Text style={styles.emptyStateText}>
              {isOnline ? 'Waiting for incoming requests...' : 'Go online to receive requests'}
            </Text>
          </View>
        )}

        {/* Telehealth Video Consultation Queue */}
        <View style={{ marginTop: 28 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: '#0f172a' }}>Telehealth Consult Requests</Text>
            <TouchableOpacity onPress={loadNurseStatsAndTelehealth}>
              <Text style={{ color: '#0f766e', fontWeight: '700', fontSize: 13 }}>Refresh</Text>
            </TouchableOpacity>
          </View>

          {telehealthList.length === 0 ? (
            <View style={{ backgroundColor: '#fff', borderRadius: 16, padding: 20, borderWidth: 1, borderColor: '#e2e8f0', alignItems: 'center' }}>
              <Ionicons name="videocam-outline" size={28} color="#94a3b8" />
              <Text style={{ color: '#64748b', marginTop: 8, fontWeight: '600' }}>No pending telehealth requests right now.</Text>
            </View>
          ) : (
            telehealthList.map((c) => {
              const isMine = c.nurseId && user?.id && c.nurseId === user.id;
              return (
                <View key={c.id} style={[styles.alertCard, { borderColor: '#99f6e4', marginBottom: 14 }]}>
                  <View style={styles.alertHeader}>
                    <Text style={[styles.alertTitle, { color: '#0f766e', fontSize: 16 }]}>
                      📹 {c.patient?.name || 'Patient'}
                    </Text>
                    <Text style={styles.alertDistance}>{c.preferredDate} • {c.preferredSlot}</Text>
                  </View>
                  <Text style={{ fontSize: 14, color: '#334155', marginBottom: 10, lineHeight: 20 }}>{c.symptoms}</Text>
                  {c.prescriptionUrl && (
                    <TouchableOpacity onPress={() => Linking.openURL(c.prescriptionUrl)} style={{ marginBottom: 12 }}>
                      <Text style={{ color: '#1d4ed8', fontWeight: '700' }}>📋 View Patient Uploaded Document</Text>
                    </TouchableOpacity>
                  )}

                  {c.status === 'PENDING' && (
                    <TouchableOpacity style={[styles.actionBtn, styles.acceptBtn]} onPress={() => handleAcceptTelehealth(c.id)}>
                      <Text style={styles.acceptBtnText}>Accept Telehealth Request</Text>
                    </TouchableOpacity>
                  )}

                  {(c.status === 'ACCEPTED' || c.status === 'IN_CALL') && isMine && (
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <TouchableOpacity
                        style={[styles.actionBtn, styles.acceptBtn, { backgroundColor: '#1d4ed8', marginHorizontal: 0 }]}
                        onPress={() => handleStartTelehealthCall(c)}
                      >
                        <Text style={styles.acceptBtnText}>
                          {c.status === 'IN_CALL' ? 'Rejoin Video Call' : 'Start Video Call'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.actionBtn, styles.acceptBtn, { marginHorizontal: 0 }]}
                        onPress={() => setAdviceModalConsult(c)}
                      >
                        <Text style={styles.acceptBtnText}>Add Advice</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              );
            })
          )}
        </View>

      </ScrollView>

      <Modal visible={locationPromptVisible} transparent animationType="fade" onRequestClose={() => setLocationPromptVisible(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.65)', justifyContent: 'center', padding: 20 }}>
          <View style={{ backgroundColor: '#fff', borderRadius: 24, padding: 22 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#ccfbf1', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                <Ionicons name="location" size={22} color="#0f766e" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 18, fontWeight: '800', color: '#0f172a' }}>Share Location for Live Map</Text>
                <Text style={{ fontSize: 12, color: '#64748b' }}>Required so patients &amp; admins can see your area</Text>
              </View>
            </View>

            <Text style={{ fontSize: 13, fontWeight: '700', color: '#334155', marginTop: 8, marginBottom: 6 }}>
              Your Service Address / Area
            </Text>
            <TextInput
              style={{ backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 12, padding: 12, color: '#0f172a', marginBottom: 14 }}
              placeholder="e.g. Sector 17 Chandigarh or Kharar, Mohali"
              placeholderTextColor="#94a3b8"
              value={serviceAddress}
              onChangeText={setServiceAddress}
            />

            <TouchableOpacity
              style={{ backgroundColor: '#0f766e', paddingVertical: 14, borderRadius: 14, alignItems: 'center', marginBottom: 10 }}
              onPress={() => captureAndSaveLocation({ goOnline: true, addressOverride: serviceAddress })}
              disabled={savingLocation}
            >
              <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15 }}>
                {savingLocation ? 'Saving Location...' : 'Allow GPS & Go Live on Map'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={{ backgroundColor: '#f1f5f9', paddingVertical: 13, borderRadius: 14, alignItems: 'center', marginBottom: 8 }}
              onPress={() => captureAndSaveLocation({ goOnline: false, addressOverride: serviceAddress })}
              disabled={savingLocation}
            >
              <Text style={{ color: '#0f172a', fontWeight: '700', fontSize: 14 }}>
                Save GPS &amp; Address (Stay Offline)
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={{ paddingVertical: 8, alignItems: 'center' }}
              onPress={() => setLocationPromptVisible(false)}
            >
              <Text style={{ color: '#64748b', fontWeight: '600', fontSize: 13 }}>Not Now</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={Boolean(adviceModalConsult)} transparent animationType="fade" onRequestClose={() => setAdviceModalConsult(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.65)', justifyContent: 'center', padding: 20 }}>
          <View style={{ backgroundColor: '#fff', borderRadius: 20, padding: 20 }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: '#0f172a', marginBottom: 12 }}>
              Consultation Summary & Advice
            </Text>
            <TextInput
              style={{ backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, padding: 12, minHeight: 90, textAlignVertical: 'top', marginBottom: 10, color: '#0f172a' }}
              multiline
              placeholder="Clinical advice / care instructions for the patient *"
              placeholderTextColor="#64748b"
              value={adviceText}
              onChangeText={setAdviceText}
            />
            <TextInput
              style={{ backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, padding: 12, minHeight: 60, textAlignVertical: 'top', marginBottom: 16, color: '#0f172a' }}
              multiline
              placeholder="Additional notes (optional)"
              placeholderTextColor="#64748b"
              value={notesText}
              onChangeText={setNotesText}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                style={{ flex: 1, backgroundColor: '#f1f5f9', paddingVertical: 14, borderRadius: 12, alignItems: 'center' }}
                onPress={() => setAdviceModalConsult(null)}
              >
                <Text style={{ fontWeight: '700', color: '#475569' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ flex: 1, backgroundColor: '#0f766e', paddingVertical: 14, borderRadius: 12, alignItems: 'center' }}
                onPress={handleCompleteTelehealth}
              >
                <Text style={{ fontWeight: '700', color: '#fff' }}>Send & Complete</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <SideMenu 
        visible={isSideMenuVisible} 
        onClose={() => setSideMenuVisible(false)} 
        navigation={navigation} 
      />

      {isProfileMenuVisible && <ProfileMenu visible={true} onClose={() => setProfileMenuVisible(false)} navigation={navigation} user={user} />}

      {/* Full Screen Map Modal */}
      {isMapFullScreen && (
        <View style={styles.fullScreenMapContainer}>
          {Platform.OS === 'web' ? (
            <iframe 
              src="https://www.openstreetmap.org/export/embed.html?bbox=77.10%2C28.50%2C77.30%2C28.70&layer=mapnik"
              style={{ position: 'absolute', width: '100%', height: '100%', border: 'none' }}
            />
          ) : nurseCoords ? (
            <MapView
              provider={PROVIDER_GOOGLE}
              style={{ flex: 1, width: '100%', height: '100%' }}
              region={{
                latitude: nurseCoords.latitude,
                longitude: nurseCoords.longitude,
                latitudeDelta: 0.015,
                longitudeDelta: 0.015,
              }}
            >
              <Marker coordinate={nurseCoords} title="Your Live Location" pinColor="teal" />
            </MapView>
          ) : (
            <View style={{ flex: 1, backgroundColor: '#e2e8f0', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#64748b' }}>Fetching Live GPS...</Text>
            </View>
          )}
          <TouchableOpacity style={[styles.fullScreenBackBtn, { top: Math.max(insets.top, 20) }]} onPress={() => setIsMapFullScreen(false)}>
            <Ionicons name="arrow-back" size={28} color="#0f172a" />
          </TouchableOpacity>
        </View>
      )}

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  scrollView: { flex: 1 },
  scrollContent: { padding: 24, maxWidth: 600, width: '100%', alignSelf: 'center', paddingBottom: 60 },
  
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32, marginTop: 10 },
  greeting: { fontSize: 28, fontWeight: '900', color: '#0f172a', letterSpacing: -0.5 },
  subGreeting: { fontSize: 16, color: '#64748b', marginTop: 4, fontWeight: '500' },
  statusToggle: { alignItems: 'center' },
  statusText: { fontSize: 12, fontWeight: '800', marginBottom: 4 },
  textOnline: { color: '#0f766e' },
  textOffline: { color: '#94a3b8' },

  statsRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 24 },
  statBox: { flex: 1, backgroundColor: '#ffffff', borderRadius: 20, padding: 20, marginHorizontal: 6, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.04, shadowRadius: 10, elevation: 2 },
  statLabel: { fontSize: 13, color: '#64748b', fontWeight: '700', marginBottom: 8 },
  statValue: { fontSize: 28, fontWeight: '900', color: '#0f766e' },

  mapPlaceholder: { width: '100%', height: 250, backgroundColor: '#e2e8f0', borderRadius: 24, marginBottom: 24, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#cbd5e1', borderStyle: 'dashed' },
  mapActive: { width: '100%', height: 250, borderRadius: 24, marginBottom: 24, backgroundColor: '#e2e8f0' },
  mapIcon: { fontSize: 32, marginBottom: 8 },
  mapText: { color: '#475569', fontWeight: '700', fontSize: 16 },
  mapSubText: { color: '#64748b', fontSize: 14, marginTop: 4 },
  testBtn: { marginTop: 16, backgroundColor: '#334155', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12 },
  testBtnText: { color: '#fff', fontWeight: 'bold' },
  mapOverlayControls: { position: 'absolute', bottom: 16, left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.9)', padding: 12, borderRadius: 16, zIndex: 1000 },
  mapOverlayText: { color: '#0f766e', fontWeight: '800', fontSize: 14 },
  testBtnOverlay: { backgroundColor: '#0f172a', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  fullScreenBtn: { backgroundColor: '#ffffff', width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 3 },
  fullScreenMapContainer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 100, backgroundColor: '#000' },
  fullScreenBackBtn: { position: 'absolute', left: 20, width: 48, height: 48, backgroundColor: '#ffffff', borderRadius: 24, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 10, elevation: 5, zIndex: 101 },

  alertCard: { backgroundColor: '#ffffff', borderRadius: 24, padding: 24, shadowColor: '#ef4444', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.15, shadowRadius: 20, elevation: 8, borderWidth: 2, borderColor: '#fee2e2' },
  alertHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  alertTitle: { fontSize: 20, fontWeight: '900', color: '#ef4444' },
  alertDistance: { fontSize: 14, fontWeight: '700', color: '#64748b', backgroundColor: '#f1f5f9', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  jobDetails: { marginBottom: 24 },
  jobService: { fontSize: 24, fontWeight: '800', color: '#1e293b', marginBottom: 4 },
  jobPrice: { fontSize: 18, fontWeight: '700', color: '#0f766e', marginBottom: 8 },
  jobPatient: { fontSize: 15, color: '#475569', fontWeight: '500' },
  alertActions: { flexDirection: 'row', justifyContent: 'space-between' },
  actionBtn: { flex: 1, paddingVertical: 16, borderRadius: 16, alignItems: 'center', marginHorizontal: 6 },
  declineBtn: { backgroundColor: '#f1f5f9' },
  declineBtnText: { color: '#475569', fontWeight: 'bold', fontSize: 16 },
  acceptBtn: { backgroundColor: '#0f766e', shadowColor: '#0f766e', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
  acceptBtnText: { color: '#ffffff', fontWeight: 'bold', fontSize: 16 },

  emptyState: { alignItems: 'center', marginTop: 40 },
  emptyStateIcon: { fontSize: 48, marginBottom: 16, opacity: 0.5 },
  emptyStateText: { color: '#94a3b8', fontSize: 16, fontWeight: '600' },

  floatingHeader: {
    position: 'absolute',
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 10,
  },
  menuButton: {
    width: 48,
    height: 48,
    backgroundColor: '#ffffff',
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },
  profileButton: {
    width: 48,
    height: 48,
    backgroundColor: '#0f766e',
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0f766e',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 5,
  },
  profileText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 16,
  },
  emergencyAlertCard: {
    borderColor: '#ef4444',
    borderWidth: 2,
    backgroundColor: '#fef2f2',
  }
});
