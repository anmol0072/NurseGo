import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, Share } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function ReferralScreen({ navigation }: any) {
  const [uhidCode, setUhidCode] = useState<string>('');
  const [userName, setUserName] = useState<string>('a NurseGo member');

  useEffect(() => {
    (async () => {
      try {
        const userStr = await AsyncStorage.getItem('user');
        if (userStr) {
          const u = JSON.parse(userStr);
          if (u?.uhid) setUhidCode(u.uhid);
          else if (u?.id) setUhidCode(`NG-${String(u.id).slice(0, 8).toUpperCase()}`);
          if (u?.name && u.name !== 'New User') setUserName(u.name);
        }
      } catch (e) {
        console.error('Failed to load referral UHID:', e);
      }
    })();
  }, []);

  const handleShare = async () => {
    try {
      const uhidLine = uhidCode ? ` My NurseGo ID is ${uhidCode} (you can also link family accounts inside Family Dashboard).` : '';
      await Share.share({
        message: `${userName} invited you to try NurseGo Healthcare for verified at-home nursing care.${uhidLine} Learn more or download the app at https://nursegohealthcarecompany.com`,
      });
    } catch (error) {
      console.log('Error sharing', error);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#0f172a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Invite Family & Friends</Text>
      </View>
      <View style={styles.content}>
        <Ionicons name="share-social-outline" size={76} color="#1d4ed8" style={styles.icon} />
        <Text style={styles.title}>Share NurseGo Healthcare</Text>
        <Text style={styles.subtitle}>
          Invite friends and family to book verified home nursing care on NurseGo. Share your UHID so family members can also link profiles in Family Dashboard.
        </Text>
        {uhidCode ? (
          <View style={styles.codeBox}>
            <Text style={styles.codeLabel}>YOUR NURSEGO UHID</Text>
            <Text style={styles.codeText}>{uhidCode}</Text>
          </View>
        ) : null}
        <TouchableOpacity style={styles.shareButton} onPress={handleShare}>
          <Ionicons name="share-social-outline" size={20} color="#fff" style={{ marginRight: 8 }} />
          <Text style={styles.shareButtonText}>Share NurseGo Invite</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  backButton: { padding: 8, marginRight: 8 },
  headerTitle: { fontSize: 20, fontWeight: '700', color: '#0f172a' },
  content: { flex: 1, alignItems: 'center', padding: 24, justifyContent: 'center' },
  icon: { marginBottom: 24 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#0f172a', marginBottom: 12, textAlign: 'center' },
  subtitle: { fontSize: 15, color: '#475569', textAlign: 'center', lineHeight: 22, marginBottom: 28 },
  codeBox: { backgroundColor: '#f8fafc', padding: 20, borderRadius: 14, borderWidth: 1, borderColor: '#e2e8f0', width: '100%', alignItems: 'center', marginBottom: 28 },
  codeLabel: { fontSize: 12, fontWeight: '700', color: '#64748b', marginBottom: 8, letterSpacing: 1 },
  codeText: { fontSize: 22, fontWeight: '800', color: '#1d4ed8', letterSpacing: 1 },
  shareButton: { backgroundColor: '#1d4ed8', flexDirection: 'row', alignItems: 'center', paddingVertical: 16, paddingHorizontal: 32, borderRadius: 14, width: '100%', justifyContent: 'center' },
  shareButtonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
});
