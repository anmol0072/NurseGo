import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Keyboard,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://nursenow.onrender.com';

interface MessageItem {
  id: string;
  text: string;
  sender: 'USER' | 'AI';
  time: string;
  recommendedService?: { name: string; screen: string } | null;
}

export default function AIAssistantScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const scrollViewRef = useRef<ScrollView>(null);
  const [messages, setMessages] = useState<MessageItem[]>([
    {
      id: '1',
      text: 'Hi there! I am the NurseGo AI Triage Assistant. Tell me your symptoms or which home nursing service you are looking for.',
      sender: 'AI',
      time: 'Just now',
    },
  ]);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', (e) => {
      if (Platform.OS === 'android') {
        setKeyboardHeight(Math.max(0, (e.endCoordinates?.height || 0) - insets.bottom));
      }
      setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 80);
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
    scrollViewRef.current?.scrollToEnd({ animated: true });
  }, [messages, isTyping]);

  const handleSend = async (overrideText?: string) => {
    const textToSend = (overrideText ?? message).trim();
    if (!textToSend || isTyping) return;

    const userMsg: MessageItem = {
      id: Date.now().toString(),
      text: textToSend,
      sender: 'USER',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!overrideText) setMessage('');
    setIsTyping(true);

    try {
      const res = await fetch(`${BASE_URL}/api/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: textToSend,
          history: nextHistory.slice(-8).map((m) => ({ sender: m.sender, text: m.text })),
        }),
      });
      const data = await res.json();
      const replyText =
        data?.reply ||
        'I could not reach the NurseGo triage service right now. Please try again or book a Telehealth Consult.';

      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          text: replyText,
          sender: 'AI',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          recommendedService: data?.recommendedService || null,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          text: 'Network error connecting to NurseGo AI. Please check your internet and try again.',
          sender: 'AI',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleQuickAction = (rec: { name: string; screen: string }) => {
    if (rec.screen === 'VideoConsult') {
      navigation.navigate('VideoConsult');
    } else if (rec.screen === 'Subscription') {
      navigation.navigate('Subscription');
    } else {
      navigation.navigate('Patient');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <LinearGradient colors={['#0f172a', '#1e293b']} style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Ionicons name="sparkles" size={20} color="#fcd34d" style={{ marginRight: 8 }} />
          <Text style={styles.headerTitle}>NurseGo AI</Text>
        </View>
        <View style={{ width: 24 }} />
      </LinearGradient>

      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top : 0}
      >
        <ScrollView
          ref={scrollViewRef}
          style={styles.chatArea}
          contentContainerStyle={styles.chatContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.disclaimer}>
            <Text style={styles.disclaimerText}>AI recommendations do not replace professional medical advice.</Text>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
            {['Fever & body ache', 'Wound dressing care', 'Post-surgery care', 'Physiotherapy for back pain'].map((q) => (
              <TouchableOpacity key={q} style={styles.chip} onPress={() => handleSend(q)}>
                <Text style={styles.chipText}>{q}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {messages.map((msg) => {
            const isUser = msg.sender === 'USER';
            return (
              <View key={msg.id} style={[styles.messageRow, isUser ? styles.messageRowUser : styles.messageRowAI]}>
                {!isUser && (
                  <View style={styles.aiAvatar}>
                    <Ionicons name="medical" size={16} color="#fff" />
                  </View>
                )}
                <View style={{ flexShrink: 1 }}>
                  <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAI]}>
                    <Text style={[styles.bubbleText, isUser ? styles.bubbleTextUser : styles.bubbleTextAI]}>
                      {msg.text}
                    </Text>
                  </View>
                  {!isUser && msg.recommendedService && (
                    <TouchableOpacity
                      style={styles.actionChip}
                      onPress={() => handleQuickAction(msg.recommendedService!)}
                    >
                      <Ionicons name="calendar-outline" size={14} color="#fff" />
                      <Text style={styles.actionChipText}>Open {msg.recommendedService.name}</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })}

          {isTyping && (
            <View style={[styles.messageRow, styles.messageRowAI]}>
              <View style={styles.aiAvatar}>
                <Ionicons name="medical" size={16} color="#fff" />
              </View>
              <View style={[styles.bubble, styles.bubbleAI, { flexDirection: 'row', alignItems: 'center' }]}>
                <ActivityIndicator size="small" color="#0f766e" style={{ marginRight: 8 }} />
                <Text style={styles.bubbleTextAI}>Analyzing symptoms...</Text>
              </View>
            </View>
          )}
        </ScrollView>

        <View style={[styles.inputArea, Platform.OS === 'android' && keyboardHeight > 0 ? { paddingBottom: keyboardHeight + 12 } : null]}>
          <View style={styles.inputWrapper}>
            <TextInput
              style={styles.input}
              placeholder="Describe your symptoms..."
              placeholderTextColor="#64748b"
              value={message}
              onChangeText={setMessage}
              returnKeyType="send"
              enablesReturnKeyAutomatically={true}
              blurOnSubmit={false}
              onSubmitEditing={() => handleSend()}
            />
            <TouchableOpacity
              onPress={() => handleSend()}
              disabled={!message.trim() || isTyping}
              style={[styles.sendBtn, (!message.trim() || isTyping) && styles.sendBtnDisabled]}
            >
              <Ionicons name="arrow-up" size={20} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#0f172a' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 16 },
  backBtn: { padding: 8, marginLeft: -8 },
  headerTitleContainer: { flexDirection: 'row', alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#fff' },
  keyboardView: { flex: 1, backgroundColor: '#f8fafc', borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
  chatArea: { flex: 1 },
  chatContent: { padding: 16, paddingBottom: 32 },
  disclaimer: { alignSelf: 'center', backgroundColor: '#fef3c7', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 100, marginBottom: 16 },
  disclaimerText: { fontSize: 11, color: '#d97706', fontWeight: '700' },
  chip: { backgroundColor: '#e2e8f0', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, marginRight: 8 },
  chipText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  messageRow: { flexDirection: 'row', marginBottom: 20, maxWidth: '88%' },
  messageRowUser: { alignSelf: 'flex-end', justifyContent: 'flex-end' },
  messageRowAI: { alignSelf: 'flex-start', justifyContent: 'flex-start' },
  aiAvatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#0f766e', alignItems: 'center', justifyContent: 'center', marginRight: 12, alignSelf: 'flex-end', marginBottom: 4 },
  bubble: { padding: 16, borderRadius: 20 },
  bubbleUser: { backgroundColor: '#0f172a', borderBottomRightRadius: 4 },
  bubbleAI: { backgroundColor: '#fff', borderBottomLeftRadius: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 2, borderWidth: 1, borderColor: '#f1f5f9' },
  bubbleText: { fontSize: 15, lineHeight: 22 },
  bubbleTextUser: { color: '#fff' },
  bubbleTextAI: { color: '#334155' },
  actionChip: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', backgroundColor: '#0f766e', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, marginTop: 8 },
  actionChipText: { color: '#fff', fontSize: 12, fontWeight: '700', marginLeft: 6 },
  inputArea: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e2e8f0' },
  inputWrapper: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8fafc', borderRadius: 28, paddingLeft: 18, paddingRight: 8, paddingVertical: 6, borderWidth: 1, borderColor: '#cbd5e1' },
  input: { flex: 1, minHeight: 42, maxHeight: 110, paddingVertical: 8, paddingRight: 10, fontSize: 16, color: '#0f172a' },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#0f766e', alignItems: 'center', justifyContent: 'center', shadowColor: '#0f766e', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
  sendBtnDisabled: { backgroundColor: '#cbd5e1', shadowOpacity: 0 },
});
