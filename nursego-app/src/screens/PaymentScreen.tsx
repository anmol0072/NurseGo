import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, SafeAreaView, Platform, Alert, ActivityIndicator, Modal, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import RazorpayCheckout from 'react-native-razorpay';
import { useFocusEffect } from '@react-navigation/native';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://nursenow.onrender.com';

export default function PaymentScreen({ route, navigation }: any) {
  const insets = useSafeAreaInsets();
  const [selectedMethod, setSelectedMethod] = useState<'upi' | 'card' | 'wallet' | 'cash'>('upi');
  const [processingStatus, setProcessingStatus] = useState<'idle' | 'processing' | 'waking'>('idle');
  const [walletBalance, setWalletBalance] = useState<number>(0);
  const [loadingWallet, setLoadingWallet] = useState(true);

  const [topupModalVisible, setTopupModalVisible] = useState(false);
  const [topupAmount, setTopupAmount] = useState('500');

  const {
    total = 0,
    serviceName = 'Wallet Top-up',
    prescriptionUrl = null,
    isEmergency = false,
    patientLat = null,
    patientLng = null,
    address = null,
    scheduledDate = null,
    scheduledTime = null,
    isSubscriptionFlow = false,
  } = route?.params || {};

  const isCheckoutFlow = total > 0 && !isSubscriptionFlow;

  const fetchWalletBalance = async () => {
    try {
      const userStr = await AsyncStorage.getItem('user');
      const user = userStr ? JSON.parse(userStr) : null;
      const token = user?.token || (await AsyncStorage.getItem('token'));
      if (!token) {
        setWalletBalance(0);
        return;
      }
      const res = await fetch(`${BASE_URL}/api/payments/wallet`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setWalletBalance(Number(data.walletBalance || 0));
        if (user) {
          user.walletBalance = Number(data.walletBalance || 0);
          user.isSubscribed = Boolean(data.isSubscribed);
          await AsyncStorage.setItem('user', JSON.stringify(user));
        }
      }
    } catch (err) {
      console.error('Wallet fetch error:', err);
    } finally {
      setLoadingWallet(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchWalletBalance();
    }, [])
  );

  const openRazorpayGateway = async (
    amountInRupees: number,
    description: string,
    onSuccess: (rzpData: any) => Promise<void>
  ) => {
    const wakeTimeout = setTimeout(() => setProcessingStatus('waking'), 4000);
    try {
      const orderRes = await fetch(`${BASE_URL}/api/payments/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: amountInRupees }),
      });
      const text = await orderRes.text();
      clearTimeout(wakeTimeout);
      let orderData: any;
      try {
        orderData = JSON.parse(text);
      } catch {
        setProcessingStatus('idle');
        Alert.alert('Server Error', 'Invalid response from payment server.');
        return;
      }

      if (orderRes.status !== 200 || !orderData.id) {
        setProcessingStatus('idle');
        Alert.alert('Gateway Error', orderData.error || 'Failed to initialize payment gateway.');
        return;
      }

      const rzpKey = orderData.keyId || process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID || 'rzp_test_Sz6YLxjYCLroG8';

      if (Platform.OS === 'web') {
        const launchWeb = () => {
          if (!(window as any).Razorpay) {
            setProcessingStatus('idle');
            Alert.alert('Script Error', 'Razorpay SDK failed to load.');
            return;
          }
          const rzp = new (window as any).Razorpay({
            key: rzpKey,
            amount: orderData.amount,
            currency: 'INR',
            name: 'NurseGo',
            description,
            order_id: orderData.id,
            handler: async (response: any) => {
              await onSuccess(response);
            },
            modal: { ondismiss: () => setProcessingStatus('idle') },
            theme: { color: '#1d4ed8' },
          });
          rzp.on('payment.failed', (resp: any) => {
            setProcessingStatus('idle');
            Alert.alert('Payment Failed', resp.error?.description || 'Transaction failed');
          });
          rzp.open();
        };

        if ((window as any).Razorpay) {
          launchWeb();
        } else {
          const script = document.createElement('script');
          script.src = 'https://checkout.razorpay.com/v1/checkout.js';
          script.async = true;
          script.onload = launchWeb;
          script.onerror = () => {
            setProcessingStatus('idle');
            Alert.alert('Error', 'Failed to load payment gateway script.');
          };
          document.body.appendChild(script);
        }
      } else {
        RazorpayCheckout.open({
          description,
          currency: 'INR',
          key: rzpKey,
          amount: orderData.amount,
          name: 'NurseGo',
          order_id: orderData.id,
          theme: { color: '#1d4ed8' },
        })
          .then(async (data: any) => {
            await onSuccess(data);
          })
          .catch((error: any) => {
            setProcessingStatus('idle');
            Alert.alert('Payment Cancelled / Failed', error?.description || 'Payment was not completed.');
          });
      }
    } catch {
      clearTimeout(wakeTimeout);
      setProcessingStatus('idle');
      Alert.alert('Network Error', 'Could not connect to the payment server.');
    }
  };

  const handleWalletTopup = async () => {
    const amt = parseFloat(topupAmount);
    if (!amt || amt < 10) {
      Alert.alert('Invalid Amount', 'Please enter at least ₹10 to add to your wallet.');
      return;
    }
    setTopupModalVisible(false);
    setProcessingStatus('processing');

    const userStr = await AsyncStorage.getItem('user');
    const user = userStr ? JSON.parse(userStr) : null;
    const token = user?.token || (await AsyncStorage.getItem('token'));
    if (!token) {
      setProcessingStatus('idle');
      Alert.alert('Login Required', 'Please log in to add money to your wallet.');
      return;
    }

    await openRazorpayGateway(amt, 'NurseGo Wallet Top-up', async (rzpData) => {
      try {
        const res = await fetch(`${BASE_URL}/api/payments/wallet/topup`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ ...rzpData, amount: amt }),
        });
        const data = await res.json();
        setProcessingStatus('idle');
        if (data.success) {
          setWalletBalance(Number(data.walletBalance || 0));
          Alert.alert('Top-up Successful', data.message || `₹${amt} added to your NurseGo Wallet.`);
        } else {
          Alert.alert('Verification Error', data.message || 'Top-up verification failed.');
        }
      } catch {
        setProcessingStatus('idle');
        Alert.alert('Error', 'Could not verify wallet top-up.');
      }
    });
  };

  const completeCarePlusSubscription = async (token: string, payload: any) => {
    const subRes = await fetch(`${BASE_URL}/api/payments/subscribe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const subData = await subRes.json();
    setProcessingStatus('idle');
    if (subData.success) {
      const userStr = await AsyncStorage.getItem('user');
      if (userStr) {
        const u = JSON.parse(userStr);
        u.isSubscribed = true;
        if (subData.walletBalance !== undefined) u.walletBalance = subData.walletBalance;
        await AsyncStorage.setItem('user', JSON.stringify(u));
      }
      Alert.alert('Welcome to Care+!', 'Your payment succeeded and NurseGo Care+ is now active!');
      navigation.goBack();
    } else {
      Alert.alert('Subscription Failed', subData.message || 'Could not activate Care+.');
    }
  };

  const createBookingRecord = async (patientId: string, token: string, method: string) => {
    const bookingRes = await fetch(`${BASE_URL}/api/bookings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        patientId,
        serviceName,
        totalAmount: total,
        distance: 4,
        paymentMethod: method,
        prescriptionUrl,
        isEmergency,
        patientLat,
        patientLng,
        address,
        scheduledDate,
        scheduledTime,
      }),
    });
    const bookingData = await bookingRes.json();
    setProcessingStatus('idle');
    if (bookingData.success) {
      if (method === 'wallet') fetchWalletBalance();
      navigation.replace('Tracking', { bookingId: bookingData.booking.id });
    } else {
      Alert.alert('Booking Error', bookingData.message || 'Failed to create booking.');
    }
  };

  const handlePay = async () => {
    const userStr = await AsyncStorage.getItem('user');
    const user = userStr ? JSON.parse(userStr) : null;
    const patientId = user?.id;
    const token = user?.token || (await AsyncStorage.getItem('token'));

    if (!patientId || !token) {
      Alert.alert('Session Expired', 'Please sign in again.');
      return;
    }

    if (!isCheckoutFlow && !isSubscriptionFlow) {
      setTopupModalVisible(true);
      return;
    }

    setProcessingStatus('processing');

    if (isSubscriptionFlow) {
      if (selectedMethod === 'cash') {
        setProcessingStatus('idle');
        Alert.alert('Online Payment Required', 'Care+ membership requires UPI, Card, or Wallet payment.');
        return;
      }
      if (selectedMethod === 'wallet') {
        if (walletBalance < total) {
          setProcessingStatus('idle');
          Alert.alert('Insufficient Balance', `Your wallet balance is ₹${walletBalance.toFixed(2)}. Please add money or use UPI/Card.`);
          return;
        }
        await completeCarePlusSubscription(token, { paymentMethod: 'wallet' });
        return;
      }
      await openRazorpayGateway(total, serviceName, async (rzpData) => {
        await completeCarePlusSubscription(token, { paymentMethod: selectedMethod, ...rzpData });
      });
      return;
    }

    if (selectedMethod === 'cash') {
      await createBookingRecord(patientId, token, 'cash');
      return;
    }

    if (selectedMethod === 'wallet') {
      if (walletBalance < total) {
        setProcessingStatus('idle');
        Alert.alert('Insufficient Balance', `Your wallet has ₹${walletBalance.toFixed(2)}. Add money or select UPI / Card / Cash.`);
        return;
      }
      await createBookingRecord(patientId, token, 'wallet');
      return;
    }

    await openRazorpayGateway(total, serviceName, async (rzpData) => {
      const verifyRes = await fetch(`${BASE_URL}/api/payments/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rzpData),
      });
      const verifyData = await verifyRes.json();
      if (!verifyRes.ok || !verifyData.success) {
        setProcessingStatus('idle');
        Alert.alert('Verification Failed', verifyData.error || 'Could not verify payment.');
        return;
      }
      await createBookingRecord(patientId, token, selectedMethod);
    });
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={[styles.header, { marginTop: Math.max(insets.top, 10) }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#0f172a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{isSubscriptionFlow ? 'Care+ Payment' : 'Payment'}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.walletCard}>
          <Text style={styles.walletLabel}>NurseGo Wallet Balance</Text>
          <Text style={styles.walletBalance}>
            {loadingWallet ? 'Loading...' : `₹ ${walletBalance.toFixed(2)}`}
          </Text>
          <TouchableOpacity style={styles.addMoneyBtn} onPress={() => setTopupModalVisible(true)}>
            <Ionicons name="add" size={18} color="#fff" />
            <Text style={styles.addMoneyText}>Add Money</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>Select Payment Method</Text>

        <TouchableOpacity
          style={[styles.methodCard, selectedMethod === 'upi' && styles.methodCardSelected]}
          onPress={() => setSelectedMethod('upi')}
        >
          <View style={styles.methodIconBox}>
            <Ionicons name="qr-code-outline" size={24} color="#1d4ed8" />
          </View>
          <View style={styles.methodInfo}>
            <Text style={styles.methodTitle}>UPI (GPay, PhonePe, Paytm)</Text>
            <Text style={styles.methodSubtitle}>Pay securely via Razorpay UPI</Text>
          </View>
          <View style={[styles.radio, selectedMethod === 'upi' && styles.radioSelected]}>
            {selectedMethod === 'upi' && <View style={styles.radioInner} />}
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.methodCard, selectedMethod === 'card' && styles.methodCardSelected]}
          onPress={() => setSelectedMethod('card')}
        >
          <View style={styles.methodIconBox}>
            <Ionicons name="card-outline" size={24} color="#1d4ed8" />
          </View>
          <View style={styles.methodInfo}>
            <Text style={styles.methodTitle}>Credit / Debit Card</Text>
            <Text style={styles.methodSubtitle}>Visa, MasterCard, RuPay</Text>
          </View>
          <View style={[styles.radio, selectedMethod === 'card' && styles.radioSelected]}>
            {selectedMethod === 'card' && <View style={styles.radioInner} />}
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.methodCard, selectedMethod === 'wallet' && styles.methodCardSelected]}
          onPress={() => setSelectedMethod('wallet')}
        >
          <View style={styles.methodIconBox}>
            <Ionicons name="wallet-outline" size={24} color="#1d4ed8" />
          </View>
          <View style={styles.methodInfo}>
            <Text style={styles.methodTitle}>NurseGo Wallet</Text>
            <Text style={styles.methodSubtitle}>Available: ₹{walletBalance.toFixed(2)}</Text>
          </View>
          <View style={[styles.radio, selectedMethod === 'wallet' && styles.radioSelected]}>
            {selectedMethod === 'wallet' && <View style={styles.radioInner} />}
          </View>
        </TouchableOpacity>

        {!isSubscriptionFlow && (
          <TouchableOpacity
            style={[styles.methodCard, selectedMethod === 'cash' && styles.methodCardSelected]}
            onPress={() => setSelectedMethod('cash')}
          >
            <View style={styles.methodIconBox}>
              <Ionicons name="cash-outline" size={24} color="#1d4ed8" />
            </View>
            <View style={styles.methodInfo}>
              <Text style={styles.methodTitle}>Cash on Arrival</Text>
              <Text style={styles.methodSubtitle}>Pay the nurse directly after care</Text>
            </View>
            <View style={[styles.radio, selectedMethod === 'cash' && styles.radioSelected]}>
              {selectedMethod === 'cash' && <View style={styles.radioInner} />}
            </View>
          </TouchableOpacity>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 20) }]}>
        {(isCheckoutFlow || isSubscriptionFlow) && (
          <View style={styles.footerRow}>
            <Text style={styles.totalLabel}>Total to Pay</Text>
            <Text style={styles.totalAmount}>₹ {Number(total).toFixed(2)}</Text>
          </View>
        )}
        <TouchableOpacity
          style={[styles.payButton, processingStatus !== 'idle' && { opacity: 0.7 }]}
          onPress={handlePay}
          disabled={processingStatus !== 'idle'}
        >
          {processingStatus !== 'idle' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <ActivityIndicator color="#fff" style={{ marginRight: 10 }} />
              <Text style={styles.payButtonText}>
                {processingStatus === 'waking' ? 'Waking up secure server...' : 'Processing...'}
              </Text>
            </View>
          ) : (
            <>
              <Text style={styles.payButtonText}>
                {isCheckoutFlow || isSubscriptionFlow ? 'Proceed to Pay' : 'Add Money to Wallet'}
              </Text>
              <Ionicons name="lock-closed" size={16} color="#fff" style={{ marginLeft: 8 }} />
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Wallet Top-up Modal */}
      <Modal visible={topupModalVisible} transparent animationType="fade" onRequestClose={() => setTopupModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Money to Wallet</Text>
              <TouchableOpacity onPress={() => setTopupModalVisible(false)}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>
            <View style={styles.quickAmounts}>
              {['200', '500', '1000', '2000'].map((amt) => (
                <TouchableOpacity
                  key={amt}
                  style={[styles.amtChip, topupAmount === amt && styles.amtChipActive]}
                  onPress={() => setTopupAmount(amt)}
                >
                  <Text style={[styles.amtChipText, topupAmount === amt && { color: '#fff' }]}>₹{amt}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={styles.amountInput}
              keyboardType="numeric"
              value={topupAmount}
              onChangeText={setTopupAmount}
              placeholder="Enter amount (₹)"
              placeholderTextColor="#64748b"
            />
            <TouchableOpacity style={styles.payButton} onPress={handleWalletTopup}>
              <Text style={styles.payButtonText}>Pay ₹{topupAmount || '0'} via Razorpay</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, marginBottom: 20 },
  backButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 8, elevation: 3 },
  headerTitle: { fontSize: 20, fontWeight: '700', color: '#0f172a' },
  content: { padding: 20 },
  walletCard: { backgroundColor: '#0f172a', borderRadius: 24, padding: 24, marginBottom: 30, shadowColor: '#0f172a', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.3, shadowRadius: 16, elevation: 10 },
  walletLabel: { color: '#94a3b8', fontSize: 14, fontWeight: '500', marginBottom: 8 },
  walletBalance: { color: '#fff', fontSize: 36, fontWeight: '800', marginBottom: 20 },
  addMoneyBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.15)', alignSelf: 'flex-start', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12 },
  addMoneyText: { color: '#fff', fontWeight: '600', marginLeft: 4 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#0f172a', marginBottom: 16 },
  methodCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: 16, borderRadius: 16, marginBottom: 12, borderWidth: 2, borderColor: 'transparent', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  methodCardSelected: { borderColor: '#1d4ed8', backgroundColor: '#eff6ff' },
  methodIconBox: { width: 48, height: 48, borderRadius: 12, backgroundColor: '#eff6ff', alignItems: 'center', justifyContent: 'center', marginRight: 16 },
  methodInfo: { flex: 1 },
  methodTitle: { fontSize: 16, fontWeight: '600', color: '#0f172a', marginBottom: 4 },
  methodSubtitle: { fontSize: 13, color: '#64748b' },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#cbd5e1', alignItems: 'center', justifyContent: 'center' },
  radioSelected: { borderColor: '#1d4ed8' },
  radioInner: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#1d4ed8' },
  footer: { backgroundColor: '#fff', paddingHorizontal: 20, paddingTop: 20, borderTopWidth: 1, borderTopColor: '#e2e8f0' },
  footerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  totalLabel: { fontSize: 16, color: '#64748b', fontWeight: '500' },
  totalAmount: { fontSize: 24, color: '#0f172a', fontWeight: '800' },
  payButton: { backgroundColor: '#1d4ed8', flexDirection: 'row', height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  payButtonText: { color: '#fff', fontSize: 18, fontWeight: '700' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.6)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#fff', borderRadius: 24, padding: 24 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  quickAmounts: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 },
  amtChip: { flex: 1, marginHorizontal: 4, paddingVertical: 10, borderRadius: 10, backgroundColor: '#f1f5f9', alignItems: 'center' },
  amtChipActive: { backgroundColor: '#1d4ed8' },
  amtChipText: { fontWeight: '700', color: '#334155' },
  amountInput: { backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, padding: 14, fontSize: 16, fontWeight: '700', marginBottom: 16, color: '#0f172a' },
});
