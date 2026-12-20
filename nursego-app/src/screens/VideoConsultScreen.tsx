import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
  ActivityIndicator,
  Platform,
  Linking,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import * as WebBrowser from 'expo-web-browser';
import { useFocusEffect } from '@react-navigation/native';
import io from 'socket.io-client';
import { CalendarModal, WheelTimeModal, formatDisplayDate } from '../components/DateTimePickers';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://nursenow.onrender.com';
const QUICK_SLOTS = ['09:00 AM', '11:00 AM', '02:00 PM', '05:00 PM', '07:30 PM'];

export default function VideoConsultScreen({ navigation }: any) {
  const [consults, setConsults] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [symptoms, setSymptoms] = useState('');
  const [preferredDate, setPreferredDate] = useState<Date>(new Date());
  const [preferredSlot, setPreferredSlot] = useState('11:00 AM');
  const [attachment, setAttachment] = useState<any>(null);

  const [showCalendar, setShowCalendar] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);

  const loadConsults = async () => {
    try {
      const userStr = await AsyncStorage.getItem('user');
      const u = userStr ? JSON.parse(userStr) : null;
      const token = u?.token || (await AsyncStorage.getItem('token'));
      if (!token) return;

      const res = await fetch(`${BASE_URL}/api/telehealth/patient`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.consults)) {
        setConsults(data.consults);
      }
    } catch (e) {
      console.error('Load telehealth consults error:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadConsults();
    }, [])
  );

  useEffect(() => {
    const socket = io(BASE_URL);
    (async () => {
      const userStr = await AsyncStorage.getItem('user');
      const u = userStr ? JSON.parse(userStr) : null;
      if (u?.id) socket.emit('join_patient_room', u.id);
    })();

    socket.on('telehealth_updated', (updated: any) => {
      setConsults((prev) => {
        const exists = prev.some((c) => c.id === updated.id);
        return exists ? prev.map((c) => (c.id === updated.id ? updated : c)) : [updated, ...prev];
      });
    });

    return () => {
      socket.off('telehealth_updated');
      socket.disconnect();
    };
  }, []);

  const handlePickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['image/*', 'application/pdf'],
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets?.length) {
        setAttachment(result.assets[0]);
      }
    } catch {
      Alert.alert('Error', 'Could not select file.');
    }
  };

  const handleRequestConsult = async () => {
    if (!symptoms.trim()) {
      Alert.alert('Missing Details', 'Please describe your symptoms or health question for the nurse.');
      return;
    }

    setSubmitting(true);
    try {
      const userStr = await AsyncStorage.getItem('user');
      const u = userStr ? JSON.parse(userStr) : null;
      const token = u?.token || (await AsyncStorage.getItem('token'));
      if (!token) {
        Alert.alert('Session Expired', 'Please sign in again.');
        setSubmitting(false);
        return;
      }

      let prescriptionUrl: string | null = null;
      if (attachment) {
        const formData = new FormData();
        formData.append('prescription', {
          uri: Platform.OS === 'ios' ? attachment.uri.replace('file://', '') : attachment.uri,
          type: attachment.mimeType || 'image/jpeg',
          name: attachment.name || 'report.jpg',
        } as any);

        const uploadRes = await fetch(`${BASE_URL}/api/upload`, {
          method: 'POST',
          body: formData,
        });
        const uploadData = await uploadRes.json();
        if (uploadData.success) {
          prescriptionUrl = uploadData.url;
        }
      }

      const res = await fetch(`${BASE_URL}/api/telehealth`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          symptoms: symptoms.trim(),
          prescriptionUrl,
          preferredDate: formatDisplayDate(preferredDate),
          preferredSlot,
        }),
      });
      const data = await res.json();
      if (data.success && data.consult) {
        setConsults((prev) => [data.consult, ...prev]);
        setSymptoms('');
        setAttachment(null);
        Alert.alert(
          'Request Sent!',
          'Your consultation request and documents have been sent to verified nurses. You can join the video call once a nurse accepts.'
        );
      } else {
        Alert.alert('Error', data.message || 'Could not submit telehealth request.');
      }
    } catch {
      Alert.alert('Network Error', 'Failed to send consultation request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoinVideoCall = async (consult: any) => {
    const roomUrl = `https://vdo.ninja/?room=${encodeURIComponent(consult.meetingRoom)}&wc`;
    try {
      await WebBrowser.openBrowserAsync(roomUrl);
    } catch {
      Linking.openURL(roomUrl);
    }
  };

  const getStatusStyle = (status: string) => {
    switch (status) {
      case 'ACCEPTED':
        return { bg: '#dbeafe', color: '#1d4ed8', label: 'Accepted by Nurse' };
      case 'IN_CALL':
        return { bg: '#dcfce7', color: '#15803d', label: 'Video Call Live' };
      case 'COMPLETED':
        return { bg: '#f1f5f9', color: '#334155', label: 'Completed' };
      default:
        return { bg: '#fef3c7', color: '#b45309', label: 'Waiting for Nurse' };
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#0f172a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Telehealth Consultations</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadConsults(); }} />}
      >
        {/* New Appointment Request Form */}
        <View style={styles.formCard}>
          <Text style={styles.sectionTitle}>Request a Nurse Video Consult</Text>
          <Text style={styles.sectionSub}>
            Share your symptoms, upload reports/prescriptions, and choose a preferred time slot. A verified nurse will accept and initiate the call.
          </Text>

          <Text style={styles.label}>Symptoms / Reason for Consult *</Text>
          <TextInput
            style={styles.textArea}
            multiline
            numberOfLines={3}
            placeholder="Describe fever, wound condition, post-surgery question, medication doubt, etc."
            placeholderTextColor="#94a3b8"
            value={symptoms}
            onChangeText={setSymptoms}
          />

          <Text style={styles.label}>Preferred Date</Text>
          <TouchableOpacity style={styles.pickerBtn} onPress={() => setShowCalendar(true)}>
            <Ionicons name="calendar-outline" size={18} color="#1d4ed8" />
            <Text style={styles.pickerBtnText}>{formatDisplayDate(preferredDate)}</Text>
            <Ionicons name="chevron-down" size={18} color="#64748b" />
          </TouchableOpacity>

          <Text style={styles.label}>Preferred Time Slot</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
            {QUICK_SLOTS.map((slot) => (
              <TouchableOpacity
                key={slot}
                style={[styles.slotChip, preferredSlot === slot && styles.slotChipActive]}
                onPress={() => setPreferredSlot(slot)}
              >
                <Text style={[styles.slotChipText, preferredSlot === slot && { color: '#fff' }]}>{slot}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          <TouchableOpacity style={styles.pickerBtn} onPress={() => setShowTimePicker(true)}>
            <Ionicons name="time-outline" size={18} color="#1d4ed8" />
            <Text style={styles.pickerBtnText}>Custom Time: {preferredSlot}</Text>
            <Ionicons name="chevron-down" size={18} color="#64748b" />
          </TouchableOpacity>

          <Text style={styles.label}>Upload Report / Prescription (Optional)</Text>
          <TouchableOpacity style={styles.uploadBox} onPress={handlePickDocument}>
            <Ionicons name="document-attach-outline" size={22} color="#1d4ed8" />
            <Text style={styles.uploadText}>
              {attachment ? attachment.name : 'Attach PDF or Image for the Nurse'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.submitBtn, submitting && { opacity: 0.7 }]}
            onPress={handleRequestConsult}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="videocam-outline" size={20} color="#fff" />
                <Text style={styles.submitBtnText}>Request Video Consultation</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Real Appointments & Call Status */}
        <Text style={[styles.sectionTitle, { marginTop: 8, marginBottom: 12 }]}>Your Consultation Requests</Text>

        {loading ? (
          <ActivityIndicator color="#1d4ed8" style={{ marginTop: 20 }} />
        ) : consults.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="videocam-off-outline" size={40} color="#cbd5e1" />
            <Text style={styles.emptyText}>No telehealth requests yet.</Text>
            <Text style={styles.emptySub}>Submit a request above to connect with a real verified nurse.</Text>
          </View>
        ) : (
          consults.map((c) => {
            const st = getStatusStyle(c.status);
            const canJoin = c.status === 'ACCEPTED' || c.status === 'IN_CALL';
            return (
              <View key={c.id} style={styles.consultCard}>
                <View style={styles.consultHeader}>
                  <Text style={styles.consultSlot}>
                    {c.preferredDate} • {c.preferredSlot}
                  </Text>
                  <View style={[styles.statusBadge, { backgroundColor: st.bg }]}>
                    <Text style={[styles.statusBadgeText, { color: st.color }]}>{st.label}</Text>
                  </View>
                </View>

                <Text style={styles.symptomsText}>{c.symptoms}</Text>

                {c.nurse && (
                  <View style={styles.nurseBox}>
                    <Ionicons name="person-circle" size={22} color="#0f766e" />
                    <View style={{ marginLeft: 8, flex: 1 }}>
                      <Text style={styles.nurseName}>{c.nurse.name}</Text>
                      <Text style={styles.nurseMeta}>
                        {c.nurse.skills || 'Certified Nurse'} • {c.nurse.incRegistrationNumber || 'INC Verified'}
                      </Text>
                    </View>
                  </View>
                )}

                {c.prescriptionUrl && (
                  <TouchableOpacity
                    style={styles.docLink}
                    onPress={() => Linking.openURL(c.prescriptionUrl)}
                  >
                    <Ionicons name="document-text-outline" size={16} color="#1d4ed8" />
                    <Text style={styles.docLinkText}>View Uploaded Attachment</Text>
                  </TouchableOpacity>
                )}

                {c.status === 'PENDING' && (
                  <Text style={styles.waitingNote}>
                    Alerted verified nurses. Video call button will unlock once a nurse accepts your slot.
                  </Text>
                )}

                {canJoin && (
                  <TouchableOpacity
                    style={[styles.joinBtn, c.status === 'IN_CALL' && { backgroundColor: '#16a34a' }]}
                    onPress={() => handleJoinVideoCall(c)}
                  >
                    <Ionicons name="videocam" size={18} color="#fff" />
                    <Text style={styles.joinBtnText}>
                      {c.status === 'IN_CALL' ? 'Join Live Video Call Now' : 'Open Scheduled Video Room'}
                    </Text>
                  </TouchableOpacity>
                )}

                {(c.advice || c.nurseNotes) && (
                  <View style={styles.adviceBox}>
                    <Text style={styles.adviceTitle}>Nurse Clinical Advice & Notes</Text>
                    {c.advice ? <Text style={styles.adviceText}>{c.advice}</Text> : null}
                    {c.nurseNotes ? <Text style={styles.notesText}>Notes: {c.nurseNotes}</Text> : null}
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>

      <CalendarModal
        visible={showCalendar}
        selectedDate={preferredDate}
        onSelect={setPreferredDate}
        onClose={() => setShowCalendar(false)}
      />

      <WheelTimeModal
        visible={showTimePicker}
        initialTime={preferredSlot}
        onConfirm={setPreferredSlot}
        onClose={() => setShowTimePicker(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#f1f5f9', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  content: { padding: 20, paddingBottom: 40 },
  formCard: { backgroundColor: '#fff', borderRadius: 20, padding: 20, marginBottom: 20, borderWidth: 1, borderColor: '#e2e8f0' },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a', marginBottom: 6 },
  sectionSub: { fontSize: 13, color: '#64748b', lineHeight: 19, marginBottom: 16 },
  label: { fontSize: 13, fontWeight: '700', color: '#334155', marginBottom: 6, marginTop: 10 },
  textArea: { backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, padding: 12, fontSize: 14, minHeight: 80, textAlignVertical: 'top', color: '#0f172a' },
  pickerBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12 },
  pickerBtnText: { flex: 1, marginLeft: 10, fontSize: 14, fontWeight: '600', color: '#0f172a' },
  slotChip: { backgroundColor: '#eff6ff', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, marginRight: 8, borderWidth: 1, borderColor: '#bfdbfe' },
  slotChipActive: { backgroundColor: '#1d4ed8', borderColor: '#1d4ed8' },
  slotChipText: { fontSize: 13, fontWeight: '700', color: '#1d4ed8' },
  uploadBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#eff6ff', borderWidth: 1, borderStyle: 'dashed', borderColor: '#93c5fd', borderRadius: 12, padding: 14 },
  uploadText: { marginLeft: 10, fontSize: 13, fontWeight: '600', color: '#1d4ed8', flex: 1 },
  submitBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#1d4ed8', borderRadius: 14, paddingVertical: 16, marginTop: 18 },
  submitBtnText: { color: '#fff', fontSize: 15, fontWeight: '800', marginLeft: 8 },
  emptyCard: { backgroundColor: '#fff', borderRadius: 16, padding: 28, alignItems: 'center', borderWidth: 1, borderColor: '#e2e8f0' },
  emptyText: { fontSize: 16, fontWeight: '700', color: '#475569', marginTop: 10 },
  emptySub: { fontSize: 13, color: '#94a3b8', textAlign: 'center', marginTop: 4 },
  consultCard: { backgroundColor: '#fff', borderRadius: 18, padding: 18, marginBottom: 14, borderWidth: 1, borderColor: '#e2e8f0' },
  consultHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  consultSlot: { fontSize: 13, fontWeight: '700', color: '#64748b' },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  statusBadgeText: { fontSize: 11, fontWeight: '800' },
  symptomsText: { fontSize: 15, color: '#0f172a', fontWeight: '600', lineHeight: 21, marginBottom: 12 },
  nurseBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f0fdfa', padding: 10, borderRadius: 12, marginBottom: 10 },
  nurseName: { fontSize: 14, fontWeight: '800', color: '#0f766e' },
  nurseMeta: { fontSize: 12, color: '#115e59' },
  docLink: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  docLinkText: { color: '#1d4ed8', fontWeight: '700', fontSize: 13, marginLeft: 6 },
  waitingNote: { fontSize: 12, color: '#b45309', backgroundColor: '#fffbeb', padding: 10, borderRadius: 10 },
  joinBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#1d4ed8', borderRadius: 12, paddingVertical: 14, marginTop: 6 },
  joinBtnText: { color: '#fff', fontWeight: '800', fontSize: 14, marginLeft: 8 },
  adviceBox: { backgroundColor: '#f8fafc', borderRadius: 12, padding: 12, marginTop: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  adviceTitle: { fontSize: 13, fontWeight: '800', color: '#0f172a', marginBottom: 4 },
  adviceText: { fontSize: 13, color: '#334155', lineHeight: 19 },
  notesText: { fontSize: 12, color: '#64748b', marginTop: 4 },
});
