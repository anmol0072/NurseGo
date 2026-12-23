import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Alert, StyleSheet, TextInput, Platform, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://nursenow.onrender.com';

interface UploadedDoc {
  url: string;
  name: string;
}

export default function NurseDocumentScreen({ navigation }: any) {
  const [docs, setDocs] = useState<{
    aadhar: UploadedDoc | null;
    incDiploma: UploadedDoc | null;
    degree: UploadedDoc | null;
  }>({
    aadhar: null,
    incDiploma: null,
    degree: null,
  });

  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [incNumber, setIncNumber] = useState('');
  const [experience, setExperience] = useState('');
  const [skills, setSkills] = useState('');

  const [bankDetails, setBankDetails] = useState({
    accountName: '',
    accountNumber: '',
    ifsc: '',
  });

  useEffect(() => {
    const loadExisting = async () => {
      try {
        const userStr = await AsyncStorage.getItem('user');
        const u = userStr ? JSON.parse(userStr) : null;
        if (!u?.id) return;
        if (u.incRegistrationNumber) setIncNumber(u.incRegistrationNumber);
        if (u.experience) setExperience(String(u.experience));
        if (u.skills) setSkills(u.skills);

        const res = await fetch(`${BASE_URL}/api/documents/${u.id}`);
        const data = await res.json();
        if (data.success && Array.isArray(data.data)) {
          const next = { aadhar: null as UploadedDoc | null, incDiploma: null as UploadedDoc | null, degree: null as UploadedDoc | null };
          for (const d of data.data) {
            if (d.type === 'Aadhar Card') next.aadhar = { url: d.url, name: 'Uploaded Aadhar' };
            if (d.type === 'INC Diploma') next.incDiploma = { url: d.url, name: 'Uploaded INC Diploma' };
            if (d.type === 'Nursing Degree') next.degree = { url: d.url, name: 'Uploaded Nursing Degree' };
          }
          setDocs(next);
        }
      } catch {}
    };
    loadExisting();
  }, []);

  const DOC_LABELS: Record<'aadhar' | 'incDiploma' | 'degree', string> = {
    aadhar: 'Aadhar Card',
    incDiploma: 'INC Diploma',
    degree: 'Nursing Degree',
  };

  const handleUpload = async (docType: 'aadhar' | 'incDiploma' | 'degree') => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ['image/*', 'application/pdf'],
        copyToCacheDirectory: true,
      });
      if (picked.canceled || !picked.assets?.length) return;
      const asset = picked.assets[0];

      setUploadingKey(docType);
      const userStr = await AsyncStorage.getItem('user');
      const u = userStr ? JSON.parse(userStr) : null;
      const token = u?.token || (await AsyncStorage.getItem('token'));
      if (!u?.id || !token) {
        Alert.alert('Session Expired', 'Please sign in again before uploading documents.');
        return;
      }

      const formData = new FormData();
      formData.append('prescription', {
        uri: Platform.OS === 'ios' ? asset.uri.replace('file://', '') : asset.uri,
        type: asset.mimeType || 'image/jpeg',
        name: asset.name || `${docType}.jpg`,
      } as any);

      const upRes = await fetch(`${BASE_URL}/api/upload`, { method: 'POST', body: formData });
      const upData = await upRes.json();
      if (!upData.success || !upData.url) {
        Alert.alert('Upload Failed', upData.message || 'Could not upload file to server.');
        return;
      }

      const docRes = await fetch(`${BASE_URL}/api/documents`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          userId: u.id,
          type: DOC_LABELS[docType],
          url: upData.url,
        }),
      });
      const docData = await docRes.json();
      if (!docData.success) {
        Alert.alert('Save Error', docData.message || 'File uploaded but failed to save document record.');
        return;
      }

      setDocs((prev) => ({
        ...prev,
        [docType]: { url: upData.url, name: asset.name || DOC_LABELS[docType] },
      }));
    } catch {
      Alert.alert('Upload Error', 'Failed to upload document. Please check your connection.');
    } finally {
      setUploadingKey(null);
    }
  };

  const handleSubmit = async () => {
    if (!docs.aadhar || !docs.incDiploma) {
      Alert.alert('Incomplete', 'Please upload both Aadhar Card and INC Diploma.');
      return;
    }
    if (!incNumber.trim()) {
      Alert.alert('Incomplete', 'Please enter your INC Registration Number.');
      return;
    }
    if (!bankDetails.accountName.trim() || !bankDetails.accountNumber.trim() || !bankDetails.ifsc.trim()) {
      Alert.alert('Incomplete', 'Please provide complete bank details to receive your earnings.');
      return;
    }

    setSubmitting(true);
    try {
      const userStr = await AsyncStorage.getItem('user');
      const u = userStr ? JSON.parse(userStr) : null;
      const token = u?.token || (await AsyncStorage.getItem('token'));

      if (token) {
        const res = await fetch(`${BASE_URL}/api/auth/me`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            incRegistrationNumber: incNumber.trim(),
            experience: experience.trim() ? Number(experience) : undefined,
            skills: skills.trim() || undefined,
          }),
        });
        const data = await res.json();
        if (data.success && data.user && u) {
          await AsyncStorage.setItem('user', JSON.stringify({ ...u, ...data.user }));
        }
      }

      await AsyncStorage.setItem('nurse_bank_details', JSON.stringify(bankDetails));

      Alert.alert(
        'Submitted for Approval',
        'Your KYC documents and nurse registration details have been saved for admin verification.',
        [
          {
            text: 'Done',
            onPress: () => {
              if (navigation.canGoBack()) {
                navigation.goBack();
              } else {
                navigation.replace('Nurse');
              }
            },
          },
        ]
      );
    } catch {
      Alert.alert('Error', 'Could not save verification details. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        <View style={styles.headerContainer}>
          <TouchableOpacity onPress={() => navigation.canGoBack() && navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color="#0f172a" />
          </TouchableOpacity>
          <Text style={styles.title}>Verification &amp; Receiving</Text>
          <Text style={styles.subtitle}>Upload real KYC documents, INC registration, and bank details for admin approval.</Text>
        </View>

        <Text style={styles.sectionHeading}>Professional Credentials</Text>
        <View style={[styles.card, { marginBottom: 24 }]}>
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>INC Registration Number <Text style={styles.mandatory}>*</Text></Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. INC-PB-2021-48219"
              placeholderTextColor="#94a3b8"
              autoCapitalize="characters"
              value={incNumber}
              onChangeText={setIncNumber}
            />
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Years of Experience</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. 3"
              placeholderTextColor="#94a3b8"
              keyboardType="numeric"
              value={experience}
              onChangeText={setExperience}
            />
          </View>
          <View style={[styles.inputGroup, { marginBottom: 0 }]}>
            <Text style={styles.inputLabel}>Specialties / Skills</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. IV Therapy, Wound Dressing, ICU Care"
              placeholderTextColor="#94a3b8"
              value={skills}
              onChangeText={setSkills}
            />
          </View>
        </View>

        <Text style={styles.sectionHeading}>KYC Documents</Text>
        <View style={styles.card}>
          
          <View style={styles.docItem}>
            <View style={styles.docInfo}>
              <Text style={styles.docTitle}>Aadhar Card <Text style={styles.mandatory}>*</Text></Text>
              <Text style={styles.docStatus}>{docs.aadhar ? `✅ ${docs.aadhar.name}` : 'Pending'}</Text>
            </View>
            <TouchableOpacity 
              style={[styles.uploadBtn, docs.aadhar && styles.uploadedBtn]} 
              onPress={() => handleUpload('aadhar')}
              disabled={uploadingKey !== null}
            >
              {uploadingKey === 'aadhar' ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.uploadBtnText}>{docs.aadhar ? 'Replace' : 'Upload'}</Text>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.docItem}>
            <View style={styles.docInfo}>
              <Text style={styles.docTitle}>INC Diploma <Text style={styles.mandatory}>*</Text></Text>
              <Text style={styles.docStatus}>{docs.incDiploma ? `✅ ${docs.incDiploma.name}` : 'Pending'}</Text>
            </View>
            <TouchableOpacity 
              style={[styles.uploadBtn, docs.incDiploma && styles.uploadedBtn]} 
              onPress={() => handleUpload('incDiploma')}
              disabled={uploadingKey !== null}
            >
              {uploadingKey === 'incDiploma' ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.uploadBtnText}>{docs.incDiploma ? 'Replace' : 'Upload'}</Text>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.docItem}>
            <View style={styles.docInfo}>
              <Text style={styles.docTitle}>Nursing Degree</Text>
              <Text style={styles.docStatus}>{docs.degree ? `✅ ${docs.degree.name}` : 'Optional'}</Text>
            </View>
            <TouchableOpacity 
              style={[styles.uploadBtn, docs.degree && styles.uploadedBtn]} 
              onPress={() => handleUpload('degree')}
              disabled={uploadingKey !== null}
            >
              {uploadingKey === 'degree' ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.uploadBtnText}>{docs.degree ? 'Replace' : 'Upload'}</Text>
              )}
            </TouchableOpacity>
          </View>

        </View>

        <Text style={[styles.sectionHeading, { marginTop: 24 }]}>Bank Details (Receiving)</Text>
        <View style={styles.card}>
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Account Holder Name</Text>
            <TextInput 
              style={styles.input} 
              placeholder="As per bank records"
              placeholderTextColor="#94a3b8"
              value={bankDetails.accountName}
              onChangeText={(text) => setBankDetails(prev => ({ ...prev, accountName: text }))}
            />
          </View>
          
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Account Number</Text>
            <TextInput 
              style={styles.input} 
              placeholder="e.g. 123456789012"
              placeholderTextColor="#94a3b8"
              keyboardType="numeric"
              value={bankDetails.accountNumber}
              onChangeText={(text) => setBankDetails(prev => ({ ...prev, accountNumber: text }))}
            />
          </View>
          
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>IFSC Code</Text>
            <TextInput 
              style={styles.input} 
              placeholder="e.g. HDFC0001234"
              placeholderTextColor="#94a3b8"
              autoCapitalize="characters"
              value={bankDetails.ifsc}
              onChangeText={(text) => setBankDetails(prev => ({ ...prev, ifsc: text }))}
            />
          </View>
        </View>

        <TouchableOpacity style={[styles.primaryButton, submitting && { opacity: 0.7 }]} onPress={handleSubmit} disabled={submitting}>
          <Text style={styles.primaryButtonText}>{submitting ? 'Submitting...' : 'Submit Details'}</Text>
        </TouchableOpacity>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 24,
    maxWidth: 600,
    width: '100%',
    alignSelf: 'center',
    paddingBottom: 60,
  },
  headerContainer: {
    marginBottom: 24,
    marginTop: 10,
  },
  backBtn: {
    paddingVertical: 8,
    marginBottom: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    color: '#1e293b',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 15,
    color: '#64748b',
    marginTop: 8,
    fontWeight: '500',
    lineHeight: 22,
  },
  sectionHeading: {
    fontSize: 18,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 12,
    marginLeft: 4,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.05,
    shadowRadius: 20,
    elevation: 5,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.02)',
  },
  docItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  docInfo: {
    flex: 1,
  },
  docTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#334155',
  },
  mandatory: {
    color: '#ef4444',
  },
  docStatus: {
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 4,
    fontWeight: '600',
  },
  uploadBtn: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  uploadedBtn: {
    backgroundColor: '#ccfbf1',
  },
  uploadBtnText: {
    color: '#0f766e',
    fontWeight: '700',
    fontSize: 14,
  },
  primaryButton: {
    backgroundColor: '#0f766e',
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: 'center',
    marginTop: 32,
    shadowColor: '#0f766e',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    color: '#0f172a',
  },
});
