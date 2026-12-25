import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
  Modal,
  ActivityIndicator,
  Share,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://nursenow.onrender.com';

export default function FamilyDashboardScreen({ navigation }: any) {
  const [members, setMembers] = useState<any[]>([]);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [addVisible, setAddVisible] = useState(false);
  const [form, setForm] = useState({ name: '', relation: '', phone: '', uhid: '' });
  const [saving, setSaving] = useState(false);

  const loadFamilyData = async () => {
    try {
      const userStr = await AsyncStorage.getItem('user');
      const u = userStr ? JSON.parse(userStr) : null;
      const token = u?.token || (await AsyncStorage.getItem('token'));
      setIsSubscribed(Boolean(u?.isSubscribed));
      if (!token) return;

      const [famRes, walletRes] = await Promise.all([
        fetch(`${BASE_URL}/api/family`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${BASE_URL}/api/payments/wallet`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      const famData = await famRes.json();
      const walletData = await walletRes.json();

      if (famData.success && Array.isArray(famData.members)) {
        setMembers(famData.members);
      }
      if (walletData.success) {
        setIsSubscribed(Boolean(walletData.isSubscribed));
      }
    } catch (e) {
      console.error('Load family error:', e);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadFamilyData();
    }, [])
  );

  const handleAddMember = async () => {
    if (!form.name.trim() || !form.relation.trim()) {
      Alert.alert('Missing Info', 'Please enter the family member’s name and relation.');
      return;
    }
    setSaving(true);
    try {
      const userStr = await AsyncStorage.getItem('user');
      const u = userStr ? JSON.parse(userStr) : null;
      const token = u?.token || (await AsyncStorage.getItem('token'));
      const res = await fetch(`${BASE_URL}/api/family`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (data.success) {
        setAddVisible(false);
        setForm({ name: '', relation: '', phone: '', uhid: '' });
        loadFamilyData();
      } else {
        Alert.alert('Error', data.message || 'Could not add family member.');
      }
    } catch {
      Alert.alert('Error', 'Network error.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveMember = async (id: string) => {
    try {
      const userStr = await AsyncStorage.getItem('user');
      const u = userStr ? JSON.parse(userStr) : null;
      const token = u?.token || (await AsyncStorage.getItem('token'));
      await fetch(`${BASE_URL}/api/family/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      setMembers((prev) => prev.filter((m) => m.id !== id));
    } catch {
      Alert.alert('Error', 'Could not remove family member.');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#0f172a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Family Dashboard</Text>
        <TouchableOpacity style={styles.addBtn} onPress={() => setAddVisible(true)}>
          <Ionicons name="person-add" size={20} color="#1d4ed8" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <TouchableOpacity
          style={[styles.premiumBanner, !isSubscribed && { backgroundColor: '#334155' }]}
          onPress={() => navigation.navigate('Subscription')}
          activeOpacity={0.9}
        >
          <Ionicons name={isSubscribed ? 'shield-checkmark' : 'sparkles'} size={24} color="#fff" />
          <View style={{ marginLeft: 12, flex: 1 }}>
            <Text style={styles.bannerTitle}>
              {isSubscribed ? 'NurseGo Care+ Active' : 'Upgrade to NurseGo Care+'}
            </Text>
            <Text style={styles.bannerDesc}>
              {isSubscribed
                ? 'Priority family care alerts and 10% procedure discounts enabled.'
                : 'Subscribe to unlock 10% discounts and priority family alerts.'}
            </Text>
          </View>
        </TouchableOpacity>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>Linked Loved Ones</Text>
          <TouchableOpacity onPress={() => setAddVisible(true)}>
            <Text style={{ color: '#1d4ed8', fontWeight: '700' }}>+ Add Member</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator color="#1d4ed8" style={{ marginVertical: 30 }} />
        ) : members.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="people-outline" size={48} color="#cbd5e1" />
            <Text style={styles.emptyTitle}>No Family Members Linked</Text>
            <Text style={styles.emptySub}>
              Add parents or loved ones using their phone or UHID to view their real visit status and health reports.
            </Text>
            <TouchableOpacity style={styles.addMemberPrimaryBtn} onPress={() => setAddVisible(true)}>
              <Text style={styles.addMemberPrimaryText}>Link Family Member</Text>
            </TouchableOpacity>
          </View>
        ) : (
          members.map((member) => {
            const active = member.activeBooking;
            return (
              <View key={member.id} style={styles.patientCard}>
                <View style={styles.patientHeader}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{member.name.charAt(0).toUpperCase()}</Text>
                  </View>
                  <View style={styles.patientInfo}>
                    <Text style={styles.patientName}>{member.name}</Text>
                    <Text style={styles.patientRelation}>
                      {member.relation}
                      {member.uhid ? ` • ${member.uhid}` : ''}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => handleRemoveMember(member.id)} style={{ padding: 6 }}>
                    <Ionicons name="trash-outline" size={18} color="#94a3b8" />
                  </TouchableOpacity>
                </View>

                <View style={styles.divider} />

                <View style={styles.patientDetails}>
                  <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>Last Visit</Text>
                    <Text style={styles.detailValue}>{member.lastVisit || 'No visits yet'}</Text>
                  </View>
                  <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>Saved Reports</Text>
                    <Text style={styles.detailValue}>{member.reportsCount || 0} reports</Text>
                  </View>
                </View>

                {active && (
                  <TouchableOpacity
                    style={styles.trackBtn}
                    onPress={() => navigation.navigate('Tracking', { bookingId: active.id })}
                  >
                    <Ionicons name="location" size={16} color="#fff" style={{ marginRight: 8 }} />
                    <Text style={styles.trackBtnText}>Track Live Visit ({active.service?.name || 'Active'})</Text>
                  </TouchableOpacity>
                )}

                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={styles.actionBtn}
                    onPress={() => navigation.navigate('HealthRecords')}
                  >
                    <Ionicons name="document-text-outline" size={20} color="#1d4ed8" />
                    <Text style={styles.actionText}>Health Reports</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.actionBtn}
                    onPress={() => navigation.navigate('Medication')}
                  >
                    <Ionicons name="medical-outline" size={20} color="#1d4ed8" />
                    <Text style={styles.actionText}>Medications</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}

        <TouchableOpacity
          style={styles.inviteCard}
          onPress={async () => {
            const userStr = await AsyncStorage.getItem('user');
            const u = userStr ? JSON.parse(userStr) : null;
            const code = u?.uhid || 'NURSEGO';
            Share.share({
              message: `Join my NurseGo Family Dashboard using my UHID (${code}) on the NurseGo app!`,
            }).catch(() => {});
          }}
        >
          <View style={styles.inviteIcon}>
            <Ionicons name="link" size={24} color="#0f766e" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.inviteTitle}>Share Your UHID Invite</Text>
            <Text style={styles.inviteDesc}>Send your UHID so family members can link accounts.</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
        </TouchableOpacity>
      </ScrollView>

      <Modal visible={addVisible} transparent animationType="fade" onRequestClose={() => setAddVisible(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <Text style={styles.modalTitle}>Link Family Member</Text>
              <TouchableOpacity onPress={() => setAddVisible(false)}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <TextInput
                style={styles.input}
                placeholder="Full Name *"
                placeholderTextColor="#64748b"
                value={form.name}
                onChangeText={(t) => setForm({ ...form, name: t })}
              />
              <TextInput
                style={styles.input}
                placeholder="Relation (e.g. Mother, Father, Spouse) *"
                placeholderTextColor="#64748b"
                value={form.relation}
                onChangeText={(t) => setForm({ ...form, relation: t })}
              />
              <TextInput
                style={styles.input}
                placeholder="Phone Number (Optional — links their account)"
                placeholderTextColor="#64748b"
                keyboardType="phone-pad"
                value={form.phone}
                onChangeText={(t) => setForm({ ...form, phone: t })}
              />
              <TextInput
                style={styles.input}
                placeholder="UHID (Optional — e.g. NN-1A2B3C)"
                placeholderTextColor="#64748b"
                autoCapitalize="characters"
                value={form.uhid}
                onChangeText={(t) => setForm({ ...form, uhid: t })}
              />
              <TouchableOpacity style={styles.addMemberPrimaryBtn} onPress={handleAddMember} disabled={saving}>
                <Text style={styles.addMemberPrimaryText}>{saving ? 'Saving...' : 'Save Family Member'}</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f1f5f9' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#f8fafc', alignItems: 'center', justifyContent: 'center' },
  addBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#eff6ff', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  content: { padding: 20 },
  premiumBanner: { backgroundColor: '#1d4ed8', borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', marginBottom: 24, shadowColor: '#1d4ed8', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 6 },
  bannerTitle: { color: '#fff', fontSize: 16, fontWeight: '800', marginBottom: 4 },
  bannerDesc: { color: '#bfdbfe', fontSize: 13, lineHeight: 18 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a', marginBottom: 16 },
  emptyCard: { backgroundColor: '#fff', borderRadius: 20, padding: 28, alignItems: 'center', marginBottom: 16 },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: '#334155', marginTop: 12 },
  emptySub: { fontSize: 13, color: '#64748b', textAlign: 'center', lineHeight: 19, marginTop: 6, marginBottom: 18 },
  addMemberPrimaryBtn: { backgroundColor: '#1d4ed8', borderRadius: 12, paddingHorizontal: 20, paddingVertical: 14, alignItems: 'center', width: '100%' },
  addMemberPrimaryText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  patientCard: { backgroundColor: '#fff', borderRadius: 20, padding: 20, marginBottom: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 3 },
  patientHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#e0e7ff', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  avatarText: { fontSize: 20, fontWeight: '800', color: '#4338ca' },
  patientInfo: { flex: 1 },
  patientName: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  patientRelation: { fontSize: 13, color: '#64748b', fontWeight: '500' },
  divider: { height: 1, backgroundColor: '#f1f5f9', marginBottom: 16 },
  patientDetails: { flexDirection: 'row', marginBottom: 16 },
  detailItem: { flex: 1 },
  detailLabel: { fontSize: 12, color: '#94a3b8', fontWeight: '600', marginBottom: 4 },
  detailValue: { fontSize: 14, color: '#0f172a', fontWeight: '700' },
  trackBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#ef4444', height: 44, borderRadius: 12, marginBottom: 16 },
  trackBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  actionRow: { flexDirection: 'row', justifyContent: 'space-between' },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#eff6ff', height: 44, borderRadius: 12, marginHorizontal: 4 },
  actionText: { color: '#1d4ed8', fontSize: 13, fontWeight: '700', marginLeft: 6 },
  inviteCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#ecfdf5', padding: 20, borderRadius: 20, borderWidth: 1, borderColor: '#d1fae5', marginTop: 8 },
  inviteIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#ccfbf1', alignItems: 'center', justifyContent: 'center', marginRight: 16 },
  inviteTitle: { fontSize: 16, fontWeight: '800', color: '#065f46', marginBottom: 4 },
  inviteDesc: { fontSize: 13, color: '#047857' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.6)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#fff', borderRadius: 24, padding: 24 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  input: { backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, marginBottom: 12, color: '#0f172a' },
});
