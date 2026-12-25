import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, KeyboardAvoidingView, Platform, Alert, Linking, Keyboard } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import io from 'socket.io-client';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://nursenow.onrender.com';

export default function ChatScreen({ route, navigation }: any) {
  const { bookingId, nurseName, nursePhone } = route?.params || {};
  const displayName = nurseName || 'Assigned Nurse';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p: string) => p[0].toUpperCase())
    .join('') || 'NG';

  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState('');
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [role, setRole] = useState<'PATIENT' | 'NURSE'>('PATIENT');
  const [messages, setMessages] = useState<{ id: string; text: string; sender: string; time: string }[]>([]);
  const socketRef = useRef<any>(null);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', (e) => {
      if (Platform.OS === 'android') {
        setKeyboardHeight(Math.max(0, (e.endCoordinates?.height || 0) - insets.bottom));
      }
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      if (Platform.OS === 'android') setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [insets.bottom]);

  useEffect(() => {
    AsyncStorage.getItem('user').then((uStr) => {
      if (uStr) {
        const u = JSON.parse(uStr);
        if (u?.role === 'NURSE') setRole('NURSE');
      }
    });

    if (!bookingId) return;
    const sock = io(BASE_URL);
    socketRef.current = sock;
    sock.emit('join_booking_room', bookingId);
    sock.on('booking_chat_message', (incoming: any) => {
      setMessages((prev) => (prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]));
    });

    return () => {
      sock.disconnect();
    };
  }, [bookingId]);

  const handleSend = () => {
    if (!message.trim()) return;
    const newMsg = {
      id: Date.now().toString(),
      text: message.trim(),
      sender: role,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages((prev) => [...prev, newMsg]);
    setMessage('');

    if (bookingId && socketRef.current) {
      socketRef.current.emit('booking_chat_message', { bookingId, ...newMsg });
    }
  };

  const handleSOS = () => {
    const dialNumber = nursePhone || '+917814012460';
    Alert.alert('Support / Call', `Call ${nursePhone ? displayName : 'NurseGo 24/7 Support'} (${dialNumber})?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'WhatsApp Support', onPress: () => Linking.openURL('https://wa.me/917814012460') },
      { text: 'Call Now', onPress: () => Linking.openURL(`tel:${dialNumber}`) },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 8, marginLeft: -8 }}>
            <Ionicons name="arrow-back" size={24} color="#0f172a" />
          </TouchableOpacity>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View>
            <Text style={styles.nurseName}>{displayName}</Text>
            <Text style={styles.nurseStatus}>{bookingId ? 'Nurse • Active Booking' : 'NurseGo Live Chat'}</Text>
          </View>
        </View>
        <TouchableOpacity style={styles.sosBtn} onPress={handleSOS}>
          <Ionicons name="call" size={16} color="#fff" style={{ marginRight: 4 }} />
          <Text style={styles.sosText}>SOS / CALL</Text>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView 
        style={styles.keyboardView} 
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView style={styles.chatArea} contentContainerStyle={styles.chatContent}>
          <View style={styles.systemMessage}>
            <Text style={styles.systemText}>
              {bookingId ? 'Live messages sync directly with your booking room.' : 'Send a message or tap Call for live NurseGo support.'}
            </Text>
          </View>

          {messages.map((msg) => {
            const isMe = msg.sender === role;
            return (
              <View key={msg.id} style={[styles.messageRow, isMe ? styles.messageRowMe : styles.messageRowThem]}>
                {!isMe && <View style={styles.smallAvatar}><Text style={styles.smallAvatarText}>{initials[0]}</Text></View>}
                <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleThem]}>
                  <Text style={[styles.bubbleText, isMe ? styles.bubbleTextMe : styles.bubbleTextThem]}>{msg.text}</Text>
                  <Text style={[styles.timeText, isMe ? styles.timeTextMe : styles.timeTextThem]}>{msg.time}</Text>
                </View>
              </View>
            );
          })}
        </ScrollView>

        {/* Input Area */}
        <View style={[styles.inputArea, Platform.OS === 'android' && keyboardHeight > 0 ? { paddingBottom: keyboardHeight + 12 } : null]}>
          <View style={styles.inputWrapper}>
            <TextInput
              style={styles.input}
              placeholder="Type a message..."
              placeholderTextColor="#64748b"
              value={message}
              onChangeText={setMessage}
              returnKeyType="send"
              blurOnSubmit={false}
              onSubmitEditing={handleSend}
            />
            <TouchableOpacity onPress={handleSend} style={[styles.sendBtn, !message.trim() && styles.sendBtnDisabled]}>
              <Ionicons name="send" size={18} color="#fff" style={{ marginLeft: 2 }} />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  headerLeft: { flexDirection: 'row', alignItems: 'center' },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#0f766e', alignItems: 'center', justifyContent: 'center', marginLeft: 8, marginRight: 12 },
  avatarText: { color: '#fff', fontWeight: '800', fontSize: 18 },
  nurseName: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  nurseStatus: { fontSize: 12, color: '#10b981', fontWeight: '700' },
  
  sosBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#ef4444', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 100, shadowColor: '#ef4444', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
  sosText: { color: '#fff', fontWeight: '800', fontSize: 12 },

  keyboardView: { flex: 1 },
  chatArea: { flex: 1 },
  chatContent: { padding: 16, paddingBottom: 32 },
  
  systemMessage: { alignSelf: 'center', backgroundColor: '#e2e8f0', paddingHorizontal: 16, paddingVertical: 6, borderRadius: 100, marginBottom: 24 },
  systemText: { fontSize: 12, color: '#64748b', fontWeight: '600' },

  messageRow: { flexDirection: 'row', marginBottom: 16, maxWidth: '80%' },
  messageRowMe: { alignSelf: 'flex-end', justifyContent: 'flex-end' },
  messageRowThem: { alignSelf: 'flex-start', justifyContent: 'flex-start' },
  
  smallAvatar: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#cbd5e1', alignItems: 'center', justifyContent: 'center', marginRight: 8, alignSelf: 'flex-end', marginBottom: 4 },
  smallAvatarText: { color: '#fff', fontWeight: '700', fontSize: 12 },

  bubble: { padding: 14, borderRadius: 20 },
  bubbleMe: { backgroundColor: '#0f766e', borderBottomRightRadius: 4 },
  bubbleThem: { backgroundColor: '#fff', borderBottomLeftRadius: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2, borderWidth: 1, borderColor: '#f1f5f9' },
  
  bubbleText: { fontSize: 15, lineHeight: 22 },
  bubbleTextMe: { color: '#fff' },
  bubbleTextThem: { color: '#334155' },

  timeText: { fontSize: 11, marginTop: 4, alignSelf: 'flex-end' },
  timeTextMe: { color: '#ccfbf1' },
  timeTextThem: { color: '#94a3b8' },

  inputArea: { padding: 16, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e2e8f0' },
  inputWrapper: { flexDirection: 'row', alignItems: 'flex-end', backgroundColor: '#f1f5f9', borderRadius: 24, paddingLeft: 20, paddingRight: 6, paddingVertical: 6, borderWidth: 1, borderColor: '#e2e8f0' },
  input: { flex: 1, maxHeight: 100, paddingVertical: 10, paddingRight: 12, fontSize: 16, color: '#0f172a' },
  sendBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#0f766e', alignItems: 'center', justifyContent: 'center', shadowColor: '#0f766e', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 6, elevation: 2 },
  sendBtnDisabled: { backgroundColor: '#94a3b8', shadowOpacity: 0 },
});
