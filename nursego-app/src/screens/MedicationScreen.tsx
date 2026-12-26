import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  Alert,
  Modal,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { WheelTimeModal } from '../components/DateTimePickers';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://nursenow.onrender.com';

interface MedicationItem {
  id: string;
  name: string;
  time: string;
  type: string;
  member: string;
  taken: boolean;
  color: string;
}

export default function MedicationScreen({ navigation }: any) {
  const [pills, setPills] = useState<MedicationItem[]>([]);
  const [selectedMember, setSelectedMember] = useState('Me');
  const [familyMembers, setFamilyMembers] = useState<string[]>(['Me']);
  const [userId, setUserId] = useState<string>('guest');
  const [uploading, setUploading] = useState(false);

  const [addVisible, setAddVisible] = useState(false);
  const [timePickerVisible, setTimePickerVisible] = useState(false);
  const [medForm, setMedForm] = useState({ name: '', time: '08:00 AM', type: 'After Food' });

  const loadMedications = async () => {
    try {
      const userStr = await AsyncStorage.getItem('user');
      const u = userStr ? JSON.parse(userStr) : null;
      const uid = u?.id || 'guest';
      setUserId(uid);
      const token = u?.token || (await AsyncStorage.getItem('token'));

      const savedStr = await AsyncStorage.getItem(`medications_${uid}`);
      if (savedStr) {
        setPills(JSON.parse(savedStr));
      } else {
        setPills([]);
      }

      if (token) {
        const famRes = await fetch(`${BASE_URL}/api/family`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const famData = await famRes.json();
        if (famData.success && Array.isArray(famData.members)) {
          const names = famData.members.map((m: any) => m.name).filter(Boolean);
          setFamilyMembers(['Me', ...names]);
        }
      }
    } catch {}
  };

  useFocusEffect(
    useCallback(() => {
      loadMedications();
    }, [])
  );

  const persistPills = async (next: MedicationItem[]) => {
    setPills(next);
    await AsyncStorage.setItem(`medications_${userId}`, JSON.stringify(next));
  };

  const togglePill = async (id: string) => {
    const next = pills.map((p) => (p.id === id ? { ...p, taken: !p.taken } : p));
    await persistPills(next);
  };

  const handleAddMedication = async () => {
    if (!medForm.name.trim() || !medForm.time.trim()) {
      Alert.alert('Missing Info', 'Please enter medicine name and dose time.');
      return;
    }
    const colors = ['#1d4ed8', '#0f766e', '#7c3aed', '#db2777'];
    const newItem: MedicationItem = {
      id: Date.now().toString(),
      name: medForm.name.trim(),
      time: medForm.time.trim(),
      type: medForm.type.trim() || 'Daily Dose',
      member: selectedMember,
      taken: false,
      color: colors[pills.length % colors.length],
    };
    await persistPills([newItem, ...pills]);
    setAddVisible(false);
    setMedForm({ name: '', time: '08:00 AM', type: 'After Food' });
  };

  const handleDeletePill = async (id: string) => {
    await persistPills(pills.filter((p) => p.id !== id));
  };

  const uploadPrescription = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*'],
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];

      setUploading(true);
      const userStr = await AsyncStorage.getItem('user');
      const u = userStr ? JSON.parse(userStr) : null;
      const token = u?.token || (await AsyncStorage.getItem('token'));

      const fd = new FormData();
      fd.append('prescription', {
        uri: Platform.OS === 'ios' ? asset.uri.replace('file://', '') : asset.uri,
        type: asset.mimeType || 'image/jpeg',
        name: asset.name || 'prescription.jpg',
      } as any);

      const upRes = await fetch(`${BASE_URL}/api/upload`, { method: 'POST', body: fd });
      const upData = await upRes.json();

      if (upData.success && upData.url && u?.id && token) {
        await fetch(`${BASE_URL}/api/documents`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ userId: u.id, type: 'Prescription (Medication)', url: upData.url }),
        });
        Alert.alert(
          'Prescription Saved',
          'Your prescription is stored in Health Records. Add your prescribed schedule using "+ Add Medicine".'
        );
      } else {
        Alert.alert('Upload Failed', upData.message || 'Could not upload prescription.');
      }
    } catch {
      Alert.alert('Error', 'Failed to upload prescription.');
    } finally {
      setUploading(false);
    }
  };

  const visiblePills = pills.filter((p) => p.member === selectedMember);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#0f172a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Smart Pill Reminder</Text>
        <TouchableOpacity onPress={() => setAddVisible(true)} style={styles.backBtn}>
          <Ionicons name="add" size={24} color="#1d4ed8" />
        </TouchableOpacity>
      </View>

      <View style={styles.membersContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.membersScroll}>
          {familyMembers.map((member) => (
            <TouchableOpacity
              key={member}
              style={[styles.memberBadge, selectedMember === member && styles.memberBadgeActive]}
              onPress={() => setSelectedMember(member)}
            >
              <Text style={[styles.memberText, selectedMember === member && styles.memberTextActive]}>
                {member}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.banner}>
          <View style={styles.bannerIcon}>
            <Ionicons name="medkit-outline" size={28} color="#fff" />
          </View>
          <View style={{ flex: 1, marginLeft: 16 }}>
            <Text style={styles.bannerTitle}>Manage Prescriptions</Text>
            <Text style={styles.bannerDesc}>Upload your prescription securely or add daily medicine reminders below.</Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 24 }}>
          <TouchableOpacity style={[styles.uploadBtn, { flex: 1, marginBottom: 0 }]} onPress={uploadPrescription} disabled={uploading}>
            {uploading ? (
              <ActivityIndicator size="small" color="#1d4ed8" />
            ) : (
              <>
                <Ionicons name="document-text" size={18} color="#1d4ed8" />
                <Text style={styles.uploadBtnText}>Upload Prescription</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.addMedBtn} onPress={() => setAddVisible(true)}>
            <Ionicons name="add-circle" size={18} color="#fff" />
            <Text style={styles.addMedText}>Add Medicine</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>Schedule for {selectedMember}</Text>

        {visiblePills.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="medical-outline" size={40} color="#cbd5e1" />
            <Text style={styles.emptyTitle}>No Medications Added Yet</Text>
            <Text style={styles.emptySub}>Tap "Add Medicine" or upload a doctor prescription to track your doses.</Text>
          </View>
        ) : (
          visiblePills.map((pill) => (
            <View key={pill.id} style={[styles.pillCard, pill.taken && styles.pillCardTaken]}>
              <View style={[styles.pillIcon, { backgroundColor: pill.color + '20' }]}>
                <Ionicons name="medical" size={24} color={pill.color} />
              </View>
              <View style={styles.pillInfo}>
                <Text style={[styles.pillName, pill.taken && styles.textTaken]}>{pill.name}</Text>
                <View style={styles.pillMetaRow}>
                  <Ionicons name="time-outline" size={14} color="#64748b" />
                  <Text style={styles.pillMetaText}>{pill.time} • {pill.type}</Text>
                </View>
              </View>
              <TouchableOpacity
                style={[styles.checkBtn, pill.taken ? styles.checkBtnTaken : styles.checkBtnPending]}
                onPress={() => togglePill(pill.id)}
              >
                <Ionicons name="checkmark" size={20} color={pill.taken ? '#fff' : '#cbd5e1'} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleDeletePill(pill.id)} style={{ marginLeft: 10, padding: 4 }}>
                <Ionicons name="trash-outline" size={18} color="#94a3b8" />
              </TouchableOpacity>
            </View>
          ))
        )}
      </ScrollView>

      <Modal visible={addVisible} transparent animationType="fade" onRequestClose={() => setAddVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Add Medication for {selectedMember}</Text>
            <TextInput
              style={styles.input}
              placeholder="Medicine Name & Dose (e.g. Paracetamol 500mg)"
              placeholderTextColor="#64748b"
              value={medForm.name}
              onChangeText={(t) => setMedForm({ ...medForm, name: t })}
            />
            <TouchableOpacity
              style={styles.timePickerBtn}
              onPress={() => {
                setAddVisible(false);
                setTimePickerVisible(true);
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="time-outline" size={20} color="#0f766e" style={{ marginRight: 10 }} />
                <Text style={styles.timePickerValue}>{medForm.time || 'Select Dose Time'}</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={styles.timePickerHint}>Change</Text>
                <Ionicons name="chevron-forward" size={18} color="#64748b" />
              </View>
            </TouchableOpacity>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              {['After Food', 'Before Food', 'With Food', 'Bedtime'].map((opt) => (
                <TouchableOpacity
                  key={opt}
                  onPress={() => setMedForm({ ...medForm, type: opt })}
                  style={[styles.timingChip, medForm.type === opt && styles.timingChipActive]}
                >
                  <Text style={[styles.timingChipText, medForm.type === opt && { color: '#fff' }]}>{opt}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={styles.input}
              placeholder="Instruction (e.g. After Breakfast)"
              placeholderTextColor="#64748b"
              value={medForm.type}
              onChangeText={(t) => setMedForm({ ...medForm, type: t })}
            />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
              <TouchableOpacity style={[styles.uploadBtn, { flex: 1, marginBottom: 0 }]} onPress={() => setAddVisible(false)}>
                <Text style={[styles.uploadBtnText, { color: '#475569' }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.addMedBtn, { flex: 1 }]} onPress={handleAddMedication}>
                <Text style={styles.addMedText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <WheelTimeModal
        visible={timePickerVisible}
        initialTime={medForm.time || '08:00 AM'}
        accentColor="#0f766e"
        onConfirm={(selected) => {
          setMedForm({ ...medForm, time: selected });
          setTimePickerVisible(false);
          setAddVisible(true);
        }}
        onClose={() => {
          setTimePickerVisible(false);
          setAddVisible(true);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f1f5f9' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#f8fafc', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  membersContainer: { backgroundColor: '#fff', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  membersScroll: { paddingHorizontal: 20 },
  memberBadge: { paddingHorizontal: 20, paddingVertical: 8, borderRadius: 20, backgroundColor: '#f1f5f9', marginRight: 10 },
  memberBadgeActive: { backgroundColor: '#1d4ed8' },
  memberText: { fontSize: 14, fontWeight: '600', color: '#64748b' },
  memberTextActive: { color: '#fff' },
  content: { padding: 20, paddingBottom: 40 },
  banner: { backgroundColor: '#1d4ed8', borderRadius: 20, padding: 20, flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  bannerIcon: { width: 52, height: 52, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  bannerTitle: { color: '#fff', fontSize: 18, fontWeight: '800', marginBottom: 4 },
  bannerDesc: { color: '#bfdbfe', fontSize: 13, lineHeight: 18 },
  uploadBtn: { backgroundColor: '#eff6ff', borderWidth: 1, borderColor: '#bfdbfe', borderStyle: 'dashed', borderRadius: 14, paddingVertical: 14, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  uploadBtnText: { color: '#1d4ed8', fontSize: 14, fontWeight: '700', marginLeft: 6 },
  addMedBtn: { backgroundColor: '#0f766e', borderRadius: 14, paddingVertical: 14, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  addMedText: { color: '#fff', fontSize: 14, fontWeight: '700', marginLeft: 6 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a', marginBottom: 16 },
  emptyBox: { backgroundColor: '#fff', borderRadius: 20, padding: 28, alignItems: 'center' },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: '#334155', marginTop: 10 },
  emptySub: { fontSize: 13, color: '#64748b', textAlign: 'center', marginTop: 6, lineHeight: 18 },
  pillCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  pillCardTaken: { opacity: 0.7, backgroundColor: '#f8fafc' },
  pillIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginRight: 16 },
  pillInfo: { flex: 1 },
  pillName: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginBottom: 4 },
  textTaken: { textDecorationLine: 'line-through', color: '#94a3b8' },
  pillMetaRow: { flexDirection: 'row', alignItems: 'center' },
  pillMetaText: { fontSize: 12, color: '#64748b', marginLeft: 4, fontWeight: '500' },
  checkBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  checkBtnPending: { borderColor: '#e2e8f0', backgroundColor: '#fff' },
  checkBtnTaken: { borderColor: '#10b981', backgroundColor: '#10b981' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.6)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#fff', borderRadius: 24, padding: 22 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a', marginBottom: 14 },
  input: { backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: '#0f172a', marginBottom: 10 },
  timePickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    marginBottom: 10,
  },
  timePickerValue: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  timePickerHint: { fontSize: 13, fontWeight: '700', color: '#0f766e', marginRight: 4 },
  timingChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#e2e8f0' },
  timingChipActive: { backgroundColor: '#0f766e', borderColor: '#0f766e' },
  timingChipText: { fontSize: 12, fontWeight: '700', color: '#475569' },
});
