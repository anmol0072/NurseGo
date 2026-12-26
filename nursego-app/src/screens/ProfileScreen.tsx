import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Linking,
  Alert,
  Modal,
  TextInput,
  Platform,
  KeyboardAvoidingView,
  Image,
  Keyboard,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import FeatureUnavailableModal from '../components/FeatureUnavailableModal';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://nursenow.onrender.com';

type LoginMethod = 'GOOGLE' | 'EMAIL' | 'PHONE';

export default function ProfileScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const [modalVisible, setModalVisible] = useState(false);
  const [modalData, setModalData] = useState({ title: '', message: '' });

  const [editModalVisible, setEditModalVisible] = useState(false);
  const [addressesModalVisible, setAddressesModalVisible] = useState(false);
  const [addresses, setAddresses] = useState<any[]>([]);
  const [newAddress, setNewAddress] = useState({ label: 'Home', addressLine: '', landmark: '' });
  const [savingProfile, setSavingProfile] = useState(false);
  const [loginMethod, setLoginMethod] = useState<LoginMethod>('PHONE');

  const [profileData, setProfileData] = useState({
    name: 'User',
    phone: '',
    email: '',
    bloodType: 'Not set',
    allergies: 'None',
    weight: 'Not set',
    license: 'Pending',
    education: 'Registered Nurse',
    experience: '0 Years',
    availability: 'Flexible',
    abhaId: 'Not linked',
    uhid: 'Generating...',
  });

  const [editForm, setEditForm] = useState(profileData);
  const [userRole, setUserRole] = useState('PATIENT');

  const applyUserToState = (u: any) => {
    const rawPhone = u?.phone && !String(u.phone).includes('@') ? String(u.phone) : '';
    const rawEmail = u?.email ? String(u.email) : (u?.phone && String(u.phone).includes('@') ? String(u.phone) : '');

    let method: LoginMethod = 'PHONE';
    if (u?.googleId) method = 'GOOGLE';
    else if (rawEmail && !rawPhone) method = 'EMAIL';
    else if (rawEmail && u?.password) method = 'EMAIL';
    setLoginMethod(method);

    const next = {
      name: u.name || 'User',
      phone: rawPhone,
      email: rawEmail,
      bloodType: u.bloodType || 'Not set',
      allergies: u.allergies || 'None',
      weight: u.weight || 'Not set',
      license: u.incRegistrationNumber || 'Pending Verification',
      education: u.skills || 'Registered Nurse',
      experience: u.experience ? `${u.experience} Years` : '0 Years',
      availability: 'On-Demand',
      abhaId: u.abhaId || 'Not linked',
      uhid: u.uhid || `NN-${String(u.id || '000000').substring(0, 6).toUpperCase()}`,
    };
    setProfileData(next);
    setEditForm(next);
    setUserRole(u.role || 'PATIENT');
  };

  const fetchAddresses = async (tokenOverride?: string) => {
    try {
      const userStr = await AsyncStorage.getItem('user');
      const u = userStr ? JSON.parse(userStr) : null;
      const token = tokenOverride || u?.token || (await AsyncStorage.getItem('token'));
      if (!token) return;
      const res = await fetch(`${BASE_URL}/api/addresses`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.addresses)) {
        setAddresses(data.addresses);
      }
    } catch {}
  };

  useEffect(() => {
    (async () => {
      const userStr = await AsyncStorage.getItem('user');
      if (userStr) {
        const u = JSON.parse(userStr);
        applyUserToState(u);
        const token = u?.token || (await AsyncStorage.getItem('token'));
        if (token) {
          fetchAddresses(token);
          try {
            const res = await fetch(`${BASE_URL}/api/auth/me`, {
              headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();
            if (data.success && data.user) {
              const merged = { ...data.user, token };
              await AsyncStorage.setItem('user', JSON.stringify(merged));
              applyUserToState(merged);
            }
          } catch {}
        }
      }
    })();
  }, []);

  const [profileImage, setProfileImage] = useState<string | null>(null);

  React.useEffect(() => {
    const loadProfile = async () => {
      const savedImage = await AsyncStorage.getItem('profileImage');
      if (savedImage) setProfileImage(savedImage);
    };
    loadProfile();
  }, []);

  const pickImage = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      setProfileImage(result.assets[0].uri);
      await AsyncStorage.setItem('profileImage', result.assets[0].uri);
    }
  };

  const openEditModal = () => {
    setEditForm(profileData);
    setEditModalVisible(true);
  };

  const closeEditModal = () => {
    Keyboard.dismiss();
    setEditModalVisible(false);
  };

  const closeAddressesModal = () => {
    Keyboard.dismiss();
    setAddressesModalVisible(false);
  };

  const handleSaveProfile = async () => {
    const trimmedName = (editForm.name || '').trim();
    if (!trimmedName) {
      Alert.alert('Name Required', 'Please enter your full name.');
      return;
    }

    const cleanPhone = (editForm.phone || '').replace(/\s+/g, ' ').trim();
    const cleanEmail = (editForm.email || '').trim().toLowerCase();

    if (cleanPhone && cleanPhone.includes('@')) {
      Alert.alert('Invalid Phone Number', 'Please enter only digits in the Phone Number field.');
      return;
    }
    if (cleanEmail && !cleanEmail.includes('@')) {
      Alert.alert('Invalid Email', 'Please enter a valid email address.');
      return;
    }

    setSavingProfile(true);
    try {
      const userStr = await AsyncStorage.getItem('user');
      const u = userStr ? JSON.parse(userStr) : null;
      const token = u?.token || (await AsyncStorage.getItem('token'));

      if (token) {
        const payload: any = {
          name: trimmedName,
          phone: cleanPhone || null,
        };
        if (loginMethod !== 'GOOGLE') {
          payload.email = cleanEmail || null;
        }

        if (userRole === 'NURSE') {
          payload.incRegistrationNumber = editForm.license === 'Pending Verification' ? null : editForm.license;
          payload.skills = editForm.education;
          const expNum = parseInt(editForm.experience, 10);
          if (!isNaN(expNum)) payload.experience = expNum;
        } else {
          payload.bloodType = editForm.bloodType === 'Not set' ? null : editForm.bloodType;
          payload.allergies = editForm.allergies;
          payload.weight = editForm.weight === 'Not set' ? null : editForm.weight;
          payload.abhaId = editForm.abhaId === 'Not linked' ? null : editForm.abhaId;
        }

        const res = await fetch(`${BASE_URL}/api/auth/me`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (data.success && data.user) {
          const merged = { ...data.user, token };
          await AsyncStorage.setItem('user', JSON.stringify(merged));
          applyUserToState(merged);
          closeEditModal();
          Alert.alert('Saved', 'Your profile changes have been saved to your account.');
          setSavingProfile(false);
          return;
        }
        Alert.alert('Could Not Save', data.message || 'Please check your details and try again.');
        setSavingProfile(false);
        return;
      }

      setProfileData({ ...editForm, name: trimmedName, phone: cleanPhone, email: cleanEmail });
      if (u) {
        await AsyncStorage.setItem('user', JSON.stringify({ ...u, name: trimmedName, phone: cleanPhone, email: cleanEmail }));
      }
      closeEditModal();
    } catch {
      Alert.alert('Error', 'Could not save profile changes. Please try again.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveNewAddress = async () => {
    if (!newAddress.addressLine.trim()) {
      Alert.alert('Missing Address', 'Please enter your full address.');
      return;
    }
    try {
      const userStr = await AsyncStorage.getItem('user');
      const u = userStr ? JSON.parse(userStr) : null;
      const token = u?.token || (await AsyncStorage.getItem('token'));
      const res = await fetch(`${BASE_URL}/api/addresses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(newAddress),
      });
      const data = await res.json();
      if (data.success && data.address) {
        setAddresses((prev) => [data.address, ...prev]);
        setNewAddress({ label: 'Home', addressLine: '', landmark: '' });
      }
    } catch {
      Alert.alert('Error', 'Failed to save address.');
    }
  };

  const handleDeleteAddress = async (id: string) => {
    try {
      const userStr = await AsyncStorage.getItem('user');
      const u = userStr ? JSON.parse(userStr) : null;
      const token = u?.token || (await AsyncStorage.getItem('token'));
      await fetch(`${BASE_URL}/api/addresses/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      setAddresses((prev) => prev.filter((a) => a.id !== id));
    } catch {}
  };

  const handleLogout = async () => {
    await AsyncStorage.clear();
    navigation.replace('Auth');
  };

  const renderPrimaryContact = () => {
    if (loginMethod === 'GOOGLE' || loginMethod === 'EMAIL') {
      return (
        <View style={{ alignItems: 'center', marginBottom: 14 }}>
          <View style={styles.contactPill}>
            <Ionicons name={loginMethod === 'GOOGLE' ? 'logo-google' : 'mail-outline'} size={14} color="#1d4ed8" />
            <Text style={styles.contactPillText}>{profileData.email || 'Email not set'}</Text>
          </View>
          <Text style={styles.secondaryContactText}>
            {profileData.phone ? `Phone: ${profileData.phone}` : 'Phone: Not added (tap pencil to add)'}
          </Text>
        </View>
      );
    }
    return (
      <View style={{ alignItems: 'center', marginBottom: 14 }}>
        <View style={styles.contactPill}>
          <Ionicons name="call-outline" size={14} color="#1d4ed8" />
          <Text style={styles.contactPillText}>{profileData.phone || 'Phone not added'}</Text>
        </View>
        <Text style={styles.secondaryContactText}>
          {profileData.email ? `Email: ${profileData.email}` : 'Email: Not added (tap pencil to add)'}
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color="#0f172a" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>My Profile</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.profileCard}>
          <View style={styles.avatarWrapper}>
            <View style={styles.avatarContainer}>
              {profileImage ? (
                <Image source={{ uri: profileImage }} style={{ width: '100%', height: '100%', borderRadius: 40 }} />
              ) : (
                <Text style={styles.avatarText}>{profileData.name.charAt(0).toUpperCase()}</Text>
              )}
            </View>
            <TouchableOpacity style={styles.editAvatarBtn} onPress={pickImage}>
              <Ionicons name="camera" size={16} color="#fff" />
            </TouchableOpacity>
          </View>

          <View style={styles.nameRow}>
            <Text style={styles.userName}>{profileData.name}</Text>
            <TouchableOpacity onPress={openEditModal} style={{ marginLeft: 8, padding: 4 }}>
              <Ionicons name="pencil" size={20} color="#1d4ed8" />
            </TouchableOpacity>
          </View>

          {renderPrimaryContact()}

          <View style={styles.uhidBadge}>
            <Text style={styles.uhidText}>UHID: {profileData.uhid}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>
              {userRole === 'NURSE' ? 'Professional Details' : 'Medical History'}
            </Text>
            <TouchableOpacity onPress={openEditModal}>
              <Text style={{ color: '#1d4ed8', fontWeight: '700' }}>Edit</Text>
            </TouchableOpacity>
          </View>
          {userRole === 'NURSE' ? (
            <View style={styles.medicalCard}>
              <View style={styles.medicalHeader}>
                <Ionicons name="medical" size={24} color="#0f766e" />
                <Text style={[styles.medicalTitle, { color: '#0f766e' }]}>Professional Details</Text>
              </View>

              <View style={styles.medicalRow}>
                <View style={styles.medicalItem}>
                  <Text style={styles.medicalLabel}>License #</Text>
                  <Text style={styles.medicalValue}>{profileData.license}</Text>
                </View>
                <View style={styles.medicalItem}>
                  <Text style={styles.medicalLabel}>Education</Text>
                  <Text style={styles.medicalValue}>{profileData.education}</Text>
                </View>
              </View>

              <View style={[styles.medicalRow, { borderBottomWidth: 0, paddingBottom: 0 }]}>
                <View style={styles.medicalItem}>
                  <Text style={styles.medicalLabel}>Experience</Text>
                  <Text style={styles.medicalValue}>{profileData.experience}</Text>
                </View>
                <View style={styles.medicalItem}>
                  <Text style={styles.medicalLabel}>Availability</Text>
                  <Text style={styles.medicalValue}>{profileData.availability}</Text>
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.medicalCard}>
              <View style={styles.medicalHeader}>
                <Ionicons name="medical" size={24} color="#ef4444" />
                <Text style={styles.medicalTitle}>Medical Details</Text>
              </View>

              <View style={styles.medicalRow}>
                <View style={styles.medicalItem}>
                  <Text style={styles.medicalLabel}>Blood Type</Text>
                  <Text style={styles.medicalValue}>{profileData.bloodType}</Text>
                </View>
                <View style={styles.medicalItem}>
                  <Text style={styles.medicalLabel}>Weight</Text>
                  <Text style={styles.medicalValue}>{profileData.weight}</Text>
                </View>
              </View>

              <View style={[styles.medicalRow, { borderBottomWidth: 0, paddingBottom: 0 }]}>
                <View style={styles.medicalItem}>
                  <Text style={styles.medicalLabel}>Allergies</Text>
                  <Text style={styles.medicalValue}>{profileData.allergies}</Text>
                </View>
                <View style={[styles.medicalItem, { flex: 1 }]}>
                  <Text style={styles.medicalLabel}>ABHA ID (Ayushman Bharat)</Text>
                  <Text style={[styles.medicalValue, { color: '#059669' }]}>{profileData.abhaId}</Text>
                </View>
              </View>
            </View>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account</Text>

          <TouchableOpacity style={styles.menuItem} onPress={() => navigation.navigate('BookingHistory')}>
            <View style={styles.menuItemLeft}>
              <View style={[styles.iconBox, { backgroundColor: '#e0e7ff' }]}>
                <Ionicons name="time-outline" size={20} color="#4f46e5" />
              </View>
              <Text style={styles.menuItemText}>Booking History</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#cbd5e1" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => {
              fetchAddresses();
              setAddressesModalVisible(true);
            }}
          >
            <View style={styles.menuItemLeft}>
              <View style={[styles.iconBox, { backgroundColor: '#fce7f3' }]}>
                <Ionicons name="location-outline" size={20} color="#db2777" />
              </View>
              <Text style={styles.menuItemText}>Saved Addresses ({addresses.length})</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#cbd5e1" />
          </TouchableOpacity>

          {userRole === 'NURSE' ? (
            <TouchableOpacity style={styles.menuItem} onPress={() => navigation.navigate('NurseDocument')}>
              <View style={styles.menuItemLeft}>
                <View style={[styles.iconBox, { backgroundColor: '#dcfce7' }]}>
                  <Ionicons name="shield-checkmark-outline" size={20} color="#16a34a" />
                </View>
                <Text style={styles.menuItemText}>Verification & Receiving</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#cbd5e1" />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={styles.menuItem} onPress={() => navigation.navigate('Payment')}>
              <View style={styles.menuItemLeft}>
                <View style={[styles.iconBox, { backgroundColor: '#fef3c7' }]}>
                  <Ionicons name="wallet-outline" size={20} color="#d97706" />
                </View>
                <Text style={styles.menuItemText}>Payment Methods & Wallet</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#cbd5e1" />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Support</Text>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => Linking.openURL('https://nursegohealthcarecompany.com')}
          >
            <View style={styles.menuItemLeft}>
              <View style={[styles.iconBox, { backgroundColor: '#dcfce7' }]}>
                <Ionicons name="globe-outline" size={20} color="#16a34a" />
              </View>
              <Text style={styles.menuItemText}>NurseGo Support</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#cbd5e1" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={() => navigation.navigate('Terms')}>
            <View style={styles.menuItemLeft}>
              <View style={[styles.iconBox, { backgroundColor: '#e0f2fe' }]}>
                <Ionicons name="document-text-outline" size={20} color="#0284c7" />
              </View>
              <Text style={styles.menuItemText}>Terms & Conditions</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#cbd5e1" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={() => navigation.navigate('Policies')}>
            <View style={styles.menuItemLeft}>
              <View style={[styles.iconBox, { backgroundColor: '#f3e8ff' }]}>
                <Ionicons name="shield-checkmark-outline" size={20} color="#9333ea" />
              </View>
              <Text style={styles.menuItemText}>Legal & Policies</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#cbd5e1" />
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={20} color="#ef4444" style={{ marginRight: 8 }} />
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>
      </ScrollView>

      <FeatureUnavailableModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        title={modalData.title}
        message={modalData.message}
      />

      {/* Full-Screen Glitch-Free Edit Profile Modal */}
      <Modal
        visible={editModalVisible}
        animationType="fade"
        transparent={false}
        statusBarTranslucent={false}
        onRequestClose={closeEditModal}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: '#ffffff' }}>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View style={[styles.fullModalHeader, { paddingTop: Math.max(insets.top * 0.25, 12) }]}>
              <TouchableOpacity onPress={closeEditModal} style={styles.modalBackCircle}>
                <Ionicons name="arrow-back" size={22} color="#0f172a" />
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Edit Profile</Text>
              <TouchableOpacity onPress={closeEditModal} style={styles.modalBackCircle}>
                <Ionicons name="close" size={22} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 28 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={true}
            >
              {/* Basic Name Section */}
              <View style={styles.editGroupCard}>
                <Text style={styles.groupHeading}>Personal Identity</Text>
                <Text style={[styles.inputLabel, { marginTop: 4 }]}>Full Name *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter your full name"
                  placeholderTextColor="#64748b"
                  value={editForm.name}
                  onChangeText={(text) => setEditForm({ ...editForm, name: text })}
                />
              </View>

              {/* Separate Login-Method Contact Sections */}
              {loginMethod === 'GOOGLE' || loginMethod === 'EMAIL' ? (
                <View style={styles.editGroupCard}>
                  <View style={styles.loginBadgeRow}>
                    <Ionicons
                      name={loginMethod === 'GOOGLE' ? 'logo-google' : 'mail'}
                      size={16}
                      color="#1d4ed8"
                    />
                    <Text style={styles.loginBadgeText}>
                      {loginMethod === 'GOOGLE' ? 'Logged in via Google' : 'Logged in via Email'}
                    </Text>
                  </View>

                  <Text style={styles.inputLabel}>
                    Email Address {loginMethod === 'GOOGLE' ? '(Linked Google Account)' : '*'}
                  </Text>
                  <TextInput
                    style={[styles.input, loginMethod === 'GOOGLE' && styles.readOnlyInput]}
                    placeholder="your@email.com"
                    placeholderTextColor="#64748b"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    editable={loginMethod !== 'GOOGLE'}
                    value={editForm.email}
                    onChangeText={(text) => setEditForm({ ...editForm, email: text })}
                  />

                  <Text style={styles.inputLabel}>Mobile Phone Number (Optional)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Add 10-digit mobile number"
                    placeholderTextColor="#64748b"
                    keyboardType="phone-pad"
                    value={editForm.phone}
                    onChangeText={(text) => setEditForm({ ...editForm, phone: text })}
                  />
                </View>
              ) : (
                <View style={styles.editGroupCard}>
                  <View style={styles.loginBadgeRow}>
                    <Ionicons name="call" size={16} color="#0f766e" />
                    <Text style={[styles.loginBadgeText, { color: '#0f766e' }]}>
                      Logged in via Mobile OTP
                    </Text>
                  </View>

                  <Text style={styles.inputLabel}>Phone Number</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="10-digit mobile number"
                    placeholderTextColor="#64748b"
                    keyboardType="phone-pad"
                    value={editForm.phone}
                    onChangeText={(text) => setEditForm({ ...editForm, phone: text })}
                  />

                  <Text style={styles.inputLabel}>Email Address (Optional)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Add email address for receipts"
                    placeholderTextColor="#64748b"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    value={editForm.email}
                    onChangeText={(text) => setEditForm({ ...editForm, email: text })}
                  />
                </View>
              )}

              {/* Role-Specific Medical / Professional Section */}
              <View style={styles.editGroupCard}>
                {userRole === 'NURSE' ? (
                  <>
                    <Text style={styles.groupHeading}>Professional Details</Text>
                    <Text style={[styles.inputLabel, { marginTop: 4 }]}>Medical License #</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="License #"
                      placeholderTextColor="#64748b"
                      value={editForm.license}
                      onChangeText={(text) => setEditForm({ ...editForm, license: text })}
                    />

                    <Text style={styles.inputLabel}>Highest Education</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Degree / Diploma"
                      placeholderTextColor="#64748b"
                      value={editForm.education}
                      onChangeText={(text) => setEditForm({ ...editForm, education: text })}
                    />

                    <Text style={styles.inputLabel}>Years of Experience</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Years"
                      placeholderTextColor="#64748b"
                      keyboardType="numeric"
                      value={editForm.experience}
                      onChangeText={(text) => setEditForm({ ...editForm, experience: text })}
                    />

                    <Text style={styles.inputLabel}>Working Availability</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="e.g. 9 AM - 9 PM"
                      placeholderTextColor="#64748b"
                      value={editForm.availability}
                      onChangeText={(text) => setEditForm({ ...editForm, availability: text })}
                    />
                  </>
                ) : (
                  <>
                    <Text style={styles.groupHeading}>Medical Details</Text>
                    <Text style={[styles.inputLabel, { marginTop: 4 }]}>Blood Type</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="e.g. O+"
                      placeholderTextColor="#64748b"
                      value={editForm.bloodType}
                      onChangeText={(text) => setEditForm({ ...editForm, bloodType: text })}
                    />

                    <Text style={styles.inputLabel}>Allergies</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Any allergies"
                      placeholderTextColor="#64748b"
                      value={editForm.allergies}
                      onChangeText={(text) => setEditForm({ ...editForm, allergies: text })}
                    />

                    <Text style={styles.inputLabel}>Weight</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="e.g. 68 kg"
                      placeholderTextColor="#64748b"
                      value={editForm.weight}
                      onChangeText={(text) => setEditForm({ ...editForm, weight: text })}
                    />

                    <Text style={styles.inputLabel}>ABHA ID (Ayushman Bharat)</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="ABHA-XXXX-XXXX-XXXX"
                      placeholderTextColor="#64748b"
                      value={editForm.abhaId}
                      onChangeText={(text) => setEditForm({ ...editForm, abhaId: text })}
                    />
                  </>
                )}
              </View>
            </ScrollView>

            <View style={[styles.fullModalFooter, { paddingBottom: Math.max(insets.bottom, 16) }]}>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSaveProfile} disabled={savingProfile}>
                <Text style={styles.saveBtnText}>{savingProfile ? 'Saving...' : 'Save Changes'}</Text>
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      {/* Full-Screen Saved Addresses Modal */}
      <Modal
        visible={addressesModalVisible}
        animationType="fade"
        transparent={false}
        statusBarTranslucent={false}
        onRequestClose={closeAddressesModal}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: '#ffffff' }}>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View style={[styles.fullModalHeader, { paddingTop: Math.max(insets.top * 0.25, 12) }]}>
              <TouchableOpacity onPress={closeAddressesModal} style={styles.modalBackCircle}>
                <Ionicons name="arrow-back" size={22} color="#0f172a" />
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Saved Addresses</Text>
              <TouchableOpacity onPress={closeAddressesModal} style={styles.modalBackCircle}>
                <Ionicons name="close" size={22} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24 }}
              keyboardShouldPersistTaps="handled"
            >
              {addresses.length === 0 ? (
                <Text style={{ color: '#64748b', textAlign: 'center', paddingVertical: 16 }}>
                  No saved addresses yet. Add one below for faster bookings.
                </Text>
              ) : (
                addresses.map((addr) => (
                  <View
                    key={addr.id}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      backgroundColor: '#f8fafc',
                      padding: 12,
                      borderRadius: 12,
                      marginBottom: 8,
                      borderWidth: 1,
                      borderColor: '#e2e8f0',
                    }}
                  >
                    <Ionicons name="location" size={18} color="#1d4ed8" />
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={{ fontWeight: '700', color: '#0f172a' }}>{addr.label}</Text>
                      <Text style={{ fontSize: 13, color: '#475569' }}>{addr.addressLine}</Text>
                      {addr.landmark ? (
                        <Text style={{ fontSize: 12, color: '#94a3b8' }}>Landmark: {addr.landmark}</Text>
                      ) : null}
                    </View>
                    <TouchableOpacity onPress={() => handleDeleteAddress(addr.id)}>
                      <Ionicons name="trash-outline" size={18} color="#ef4444" />
                    </TouchableOpacity>
                  </View>
                ))
              )}

              <View style={[styles.editGroupCard, { marginTop: 12 }]}>
                <Text style={styles.groupHeading}>Add New Address</Text>
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                  {['Home', 'Work', 'Parents'].map((lbl) => (
                    <TouchableOpacity
                      key={lbl}
                      onPress={() => setNewAddress({ ...newAddress, label: lbl })}
                      style={{
                        paddingHorizontal: 14,
                        paddingVertical: 7,
                        borderRadius: 16,
                        backgroundColor: newAddress.label === lbl ? '#1d4ed8' : '#f1f5f9',
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: newAddress.label === lbl ? '#fff' : '#475569' }}>
                        {lbl}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput
                  style={[styles.input, { marginBottom: 10 }]}
                  placeholder="House No, Street, Sector, City *"
                  placeholderTextColor="#64748b"
                  value={newAddress.addressLine}
                  onChangeText={(t) => setNewAddress({ ...newAddress, addressLine: t })}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Landmark (Optional)"
                  placeholderTextColor="#64748b"
                  value={newAddress.landmark}
                  onChangeText={(t) => setNewAddress({ ...newAddress, landmark: t })}
                />
              </View>
            </ScrollView>

            <View style={[styles.fullModalFooter, { paddingBottom: Math.max(insets.bottom, 16) }]}>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSaveNewAddress}>
                <Text style={styles.saveBtnText}>Save Address</Text>
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  scrollView: { flex: 1 },
  scrollContent: { padding: 24, maxWidth: 600, width: '100%', alignSelf: 'center', paddingBottom: 60 },

  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 32 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  headerTitle: { fontSize: 20, fontWeight: '800', color: '#0f172a' },

  profileCard: { backgroundColor: '#fff', borderRadius: 24, padding: 24, alignItems: 'center', marginBottom: 32, shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.05, shadowRadius: 20, elevation: 5 },
  avatarWrapper: { position: 'relative', marginBottom: 16 },
  avatarContainer: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#1d4ed8', alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: '#eff6ff' },
  avatarText: { fontSize: 32, fontWeight: '900', color: '#fff' },
  editAvatarBtn: { position: 'absolute', bottom: 0, right: 0, backgroundColor: '#1d4ed8', width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff' },
  nameRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  userName: { fontSize: 24, fontWeight: '900', color: '#0f172a' },
  contactPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#eff6ff', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, marginBottom: 6 },
  contactPillText: { fontSize: 14, fontWeight: '700', color: '#1e3a8a' },
  secondaryContactText: { fontSize: 13, color: '#64748b', fontWeight: '500' },

  uhidBadge: { backgroundColor: '#f1f5f9', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12 },
  uhidText: { color: '#475569', fontWeight: '800', fontSize: 14, letterSpacing: 1 },

  section: { marginBottom: 32 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a', marginBottom: 16 },

  medicalGrid: { flexDirection: 'row', gap: 12 },
  medicalBox: { flex: 1, backgroundColor: '#fff', padding: 16, borderRadius: 16, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.02, shadowRadius: 8, elevation: 1 },
  medicalLabel: { fontSize: 13, color: '#64748b', fontWeight: '500', marginBottom: 4 },
  medicalValue: { fontSize: 16, color: '#ef4444', fontWeight: '800' },

  menuItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fff', padding: 16, borderRadius: 16, marginBottom: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.02, shadowRadius: 8, elevation: 1 },
  menuItemLeft: { flexDirection: 'row', alignItems: 'center' },
  iconBox: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginRight: 16 },
  menuItemText: { fontSize: 16, fontWeight: '600', color: '#334155' },

  logoutButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fee2e2', padding: 16, borderRadius: 16, marginTop: 16 },
  logoutText: { color: '#ef4444', fontSize: 16, fontWeight: '600' },
  medicalCard: { backgroundColor: '#f0fdf4', borderRadius: 16, padding: 16, marginBottom: 20, borderWidth: 1, borderColor: '#dcfce7' },
  medicalHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  medicalTitle: { fontSize: 18, fontWeight: '700', color: '#0f766e', marginLeft: 8 },
  medicalRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  medicalItem: { flex: 1 },

  fullModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 14,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  modalBackCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: { fontSize: 19, fontWeight: '800', color: '#0f172a' },
  editGroupCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 18,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  groupHeading: { fontSize: 15, fontWeight: '800', color: '#0f172a', marginBottom: 10 },
  loginBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#eff6ff',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    marginBottom: 10,
  },
  loginBadgeText: { fontSize: 12, fontWeight: '700', color: '#1d4ed8' },
  inputLabel: { fontSize: 13, fontWeight: '700', color: '#475569', marginBottom: 6, marginTop: 12 },
  input: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    fontSize: 15,
    fontWeight: '500',
    color: '#0f172a',
  },
  readOnlyInput: {
    backgroundColor: '#f1f5f9',
    color: '#64748b',
  },
  fullModalFooter: {
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  saveBtn: { backgroundColor: '#1d4ed8', paddingVertical: 16, borderRadius: 14, alignItems: 'center' },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
