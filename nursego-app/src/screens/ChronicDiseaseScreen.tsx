import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Modal, TextInput, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://nursenow.onrender.com';

interface ConditionReadings {
  Diabetes?: { value: string; updatedAt: string };
  Hypertension?: { value: string; updatedAt: string };
  Asthma?: { value: string; updatedAt: string };
}

export default function ChronicDiseaseScreen({ navigation }: any) {
  const [activeTab, setActiveTab] = useState<'Diabetes' | 'Hypertension' | 'Asthma'>('Diabetes');
  const [readings, setReadings] = useState<ConditionReadings>({});
  const [userId, setUserId] = useState('guest');
  const [modalVisible, setModalVisible] = useState(false);
  const [inputValue, setInputValue] = useState('');

  const conditions: { id: 'Diabetes' | 'Hypertension' | 'Asthma'; icon: string; color: string; unit: string; hint: string }[] = [
    { id: 'Diabetes', icon: 'water', color: '#3b82f6', unit: 'mg/dL', hint: 'e.g. 108' },
    { id: 'Hypertension', icon: 'heart', color: '#ef4444', unit: 'mmHg', hint: 'e.g. 120/80' },
    { id: 'Asthma', icon: 'cloud', color: '#8b5cf6', unit: 'SpO2 %', hint: 'e.g. 98' },
  ];

  const loadChronicData = async () => {
    try {
      const userStr = await AsyncStorage.getItem('user');
      const u = userStr ? JSON.parse(userStr) : null;
      const uid = u?.id || 'guest';
      setUserId(uid);
      const token = u?.token || (await AsyncStorage.getItem('token'));

      const savedStr = await AsyncStorage.getItem(`chronic_readings_${uid}`);
      const next: ConditionReadings = savedStr ? JSON.parse(savedStr) : {};

      if (!next.Hypertension && token) {
        const res = await fetch(`${BASE_URL}/api/bookings/patient`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        const withBp = (data.bookings || []).find((b: any) => b.treatmentReport?.bp);
        if (withBp) {
          next.Hypertension = {
            value: withBp.treatmentReport.bp,
            updatedAt: new Date(withBp.treatmentReport.createdAt).toLocaleString(),
          };
        }
      }
      setReadings(next);
    } catch {}
  };

  useFocusEffect(
    useCallback(() => {
      loadChronicData();
    }, [])
  );

  const handleSaveReading = async () => {
    if (!inputValue.trim()) {
      Alert.alert('Enter Reading', 'Please enter a valid measurement from your meter.');
      return;
    }
    const next: ConditionReadings = {
      ...readings,
      [activeTab]: {
        value: inputValue.trim(),
        updatedAt: new Date().toLocaleString(),
      },
    };
    setReadings(next);
    await AsyncStorage.setItem(`chronic_readings_${userId}`, JSON.stringify(next));
    setModalVisible(false);
    setInputValue('');
  };

  const currentCond = conditions.find((c) => c.id === activeTab)!;
  const currentReading = readings[activeTab];

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#0f172a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Chronic Care Hub</Text>
        <TouchableOpacity onPress={() => setModalVisible(true)} style={styles.backBtn}>
          <Ionicons name="add" size={22} color="#1d4ed8" />
        </TouchableOpacity>
      </View>

      <View style={styles.tabsContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20 }}>
          {conditions.map((cond) => (
            <TouchableOpacity
              key={cond.id}
              style={[styles.tab, activeTab === cond.id && styles.activeTab]}
              onPress={() => setActiveTab(cond.id)}
            >
              <Ionicons name={cond.icon as any} size={16} color={activeTab === cond.id ? '#fff' : cond.color} style={{ marginRight: 6 }} />
              <Text style={[styles.tabText, activeTab === cond.id && styles.activeTabText]}>{cond.id}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.metricCard}>
          <View style={styles.metricHeader}>
            <Text style={styles.metricTitle}>Latest Reading</Text>
            <Text style={styles.metricDate}>{currentReading?.updatedAt || 'No reading yet'}</Text>
          </View>
          <View style={styles.metricValueContainer}>
            <Text style={styles.metricValue}>{currentReading?.value || '--'}</Text>
            <Text style={styles.metricUnit}>{currentReading?.value ? currentCond.unit : ''}</Text>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={[styles.statusBadge, !currentReading && { backgroundColor: '#f1f5f9' }]}>
              <Ionicons name={currentReading ? 'checkmark-circle' : 'time-outline'} size={14} color={currentReading ? '#10b981' : '#64748b'} />
              <Text style={[styles.statusText, !currentReading && { color: '#64748b' }]}>
                {currentReading ? 'Recorded Value' : 'Awaiting Real Reading'}
              </Text>
            </View>
            <TouchableOpacity onPress={() => setModalVisible(true)}>
              <Text style={{ color: '#1d4ed8', fontWeight: '700', fontSize: 13 }}>+ Log Reading</Text>
            </TouchableOpacity>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Care Options</Text>

        <View style={styles.planCard}>
          <View style={styles.planIconBox}>
            <Ionicons name="medical" size={24} color="#1d4ed8" />
          </View>
          <View style={styles.planInfo}>
            <Text style={styles.planTitle}>Home Nurse Vitals &amp; Checkup</Text>
            <Text style={styles.planDesc}>Book a certified nurse for blood pressure, sugar check, or elderly care at home.</Text>
          </View>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => navigation.navigate('FindingNurse', { serviceName: 'Elderly Care (12h)', basePrice: 1200, distance: 2.5 })}
          >
            <Text style={styles.actionBtnText}>Book</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.planCard}>
          <View style={styles.planIconBox}>
            <Ionicons name="flask" size={24} color="#10b981" />
          </View>
          <View style={styles.planInfo}>
            <Text style={styles.planTitle}>Lab Sample Collection</Text>
            <Text style={styles.planDesc}>Schedule home blood/HbA1c testing and track reports in Health Records.</Text>
          </View>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => navigation.navigate('FindingNurse', { serviceName: 'Blood Sample Collection', basePrice: 299, distance: 2.5 })}
          >
            <Text style={styles.actionBtnText}>Book</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.planCard}>
          <View style={styles.planIconBox}>
            <Ionicons name="videocam" size={24} color="#8b5cf6" />
          </View>
          <View style={styles.planInfo}>
            <Text style={styles.planTitle}>Telehealth Clinical Consult</Text>
            <Text style={styles.planDesc}>Upload your prescriptions or {activeTab.toLowerCase()} logs for verified nurse review.</Text>
          </View>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => navigation.navigate('VideoConsult')}
          >
            <Text style={styles.actionBtnText}>Consult</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <Modal visible={modalVisible} transparent animationType="fade" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Log {activeTab} Reading ({currentCond.unit})</Text>
            <TextInput
              style={styles.input}
              placeholder={currentCond.hint}
              placeholderTextColor="#64748b"
              value={inputValue}
              onChangeText={setInputValue}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity style={[styles.actionBtn, { flex: 1, backgroundColor: '#f1f5f9', paddingVertical: 12, alignItems: 'center' }]} onPress={() => setModalVisible(false)}>
                <Text style={[styles.actionBtnText, { color: '#475569' }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.actionBtn, { flex: 1, paddingVertical: 12, alignItems: 'center' }]} onPress={handleSaveReading}>
                <Text style={styles.actionBtnText}>Save</Text>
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
  tabsContainer: { backgroundColor: '#fff', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  tab: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#f8fafc', marginRight: 12, borderWidth: 1, borderColor: '#e2e8f0' },
  activeTab: { backgroundColor: '#1d4ed8', borderColor: '#1d4ed8' },
  tabText: { fontSize: 14, fontWeight: '700', color: '#64748b' },
  activeTabText: { color: '#fff' },
  content: { padding: 20 },
  metricCard: { backgroundColor: '#fff', borderRadius: 20, padding: 24, marginBottom: 24, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 3 },
  metricHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  metricTitle: { fontSize: 14, fontWeight: '700', color: '#64748b' },
  metricDate: { fontSize: 12, color: '#94a3b8' },
  metricValueContainer: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 16 },
  metricValue: { fontSize: 42, fontWeight: '900', color: '#0f172a' },
  metricUnit: { fontSize: 16, fontWeight: '700', color: '#64748b', marginLeft: 8 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#ecfdf5', alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  statusText: { color: '#059669', fontSize: 12, fontWeight: '700', marginLeft: 6 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a', marginBottom: 16 },
  planCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  planIconBox: { width: 48, height: 48, borderRadius: 16, backgroundColor: '#f8fafc', alignItems: 'center', justifyContent: 'center', marginRight: 16 },
  planInfo: { flex: 1, marginRight: 12 },
  planTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginBottom: 4 },
  planDesc: { fontSize: 12, color: '#64748b', lineHeight: 18 },
  actionBtn: { backgroundColor: '#1d4ed8', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12 },
  actionBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.6)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#fff', borderRadius: 24, padding: 22 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a', marginBottom: 14 },
  input: { backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: '#0f172a', marginBottom: 14 },
});
