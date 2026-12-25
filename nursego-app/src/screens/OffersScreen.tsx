import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, ActivityIndicator, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://nursenow.onrender.com';

export default function OffersScreen({ navigation }: any) {
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadBenefits = async () => {
    setLoading(true);
    try {
      const userStr = await AsyncStorage.getItem('user');
      const user = userStr ? JSON.parse(userStr) : null;
      const token = user?.token || (await AsyncStorage.getItem('token'));
      if (user?.isSubscribed) setIsSubscribed(true);
      if (token) {
        const res = await fetch(`${BASE_URL}/api/payments/wallet`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (data.success) setIsSubscribed(Boolean(data.isSubscribed));
      }
    } catch (e) {
      console.error('Failed to fetch benefits:', e);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadBenefits();
    }, [])
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#0f172a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Member Benefits & Offers</Text>
      </View>

      <ScrollView contentContainerStyle={styles.list}>
        {loading ? (
          <ActivityIndicator size="large" color="#1d4ed8" style={{ marginTop: 40 }} />
        ) : isSubscribed ? (
          <View style={[styles.card, { borderColor: '#10b981', borderWidth: 1.5 }]}>
            <View style={styles.cardHeader}>
              <Ionicons name="checkmark-circle" size={24} color="#10b981" />
              <Text style={styles.cardTitle}>NurseGo Care+ Active</Text>
            </View>
            <Text style={styles.cardDesc}>
              Your Care+ membership is active. You receive a 10% automatic member discount on home nursing bookings and priority nurse matching at checkout.
            </Text>
            <View style={[styles.codeContainer, { backgroundColor: '#dcfce7' }]}>
              <Text style={[styles.codeText, { color: '#15803d' }]}>10% Automatic Discount Applied at Checkout</Text>
            </View>
          </View>
        ) : (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="pricetag-outline" size={24} color="#1d4ed8" />
              <Text style={styles.cardTitle}>No Active Promo Campaigns</Text>
            </View>
            <Text style={styles.cardDesc}>
              There are no coupon codes active right now. Upgrade to NurseGo Care+ to unlock a 10% automatic discount on every home nursing booking and priority matching.
            </Text>
            <TouchableOpacity
              style={styles.ctaButton}
              onPress={() => navigation.navigate('Subscription')}
            >
              <Text style={styles.ctaText}>View NurseGo Care+ Plan</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  backButton: { padding: 8, marginRight: 8 },
  headerTitle: { fontSize: 20, fontWeight: '700', color: '#0f172a' },
  list: { padding: 16 },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 20, marginBottom: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 2 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  cardTitle: { fontSize: 18, fontWeight: '700', color: '#0f172a', marginLeft: 8 },
  cardDesc: { fontSize: 14, color: '#475569', marginBottom: 16, lineHeight: 20 },
  codeContainer: { backgroundColor: '#f0fdfa', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, alignSelf: 'flex-start' },
  codeText: { fontSize: 13, fontWeight: '700', color: '#0f766e' },
  ctaButton: { backgroundColor: '#1d4ed8', paddingVertical: 12, paddingHorizontal: 18, borderRadius: 12, alignItems: 'center' },
  ctaText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
