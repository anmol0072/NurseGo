import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  Platform,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useFocusEffect } from '@react-navigation/native';
import { CalendarModal, WheelTimeModal, formatDisplayDate } from '../components/DateTimePickers';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://nursenow.onrender.com';

export default function BookingHistoryScreen({ navigation }: any) {
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [userRole, setUserRole] = useState('PATIENT');

  const [rebookModalVisible, setRebookModalVisible] = useState(false);
  const [selectedService, setSelectedService] = useState<{ name: string; basePrice: number }>({
    name: '',
    basePrice: 400,
  });
  const [rebookDate, setRebookDate] = useState<Date>(new Date());
  const [rebookTime, setRebookTime] = useState('10:00 AM');
  const [showCalendar, setShowCalendar] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);

  const loadBookings = async () => {
    try {
      const userStr = await AsyncStorage.getItem('user');
      const u = userStr ? JSON.parse(userStr) : null;
      const token = u?.token || (await AsyncStorage.getItem('token'));
      const role = u?.role || 'PATIENT';
      setUserRole(role);

      if (!token) {
        setBookings([]);
        return;
      }

      const endpoint = role === 'NURSE' ? '/api/bookings/nurse' : '/api/bookings/patient';
      const res = await fetch(`${BASE_URL}${endpoint}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.bookings)) {
        setBookings(data.bookings);
      } else {
        setBookings([]);
      }
    } catch (e) {
      console.error('Load bookings error:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadBookings();
    }, [])
  );

  const isNurse = userRole === 'NURSE';
  const primaryColor = isNurse ? '#14b8a6' : '#1d4ed8';
  const secondaryColor = isNurse ? '#0f766e' : '#2563eb';
  const avatarBg = isNurse ? '#0d9488' : '#3b82f6';

  const openRebookModal = (item: any) => {
    setSelectedService({
      name: item.service?.name || 'Home Nursing Care',
      basePrice: item.service?.basePrice || item.totalAmount || 400,
    });
    setRebookDate(new Date());
    setRebookTime('10:00 AM');
    setRebookModalVisible(true);
  };

  const confirmRebook = () => {
    setRebookModalVisible(false);
    navigation.navigate('FindingNurse', {
      serviceName: selectedService.name,
      basePrice: selectedService.basePrice,
      distance: 2.5,
      scheduledDate: formatDisplayDate(rebookDate),
      scheduledTime: rebookTime,
    });
  };

  const handleDownloadReceipt = async (item: any) => {
    try {
      const created = new Date(item.createdAt);
      const dateStr = item.scheduledDate || created.toLocaleDateString();
      const timeStr = item.scheduledTime || created.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const serviceName = item.service?.name || 'Healthcare Service';
      const personName = isNurse ? item.patient?.name || 'Patient' : item.nurse?.name || 'Assigned Nurse';

      const htmlContent = `
        <html>
          <head>
            <style>
              body { font-family: 'Helvetica', sans-serif; padding: 40px; color: #333; }
              .header { text-align: center; border-bottom: 2px solid #eee; padding-bottom: 20px; margin-bottom: 30px; }
              .title { font-size: 28px; font-weight: bold; color: ${primaryColor}; margin: 0; }
              .subtitle { font-size: 16px; color: #666; margin-top: 5px; }
              .row { display: flex; justify-content: space-between; margin-bottom: 15px; border-bottom: 1px solid #f9f9f9; padding-bottom: 10px; }
              .label { font-weight: bold; color: #555; }
              .value { color: #111; }
              .total { font-size: 22px; font-weight: bold; color: ${primaryColor}; text-align: right; margin-top: 30px; }
              .footer { text-align: center; margin-top: 50px; font-size: 12px; color: #aaa; }
            </style>
          </head>
          <body>
            <div class="header">
              <h1 class="title">NurseGo Receipt</h1>
              <p class="subtitle">Booking ID: ${item.id.substring(0, 8).toUpperCase()}</p>
            </div>
            <div class="row"><span class="label">Date:</span><span class="value">${dateStr}</span></div>
            <div class="row"><span class="label">Time:</span><span class="value">${timeStr}</span></div>
            <div class="row"><span class="label">Service:</span><span class="value">${serviceName}</span></div>
            <div class="row"><span class="label">${isNurse ? 'Patient:' : 'Nurse:'}</span><span class="value">${personName}</span></div>
            <div class="row"><span class="label">Payment Method:</span><span class="value">${item.paymentMethod || 'UPI'}</span></div>
            <div class="row"><span class="label">Status:</span><span class="value" style="color: green;">${item.status}</span></div>
            <div class="total">Total Amount: ₹${Number(item.totalAmount || 0).toFixed(2)}</div>
            <div class="footer">Thank you for choosing NurseGo Healthcare Company.</div>
          </body>
        </html>
      `;

      if (Platform.OS === 'web') {
        await Print.printAsync({ html: htmlContent });
      } else {
        const { uri } = await Print.printToFileAsync({ html: htmlContent });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri);
        } else {
          Alert.alert('Success', 'Receipt PDF generated.');
        }
      }
    } catch (error) {
      console.error('Error generating PDF:', error);
      Alert.alert('Error', 'Failed to generate receipt PDF.');
    }
  };

  const renderBooking = ({ item }: { item: any }) => {
    const created = new Date(item.createdAt);
    const dateStr = item.scheduledDate || created.toLocaleDateString();
    const timeStr = item.scheduledTime || created.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const serviceName = item.service?.name || 'Home Healthcare Service';
    const counterPartyName = isNurse
      ? item.patient?.name || 'Patient'
      : item.nurse?.name || (item.status === 'PENDING' ? 'Assigning Verified Nurse...' : 'Assigned Nurse');
    const isActive = item.status === 'PENDING' || item.status === 'ACCEPTED';

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={{ flex: 1, marginRight: 8 }}>
            <Text style={styles.dateText}>
              {dateStr} at {timeStr}
            </Text>
            <Text style={styles.serviceText}>{serviceName}</Text>
            {item.address ? <Text style={styles.addressSub} numberOfLines={1}>{item.address}</Text> : null}
          </View>
          <View style={styles.priceContainer}>
            <Text style={[styles.priceText, { color: primaryColor }]}>₹{Number(item.totalAmount || 0).toFixed(0)}</Text>
            <Text
              style={[
                styles.statusText,
                item.status === 'PENDING' && { backgroundColor: '#fef3c7', color: '#b45309' },
                item.status === 'ACCEPTED' && { backgroundColor: '#dbeafe', color: '#1d4ed8' },
                item.status === 'CANCELLED' && { backgroundColor: '#fee2e2', color: '#dc2626' },
              ]}
            >
              {item.status}
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.nurseInfo}>
          <View style={[styles.avatar, { backgroundColor: avatarBg }]}>
            <Text style={styles.avatarText}>{counterPartyName.charAt(0).toUpperCase()}</Text>
          </View>
          <View>
            <Text style={styles.nurseLabel}>{isNurse ? 'Patient:' : 'Nurse:'}</Text>
            <Text style={styles.nurseName}>{counterPartyName}</Text>
          </View>
        </View>

        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.viewReceiptBtn} onPress={() => handleDownloadReceipt(item)}>
            <Ionicons name="download-outline" size={16} color={secondaryColor} />
            <Text style={[styles.viewReceiptText, { color: secondaryColor }]}>Download PDF Receipt</Text>
          </TouchableOpacity>
          {!isNurse && isActive ? (
            <TouchableOpacity
              style={[styles.rebookBtn, { backgroundColor: '#1d4ed8' }]}
              onPress={() => navigation.navigate('Tracking', { bookingId: item.id })}
            >
              <Text style={styles.rebookText}>Track Live</Text>
            </TouchableOpacity>
          ) : !isNurse ? (
            <TouchableOpacity style={styles.rebookBtn} onPress={() => openRebookModal(item)}>
              <Text style={styles.rebookText}>Rebook</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: Math.max(50, 20), backgroundColor: primaryColor }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#ffffff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Bookings</Text>
        <View style={{ width: 24 }} />
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={primaryColor} />
          <Text style={styles.emptySub}>Loading your real bookings...</Text>
        </View>
      ) : (
        <FlatList
          data={bookings}
          keyExtractor={(item) => item.id}
          renderItem={renderBooking}
          contentContainerStyle={[styles.listContent, bookings.length === 0 && { flex: 1 }]}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadBookings(); }} />}
          ListEmptyComponent={
            <View style={styles.centerBox}>
              <Ionicons name="calendar-outline" size={64} color="#cbd5e1" />
              <Text style={styles.emptyTitle}>No Bookings Yet</Text>
              <Text style={styles.emptySub}>
                {isNurse
                  ? 'Accepted and completed visits will appear here.'
                  : 'Your real home nursing bookings and PDF receipts will appear here once you book a service.'}
              </Text>
            </View>
          }
        />
      )}

      {/* Rebook Modal with Calendar & Alarm Wheel Pickers */}
      <Modal visible={rebookModalVisible} animationType="fade" transparent onRequestClose={() => setRebookModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Rebook Service</Text>
              <TouchableOpacity onPress={() => setRebookModalVisible(false)}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>

            <Text style={[styles.modalSub, { color: primaryColor }]}>{selectedService.name}</Text>

            <Text style={styles.inputLabel}>Select Date</Text>
            <TouchableOpacity style={styles.pickerTrigger} onPress={() => setShowCalendar(true)}>
              <Ionicons name="calendar-outline" size={20} color={primaryColor} />
              <Text style={styles.pickerTriggerText}>{formatDisplayDate(rebookDate)}</Text>
              <Ionicons name="chevron-down" size={18} color="#64748b" />
            </TouchableOpacity>

            <Text style={styles.inputLabel}>Select Time</Text>
            <TouchableOpacity style={styles.pickerTrigger} onPress={() => setShowTimePicker(true)}>
              <Ionicons name="time-outline" size={20} color={primaryColor} />
              <Text style={styles.pickerTriggerText}>{rebookTime}</Text>
              <Ionicons name="chevron-down" size={18} color="#64748b" />
            </TouchableOpacity>

            <TouchableOpacity style={[styles.confirmBtn, { backgroundColor: primaryColor }]} onPress={confirmRebook}>
              <Text style={styles.confirmBtnText}>Confirm Rebooking</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <CalendarModal
        visible={showCalendar}
        selectedDate={rebookDate}
        onSelect={setRebookDate}
        onClose={() => setShowCalendar(false)}
        accentColor={primaryColor}
      />

      <WheelTimeModal
        visible={showTimePicker}
        initialTime={rebookTime}
        onConfirm={setRebookTime}
        onClose={() => setShowTimePicker(false)}
        accentColor={primaryColor}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 24, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  backBtn: { padding: 8, marginLeft: -8 },
  headerTitle: { fontSize: 22, fontWeight: '800', color: '#ffffff' },
  listContent: { padding: 20 },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: '#334155', marginTop: 16, marginBottom: 8 },
  emptySub: { fontSize: 14, color: '#64748b', textAlign: 'center', lineHeight: 20, marginTop: 8 },
  card: { backgroundColor: '#fff', borderRadius: 20, padding: 20, marginBottom: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 3 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  dateText: { fontSize: 13, color: '#64748b', fontWeight: '600', marginBottom: 4 },
  serviceText: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  addressSub: { fontSize: 12, color: '#94a3b8', marginTop: 4 },
  priceContainer: { alignItems: 'flex-end' },
  priceText: { fontSize: 18, fontWeight: '800' },
  statusText: { fontSize: 12, color: '#10b981', fontWeight: '700', marginTop: 2, backgroundColor: '#d1fae5', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  divider: { height: 1, backgroundColor: '#f1f5f9', marginVertical: 16 },
  actionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 },
  nurseInfo: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  nurseLabel: { fontSize: 12, color: '#64748b', fontWeight: '500' },
  avatar: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  avatarText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
  nurseName: { fontSize: 14, fontWeight: '700', color: '#334155' },
  viewReceiptBtn: { flexDirection: 'row', alignItems: 'center' },
  viewReceiptText: { fontWeight: '700', fontSize: 14, marginLeft: 6 },
  rebookBtn: { backgroundColor: '#0f172a', paddingHorizontal: 20, paddingVertical: 8, borderRadius: 8 },
  rebookText: { color: '#ffffff', fontWeight: '700', fontSize: 14 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.6)', justifyContent: 'center', padding: 20 },
  modalContent: { backgroundColor: '#fff', borderRadius: 24, padding: 24 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  modalTitle: { fontSize: 20, fontWeight: '800', color: '#0f172a' },
  modalSub: { fontSize: 16, fontWeight: '700', marginBottom: 24 },
  inputLabel: { fontSize: 13, fontWeight: '700', color: '#64748b', marginBottom: 8, marginTop: 12 },
  pickerTrigger: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#f8fafc', paddingHorizontal: 16, paddingVertical: 14, borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0' },
  pickerTriggerText: { flex: 1, marginLeft: 10, fontSize: 15, fontWeight: '600', color: '#0f172a' },
  confirmBtn: { paddingVertical: 18, borderRadius: 16, alignItems: 'center', marginTop: 24 },
  confirmBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
