import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Platform,
  Modal,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as DocumentPicker from 'expo-document-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://nursenow.onrender.com';

export default function CheckoutScreen({ route, navigation }: any) {
  const {
    serviceName = 'IV Injection',
    basePrice = 699,
    distance = 3.2,
    patientLat = null,
    patientLng = null,
    address: initialAddress = null,
    scheduledDate = null,
    scheduledTime = null,
  } = route.params || {};

  const distanceRate = 12;
  const chargeableDistance = Math.max(0, distance - 4);
  const distanceCost = chargeableDistance * distanceRate;
  const subtotal = basePrice + distanceCost;
  const gst = subtotal * 0.18;

  const [tipAmount, setTipAmount] = useState<number>(0);
  const [prescription, setPrescription] = useState<any>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isEmergency, setIsEmergency] = useState(false);

  const [savedAddresses, setSavedAddresses] = useState<any[]>([]);
  const [selectedAddress, setSelectedAddress] = useState<string>(initialAddress || '');
  const [selectedLat, setSelectedLat] = useState<number | null>(patientLat);
  const [selectedLng, setSelectedLng] = useState<number | null>(patientLng);
  const [addressModalVisible, setAddressModalVisible] = useState(false);
  const [newAddressForm, setNewAddressForm] = useState({ label: 'Home', addressLine: initialAddress || '', landmark: '' });

  const emergencySurcharge = isEmergency ? 300 : 0;
  const total = subtotal + gst + tipAmount + emergencySurcharge;

  useEffect(() => {
    const loadAddresses = async () => {
      try {
        const userStr = await AsyncStorage.getItem('user');
        const u = userStr ? JSON.parse(userStr) : null;
        const token = u?.token || (await AsyncStorage.getItem('token'));
        if (!token) return;
        const res = await fetch(`${BASE_URL}/api/addresses`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (data.success && Array.isArray(data.addresses)) {
          setSavedAddresses(data.addresses);
          if (!selectedAddress && data.addresses.length > 0) {
            setSelectedAddress(data.addresses[0].addressLine);
            if (typeof data.addresses[0].latitude === 'number') setSelectedLat(data.addresses[0].latitude);
            if (typeof data.addresses[0].longitude === 'number') setSelectedLng(data.addresses[0].longitude);
          }
        }
      } catch {}
    };
    loadAddresses();
  }, []);

  const handleSaveNewAddress = async () => {
    if (!newAddressForm.addressLine.trim()) {
      Alert.alert('Enter Address', 'Please enter your complete house/street address.');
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
          label: newAddressForm.label || 'Home',
          addressLine: newAddressForm.addressLine.trim(),
          landmark: newAddressForm.landmark.trim() || null,
          latitude: selectedLat,
          longitude: selectedLng,
        }),
      });
      const data = await res.json();
      if (data.success && data.address) {
        setSavedAddresses((prev) => [data.address, ...prev]);
        setSelectedAddress(data.address.addressLine);
        setAddressModalVisible(false);
        Alert.alert('Address Saved', `"${data.address.label}" has been saved for future bookings.`);
      }
    } catch {
      Alert.alert('Error', 'Could not save address.');
    }
  };

  const handleUploadPrescription = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['image/*', 'application/pdf'],
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setPrescription(result.assets[0]);
      }
    } catch (err) {
      console.error('Error picking document', err);
      Alert.alert('Error', 'Could not pick document');
    }
  };

  const handleContinueToPayment = async () => {
    if (!selectedAddress.trim()) {
      Alert.alert('Visit Address Required', 'Please enter or select your visit address before booking.');
      return;
    }

    let prescriptionUrl = null;
    if (prescription) {
      setIsUploading(true);
      try {
        const formData = new FormData();
        formData.append('prescription', {
          uri: Platform.OS === 'ios' ? prescription.uri.replace('file://', '') : prescription.uri,
          type: prescription.mimeType || 'image/jpeg',
          name: prescription.name || 'prescription.jpg',
        } as any);

        const res = await fetch(`${BASE_URL}/api/upload`, {
          method: 'POST',
          body: formData,
        });

        const data = await res.json();
        if (data.success) {
          prescriptionUrl = data.url;
        } else {
          Alert.alert('Upload Failed', 'Could not upload prescription.');
          setIsUploading(false);
          return;
        }
      } catch (err) {
        console.error(err);
        Alert.alert('Upload Error', 'Failed to upload prescription to server.');
        setIsUploading(false);
        return;
      }
      setIsUploading(false);
    }

    navigation.navigate('Payment', {
      total,
      serviceName,
      prescriptionUrl,
      isEmergency,
      patientLat: selectedLat,
      patientLng: selectedLng,
      address: selectedAddress.trim(),
      scheduledDate,
      scheduledTime,
    });
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#0f172a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Review & Pay</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* Verified Nurse Dispatch Info */}
        <View style={styles.nurseCard}>
          <View style={styles.nurseHeader}>
            <View style={styles.nurseIconCircle}>
              <Ionicons name="shield-checkmark" size={26} color="#1d4ed8" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.nurseName}>Verified Nurse Assignment</Text>
              <Text style={styles.nurseRating}>
                Nearest INC-verified nurse will accept & share live GPS after booking
              </Text>
              {scheduledDate && scheduledTime ? (
                <Text style={styles.schedulePill}>
                  Scheduled: {scheduledDate} at {scheduledTime}
                </Text>
              ) : null}
            </View>
          </View>
        </View>

        {/* Visit Address & Saved Addresses */}
        <View style={styles.card}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <Text style={[styles.cardTitle, { marginBottom: 0 }]}>Visit Address</Text>
            <TouchableOpacity onPress={() => { setNewAddressForm({ ...newAddressForm, addressLine: selectedAddress }); setAddressModalVisible(true); }}>
              <Text style={{ color: '#1d4ed8', fontWeight: '700', fontSize: 13 }}>+ Save New Address</Text>
            </TouchableOpacity>
          </View>

          {savedAddresses.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
              {savedAddresses.map((addr) => {
                const active = selectedAddress === addr.addressLine;
                return (
                  <TouchableOpacity
                    key={addr.id}
                    style={[styles.addrChip, active && styles.addrChipActive]}
                    onPress={() => {
                      setSelectedAddress(addr.addressLine);
                      if (typeof addr.latitude === 'number') setSelectedLat(addr.latitude);
                      if (typeof addr.longitude === 'number') setSelectedLng(addr.longitude);
                    }}
                  >
                    <Ionicons name="location" size={14} color={active ? '#fff' : '#1d4ed8'} />
                    <Text style={[styles.addrChipText, active && { color: '#fff' }]}>{addr.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          <TextInput
            style={styles.addressInput}
            placeholder="House No, Street, Sector, City *"
            placeholderTextColor="#94a3b8"
            value={selectedAddress}
            onChangeText={setSelectedAddress}
            multiline
          />
        </View>

        {/* Bill Breakdown Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Bill Summary</Text>

          <View style={styles.row}>
            <Text style={styles.itemText}>{serviceName} (Base)</Text>
            <Text style={styles.priceText}>₹{basePrice.toFixed(2)}</Text>
          </View>

          <View style={styles.row}>
            <Text style={styles.itemText}>Travel Fee ({distance.toFixed(1)} km)</Text>
            <Text style={styles.priceText}>₹{distanceCost.toFixed(2)}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <Text style={styles.itemText}>Taxes (18% GST)</Text>
            <Text style={styles.priceText}>₹{gst.toFixed(2)}</Text>
          </View>

          <View style={[styles.divider, styles.thickDivider]} />

          <View style={styles.row}>
            <Text style={styles.totalText}>Subtotal</Text>
            <Text style={styles.totalPrice}>₹{(subtotal + gst).toFixed(2)}</Text>
          </View>
        </View>

        {/* Emergency Toggle */}
        <View style={[styles.card, isEmergency && styles.emergencyCard]}>
          <View style={styles.emergencyHeader}>
            <Ionicons name="alert-circle" size={24} color={isEmergency ? '#ef4444' : '#64748b'} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={[styles.emergencyTitle, isEmergency && { color: '#ef4444' }]}>Priority / Urgent Request</Text>
              <Text style={styles.emergencySub}>Priority dispatch to nearby nurses (+₹300)</Text>
            </View>
            <TouchableOpacity
              style={[styles.toggleBtn, isEmergency && styles.toggleBtnActive]}
              onPress={() => setIsEmergency(!isEmergency)}
            >
              <View style={[styles.toggleDot, isEmergency && styles.toggleDotActive]} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Prescription Upload Section */}
        <Text style={styles.sectionTitle}>Prescription Sheet (Optional)</Text>
        <TouchableOpacity style={styles.uploadCard} onPress={handleUploadPrescription} activeOpacity={0.8}>
          <Ionicons name="document-attach-outline" size={32} color="#3b82f6" style={{ marginBottom: 8 }} />
          {prescription ? (
            <View style={{ alignItems: 'center' }}>
              <Text style={styles.uploadTitle}>Prescription Attached</Text>
              <Text style={styles.uploadSubtitle}>{prescription.name}</Text>
              <Text style={styles.reselectText}>Tap to change</Text>
            </View>
          ) : (
            <View style={{ alignItems: 'center' }}>
              <Text style={styles.uploadTitle}>Upload Prescription</Text>
              <Text style={styles.uploadSubtitle}>Upload your doctor's sheet to verify injection and dosage.</Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Tip Section */}
        <Text style={styles.sectionTitle}>Add a Tip for Your Nurse (Optional)</Text>
        <View style={styles.tipRow}>
          {[0, 20, 50, 100].map((amount) => (
            <TouchableOpacity
              key={amount}
              style={[styles.tipBtn, tipAmount === amount && styles.tipBtnActive]}
              onPress={() => setTipAmount(amount)}
            >
              <Text style={[styles.tipText, tipAmount === amount && styles.tipTextActive]}>
                {amount === 0 ? 'None' : `₹${amount}`}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <View>
          <Text style={styles.footerTotalLabel}>Total Pay</Text>
          <Text style={styles.footerTotalPrice}>₹{total.toFixed(2)}</Text>
        </View>
        <TouchableOpacity onPress={handleContinueToPayment} activeOpacity={0.8} disabled={isUploading}>
          <LinearGradient colors={['#3b82f6', '#1d4ed8']} style={styles.payBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
            {isUploading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Text style={styles.payBtnText}>Confirm Booking</Text>
                <Ionicons name="chevron-forward" size={20} color="#fff" />
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </View>

      {/* Save Address Modal */}
      <Modal visible={addressModalVisible} transparent animationType="fade" onRequestClose={() => setAddressModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: '#0f172a' }}>Save Visit Address</Text>
              <TouchableOpacity onPress={() => setAddressModalVisible(false)}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              {['Home', 'Work', 'Parents'].map((lbl) => (
                <TouchableOpacity
                  key={lbl}
                  onPress={() => setNewAddressForm({ ...newAddressForm, label: lbl })}
                  style={[styles.addrChip, newAddressForm.label === lbl && styles.addrChipActive]}
                >
                  <Text style={[styles.addrChipText, newAddressForm.label === lbl && { color: '#fff' }]}>{lbl}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={[styles.addressInput, { marginBottom: 10 }]}
              placeholder="House No, Street, Sector, City *"
              placeholderTextColor="#64748b"
              value={newAddressForm.addressLine}
              onChangeText={(t) => setNewAddressForm({ ...newAddressForm, addressLine: t })}
            />
            <TextInput
              style={[styles.addressInput, { marginBottom: 16 }]}
              placeholder="Landmark (Optional)"
              placeholderTextColor="#64748b"
              value={newAddressForm.landmark}
              onChangeText={(t) => setNewAddressForm({ ...newAddressForm, landmark: t })}
            />
            <TouchableOpacity
              style={{ backgroundColor: '#1d4ed8', paddingVertical: 14, borderRadius: 12, alignItems: 'center' }}
              onPress={handleSaveNewAddress}
            >
              <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15 }}>Save & Use Address</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingVertical: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  backBtn: { padding: 8, marginLeft: -8 },
  headerTitle: { fontSize: 20, fontWeight: '800', color: '#0f172a' },
  scrollView: { flex: 1 },
  scrollContent: { padding: 24, paddingBottom: 100, maxWidth: 600, width: '100%', alignSelf: 'center' },
  nurseCard: { backgroundColor: '#1d4ed8', borderRadius: 20, padding: 20, marginBottom: 24, shadowColor: '#1d4ed8', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.25, shadowRadius: 12, elevation: 6 },
  nurseHeader: { flexDirection: 'row', alignItems: 'center' },
  nurseIconCircle: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#eff6ff', alignItems: 'center', justifyContent: 'center', marginRight: 14 },
  nurseName: { fontSize: 18, fontWeight: '800', color: '#fff', marginBottom: 4 },
  nurseRating: { fontSize: 13, color: '#dbeafe', fontWeight: '500', lineHeight: 18 },
  schedulePill: { marginTop: 6, color: '#fef3c7', fontSize: 12, fontWeight: '700' },
  card: { backgroundColor: '#fff', borderRadius: 24, padding: 20, marginBottom: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.05, shadowRadius: 20, elevation: 4 },
  cardTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a', marginBottom: 16 },
  addrChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#eff6ff', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, marginRight: 8, borderWidth: 1, borderColor: '#bfdbfe' },
  addrChipActive: { backgroundColor: '#1d4ed8', borderColor: '#1d4ed8' },
  addrChipText: { marginLeft: 6, fontSize: 13, fontWeight: '700', color: '#1d4ed8' },
  addressInput: { backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, padding: 12, fontSize: 14, color: '#0f172a' },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  itemText: { fontSize: 15, color: '#64748b', fontWeight: '500' },
  priceText: { fontSize: 15, color: '#334155', fontWeight: '700' },
  divider: { height: 1, backgroundColor: '#f1f5f9', marginVertical: 12 },
  thickDivider: { height: 2, backgroundColor: '#e2e8f0', borderStyle: 'dashed' },
  totalText: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  totalPrice: { fontSize: 22, fontWeight: '900', color: '#1d4ed8' },
  tipRow: { flexDirection: 'row', gap: 12, marginBottom: 32, marginTop: 8 },
  tipBtn: { flex: 1, paddingVertical: 14, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0', alignItems: 'center' },
  tipBtnActive: { backgroundColor: '#eff6ff', borderColor: '#1d4ed8', borderWidth: 2 },
  tipText: { fontWeight: '700', color: '#64748b' },
  tipTextActive: { color: '#1d4ed8', fontWeight: '900' },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#334155', marginBottom: 12, marginTop: 8 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', paddingHorizontal: 24, paddingVertical: 20, borderTopWidth: 1, borderTopColor: '#f1f5f9', shadowColor: '#000', shadowOffset: { width: 0, height: -10 }, shadowOpacity: 0.05, shadowRadius: 20, elevation: 10 },
  footerTotalLabel: { fontSize: 13, color: '#64748b', fontWeight: '700', textTransform: 'uppercase' },
  footerTotalPrice: { fontSize: 24, fontWeight: '900', color: '#0f172a' },
  payBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 16, borderRadius: 16 },
  payBtnText: { color: '#fff', fontWeight: '800', fontSize: 16, marginRight: 8 },
  uploadCard: { backgroundColor: '#eff6ff', borderWidth: 2, borderColor: '#bfdbfe', borderStyle: 'dashed', borderRadius: 20, padding: 24, marginBottom: 24, alignItems: 'center', justifyContent: 'center' },
  uploadTitle: { fontSize: 16, fontWeight: '700', color: '#1e3a8a', marginBottom: 4 },
  uploadSubtitle: { fontSize: 13, color: '#3b82f6', textAlign: 'center', paddingHorizontal: 20 },
  reselectText: { fontSize: 12, color: '#64748b', marginTop: 8, textDecorationLine: 'underline' },
  emergencyCard: { borderColor: '#fca5a5', backgroundColor: '#fef2f2', borderWidth: 1 },
  emergencyHeader: { flexDirection: 'row', alignItems: 'center' },
  emergencyTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  emergencySub: { fontSize: 13, color: '#64748b', marginTop: 2 },
  toggleBtn: { width: 48, height: 28, borderRadius: 14, backgroundColor: '#cbd5e1', padding: 2, justifyContent: 'center' },
  toggleBtnActive: { backgroundColor: '#ef4444' },
  toggleDot: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff' },
  toggleDotActive: { transform: [{ translateX: 20 }] },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.6)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#fff', borderRadius: 20, padding: 20 },
});
