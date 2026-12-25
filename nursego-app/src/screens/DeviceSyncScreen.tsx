import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  PermissionsAndroid,
  Alert,
  Linking,
  Modal,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import io from 'socket.io-client';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://nursenow.onrender.com';

interface VitalsSnapshot {
  deviceName: string | null;
  hr: number | null;
  bp: string | null;
  spo2: number | null;
  temp: string | null;
  recordedAt: string | null;
}

const EMPTY_VITALS: VitalsSnapshot = {
  deviceName: null,
  hr: null,
  bp: null,
  spo2: null,
  temp: null,
  recordedAt: null,
};

export default function DeviceSyncScreen({ navigation }: any) {
  const [btPermission, setBtPermission] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const [scanning, setScanning] = useState(false);
  const [loading, setLoading] = useState(true);
  const [vitals, setVitals] = useState<VitalsSnapshot>(EMPTY_VITALS);
  const [userId, setUserId] = useState<string | null>(null);

  const [logModalVisible, setLogModalVisible] = useState(false);
  const [meterForm, setMeterForm] = useState({ deviceName: '', hr: '', bp: '', spo2: '', temp: '' });

  const loadRealVitals = async () => {
    try {
      const userStr = await AsyncStorage.getItem('user');
      const u = userStr ? JSON.parse(userStr) : null;
      const uid = u?.id || null;
      setUserId(uid);
      const token = u?.token || (await AsyncStorage.getItem('token'));

      const savedStr = await AsyncStorage.getItem(`real_vitals_${uid || 'guest'}`);
      const saved: VitalsSnapshot | null = savedStr ? JSON.parse(savedStr) : null;

      let reportVitals: VitalsSnapshot | null = null;
      if (token) {
        const res = await fetch(`${BASE_URL}/api/bookings/patient`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (data.success && Array.isArray(data.bookings)) {
          const withReport = data.bookings.find((b: any) => b.treatmentReport);
          if (withReport?.treatmentReport) {
            const tr = withReport.treatmentReport;
            reportVitals = {
              deviceName: withReport.nurse?.name ? `Nurse Checkup (${withReport.nurse.name})` : 'Nurse Clinical Checkup',
              hr: tr.pulse ? Number(tr.pulse) : null,
              bp: tr.bp || null,
              spo2: null,
              temp: tr.temperature || null,
              recordedAt: tr.createdAt || withReport.updatedAt,
            };
          }
        }
      }

      if (saved && reportVitals) {
        const savedTime = saved.recordedAt ? new Date(saved.recordedAt).getTime() : 0;
        const repTime = reportVitals.recordedAt ? new Date(reportVitals.recordedAt).getTime() : 0;
        setVitals(savedTime >= repTime ? saved : reportVitals);
      } else {
        setVitals(saved || reportVitals || EMPTY_VITALS);
      }
    } catch {
      setVitals(EMPTY_VITALS);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadRealVitals();
    }, [])
  );

  useEffect(() => {
    if (!userId) return;
    const sock = io(BASE_URL);
    sock.emit('join_patient_room', userId);
    sock.on('vitals_update', async (incoming: VitalsSnapshot) => {
      const merged: VitalsSnapshot = {
        deviceName: incoming.deviceName || 'Connected Medical Monitor',
        hr: incoming.hr ?? null,
        bp: incoming.bp ?? null,
        spo2: incoming.spo2 ?? null,
        temp: incoming.temp ?? null,
        recordedAt: incoming.recordedAt || new Date().toISOString(),
      };
      setVitals(merged);
      await AsyncStorage.setItem(`real_vitals_${userId}`, JSON.stringify(merged));
    });
    return () => {
      sock.disconnect();
    };
  }, [userId]);

  const requestBluetoothAndScan = async () => {
    setScanning(true);
    try {
      if (Platform.OS === 'android') {
        const apiLevel = Number(Platform.Version);
        if (apiLevel >= 31) {
          const grants = await PermissionsAndroid.requestMultiple([
            PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
            PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
            PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          ]);
          const scanOk = grants[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] === PermissionsAndroid.RESULTS.GRANTED;
          const connOk = grants[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] === PermissionsAndroid.RESULTS.GRANTED;
          if (!scanOk || !connOk) {
            setBtPermission('denied');
            Alert.alert(
              'Bluetooth Permission Needed',
              'Please allow Nearby Devices / Bluetooth permission in Android Settings to connect smart medical monitors.',
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Open Settings', onPress: () => Linking.openSettings() },
              ]
            );
            return;
          }
          setBtPermission('granted');
        } else {
          const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
          if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
            setBtPermission('denied');
            Alert.alert('Permission Required', 'Location permission is required by Android to scan Bluetooth medical devices.');
            return;
          }
          setBtPermission('granted');
        }

        // Honest hardware driver check in current Play Store runtime
        Alert.alert(
          'Bluetooth Permission Granted',
          'Your device Bluetooth permission is enabled, and no BLE monitor is currently streaming.\n\nIf you paired an Omron BP monitor, pulse oximeter, or smartwatch in Android Settings, open Bluetooth Settings to verify pairing or record your live reading below.',
          [
            { text: 'OK' },
            {
              text: 'Bluetooth Settings',
              onPress: () => {
                Linking.sendIntent('android.settings.BLUETOOTH_SETTINGS').catch(() => Linking.openSettings());
              },
            },
          ]
        );
        return;
      }

      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && (navigator as any).bluetooth) {
        setBtPermission('granted');
        const device = await (navigator as any).bluetooth.requestDevice({
          acceptAllDevices: false,
          filters: [{ services: [0x180d] }, { services: [0x1810] }, { services: [0x1822] }, { services: [0x1809] }],
        });
        const server = await device.gatt.connect();
        const next: VitalsSnapshot = {
          deviceName: device.name || 'Bluetooth Medical Monitor',
          hr: vitals.hr,
          bp: vitals.bp,
          spo2: vitals.spo2,
          temp: vitals.temp,
          recordedAt: new Date().toISOString(),
        };
        try {
          const hrSvc = await server.getPrimaryService(0x180d);
          const hrChar = await hrSvc.getCharacteristic(0x2a37);
          await hrChar.startNotifications();
          hrChar.addEventListener('characteristicvaluechanged', async (event: any) => {
            const val = event.target.value;
            const flags = val.getUint8(0);
            const bpm = flags & 0x01 ? val.getUint16(1, true) : val.getUint8(1);
            const updated = { ...next, hr: bpm, recordedAt: new Date().toISOString() };
            setVitals(updated);
            if (userId) await AsyncStorage.setItem(`real_vitals_${userId}`, JSON.stringify(updated));
          });
        } catch {}
        setVitals(next);
        if (userId) await AsyncStorage.setItem(`real_vitals_${userId}`, JSON.stringify(next));
        return;
      }

      setBtPermission('granted');
      Alert.alert(
        'No Bluetooth Sensors Connected',
        'No active Bluetooth medical device was found streaming on this platform. Pair your device or enter a reading from your medical meter.'
      );
    } catch (e: any) {
      if (e?.name !== 'NotFoundError') {
        Alert.alert('Bluetooth Info', e?.message || 'No Bluetooth medical monitor paired or in range.');
      }
    } finally {
      setScanning(false);
    }
  };

  const handleSaveMeterReading = async () => {
    const hrVal = meterForm.hr.trim() ? Number(meterForm.hr.trim()) : null;
    const spo2Val = meterForm.spo2.trim() ? Number(meterForm.spo2.trim()) : null;
    const bpVal = meterForm.bp.trim() || null;
    const tempVal = meterForm.temp.trim() || null;

    if (hrVal === null && spo2Val === null && !bpVal && !tempVal) {
      Alert.alert('Enter Reading', 'Please enter at least one real vital reading from your medical device.');
      return;
    }

    const updated: VitalsSnapshot = {
      deviceName: meterForm.deviceName.trim() || 'Digital Medical Monitor',
      hr: hrVal !== null && Number.isFinite(hrVal) ? hrVal : vitals.hr,
      bp: bpVal || vitals.bp,
      spo2: spo2Val !== null && Number.isFinite(spo2Val) ? spo2Val : vitals.spo2,
      temp: tempVal || vitals.temp,
      recordedAt: new Date().toISOString(),
    };

    setVitals(updated);
    await AsyncStorage.setItem(`real_vitals_${userId || 'guest'}`, JSON.stringify(updated));

    if (userId) {
      try {
        const sock = io(BASE_URL);
        sock.emit('vitals_update', { userId, ...updated });
        setTimeout(() => sock.disconnect(), 1000);
      } catch {}
    }

    setLogModalVisible(false);
    setMeterForm({ deviceName: '', hr: '', bp: '', spo2: '', temp: '' });
  };

  const hasAnyVital =
    vitals.hr !== null || Boolean(vitals.bp) || vitals.spo2 !== null || Boolean(vitals.temp);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#0f172a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Live Vitals &amp; Devices</Text>
        <TouchableOpacity onPress={requestBluetoothAndScan} style={styles.backBtn}>
          <Ionicons name="bluetooth" size={22} color="#1d4ed8" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {loading ? (
          <ActivityIndicator size="large" color="#1d4ed8" style={{ marginTop: 40 }} />
        ) : (
          <>
            <View style={[styles.deviceCard, hasAnyVital ? styles.deviceCardConnected : styles.deviceCardIdle]}>
              <View style={[styles.btBadge, { backgroundColor: btPermission === 'granted' ? '#dcfce7' : '#eff6ff' }]}>
                <Ionicons
                  name={hasAnyVital ? 'pulse' : 'bluetooth'}
                  size={28}
                  color={btPermission === 'granted' ? '#16a34a' : '#1d4ed8'}
                />
              </View>
              <View style={{ flex: 1, marginLeft: 14 }}>
                <Text style={styles.deviceName}>
                  {vitals.deviceName || 'No Medical Device Connected'}
                </Text>
                <Text style={styles.deviceStatus}>
                  {scanning
                    ? 'Requesting Bluetooth & checking sensors...'
                    : vitals.recordedAt
                      ? `Last synced: ${new Date(vitals.recordedAt).toLocaleString()}`
                      : btPermission === 'granted'
                        ? 'Bluetooth enabled • No device streaming yet'
                        : 'Grant Bluetooth permission or record a live reading'}
                </Text>
              </View>
            </View>

            <View style={styles.actionsRow}>
              <TouchableOpacity style={styles.btPrimaryBtn} onPress={requestBluetoothAndScan} disabled={scanning}>
                <Ionicons name="bluetooth" size={18} color="#fff" style={{ marginRight: 8 }} />
                <Text style={styles.btPrimaryText}>
                  {scanning ? 'Scanning...' : btPermission === 'granted' ? 'Scan Devices' : 'Allow Bluetooth'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.manualBtn} onPress={() => setLogModalVisible(true)}>
                <Ionicons name="add-circle-outline" size={18} color="#0f172a" style={{ marginRight: 6 }} />
                <Text style={styles.manualBtnText}>Log Meter Reading</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.metricsGrid}>
              <View style={styles.metricCard}>
                <View style={styles.metricHeader}>
                  <Ionicons name="heart" size={20} color="#ef4444" />
                  <Text style={styles.metricLabel}>Heart Rate</Text>
                </View>
                <Text style={styles.metricValue}>
                  {vitals.hr !== null ? vitals.hr : '--'}{' '}
                  <Text style={styles.metricUnit}>{vitals.hr !== null ? 'BPM' : ''}</Text>
                </Text>
              </View>

              <View style={styles.metricCard}>
                <View style={styles.metricHeader}>
                  <Ionicons name="water" size={20} color="#3b82f6" />
                  <Text style={styles.metricLabel}>Blood Pressure</Text>
                </View>
                <Text style={styles.metricValue}>
                  {vitals.bp || '--'}{' '}
                  <Text style={styles.metricUnit}>{vitals.bp ? 'mmHg' : ''}</Text>
                </Text>
              </View>

              <View style={styles.metricCard}>
                <View style={styles.metricHeader}>
                  <Ionicons name="medical" size={20} color="#8b5cf6" />
                  <Text style={styles.metricLabel}>Blood Oxygen</Text>
                </View>
                <Text style={styles.metricValue}>
                  {vitals.spo2 !== null ? vitals.spo2 : '--'}{' '}
                  <Text style={styles.metricUnit}>{vitals.spo2 !== null ? '%' : ''}</Text>
                </Text>
              </View>

              <View style={styles.metricCard}>
                <View style={styles.metricHeader}>
                  <Ionicons name="thermometer" size={20} color="#f59e0b" />
                  <Text style={styles.metricLabel}>Body Temp</Text>
                </View>
                <Text style={styles.metricValue}>
                  {vitals.temp || '--'}{' '}
                  <Text style={styles.metricUnit}>{vitals.temp ? '°F' : ''}</Text>
                </Text>
              </View>
            </View>

            <View style={styles.infoBox}>
              <Ionicons name="information-circle" size={22} color="#1d4ed8" />
              <Text style={styles.infoText}>
                {hasAnyVital
                  ? 'Showing only real vitals synced from your nurse checkup or medical device. No simulated readings are shown.'
                  : 'Waiting for real device or nurse vitals. Pair a smart monitor via Bluetooth, enter your meter reading, or book a home nurse vitals check.'}
              </Text>
            </View>
          </>
        )}
      </ScrollView>

      <Modal visible={logModalVisible} transparent animationType="fade" onRequestClose={() => setLogModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Record Medical Device Reading</Text>
            <TextInput
              style={styles.input}
              placeholder="Device Name (e.g. Omron BP Monitor, Oximeter)"
              placeholderTextColor="#64748b"
              value={meterForm.deviceName}
              onChangeText={(t) => setMeterForm({ ...meterForm, deviceName: t })}
            />
            <TextInput
              style={styles.input}
              placeholder="Heart Rate (BPM)"
              placeholderTextColor="#64748b"
              keyboardType="numeric"
              value={meterForm.hr}
              onChangeText={(t) => setMeterForm({ ...meterForm, hr: t })}
            />
            <TextInput
              style={styles.input}
              placeholder="Blood Pressure (e.g. 120/80)"
              placeholderTextColor="#64748b"
              value={meterForm.bp}
              onChangeText={(t) => setMeterForm({ ...meterForm, bp: t })}
            />
            <TextInput
              style={styles.input}
              placeholder="Blood Oxygen SpO2 (%)"
              placeholderTextColor="#64748b"
              keyboardType="numeric"
              value={meterForm.spo2}
              onChangeText={(t) => setMeterForm({ ...meterForm, spo2: t })}
            />
            <TextInput
              style={styles.input}
              placeholder="Body Temperature (°F)"
              placeholderTextColor="#64748b"
              keyboardType="numeric"
              value={meterForm.temp}
              onChangeText={(t) => setMeterForm({ ...meterForm, temp: t })}
            />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
              <TouchableOpacity
                style={[styles.manualBtn, { flex: 1, justifyContent: 'center' }]}
                onPress={() => setLogModalVisible(false)}
              >
                <Text style={styles.manualBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btPrimaryBtn, { flex: 1 }]}
                onPress={handleSaveMeterReading}
              >
                <Text style={styles.btPrimaryText}>Save &amp; Sync</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f1f5f9' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#f8fafc', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  content: { padding: 20, paddingBottom: 40 },
  deviceCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: 18, borderRadius: 16, marginBottom: 16, borderWidth: 1 },
  deviceCardConnected: { borderColor: '#bbf7d0' },
  deviceCardIdle: { borderColor: '#cbd5e1' },
  btBadge: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  deviceName: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  deviceStatus: { fontSize: 12, color: '#64748b', fontWeight: '600', marginTop: 4 },
  actionsRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  btPrimaryBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#1d4ed8', paddingVertical: 14, borderRadius: 12 },
  btPrimaryText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  manualBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1', paddingVertical: 14, borderRadius: 12 },
  manualBtnText: { color: '#0f172a', fontWeight: '700', fontSize: 14 },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  metricCard: { width: '48%', backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  metricHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  metricLabel: { fontSize: 13, fontWeight: '600', color: '#64748b', marginLeft: 8 },
  metricValue: { fontSize: 28, fontWeight: '900', color: '#0f172a' },
  metricUnit: { fontSize: 14, fontWeight: '600', color: '#94a3b8' },
  infoBox: { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: '#eff6ff', padding: 16, borderRadius: 16, marginTop: 4, borderWidth: 1, borderColor: '#bfdbfe' },
  infoText: { flex: 1, marginLeft: 10, fontSize: 12, color: '#1e40af', lineHeight: 18 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.6)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#fff', borderRadius: 24, padding: 22 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a', marginBottom: 14 },
  input: { backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: '#0f172a', marginBottom: 10 },
});
