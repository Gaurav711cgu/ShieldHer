import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  FlatList, KeyboardAvoidingView, Platform, ActivityIndicator, Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { chatbotAPI } from '../services/api';

const PINK = '#C2185B';
const PINK_LIGHT = '#FCE4EC';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  type?: string;
  actions?: string[];
  helplines?: any[];
  timestamp: Date;
}

const QUICK_PROMPTS = [
  '📞 Emergency helplines',
  '⚖️ My legal rights',
  '📋 How to file FIR',
  '🏠 Domestic violence help',
  '👁️ Stalking laws',
  '💻 Cyber crime',
];

export default function ChatScreen() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '0',
      role: 'assistant',
      content: "Hi! I'm your ShieldHer legal assistant. I can help you with:\n\n• Emergency helpline numbers\n• Your legal rights in India\n• How to file a complaint/FIR\n• Domestic violence support\n• Cyber crime guidance\n\nWhat would you like to know?",
      type: 'general',
      timestamp: new Date(),
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  const sendMessage = async (text?: string) => {
    const messageText = text || inputText.trim();
    if (!messageText || loading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: messageText,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputText('');
    setLoading(true);

    try {
      const history = messages.slice(-6).map((m) => ({ role: m.role, content: m.content }));
      const { data } = await chatbotAPI.send(messageText, history);

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: data.reply,
        type: data.type,
        actions: data.suggested_actions,
        helplines: data.helplines,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: 'Sorry, I had trouble connecting. For immediate help:\n\n🚨 Police: 100\n👩 Women Helpline: 1091',
          type: 'error',
          timestamp: new Date(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
  }, [messages]);

  const renderMessage = ({ item }: { item: Message }) => {
    const isUser = item.role === 'user';
    return (
      <View style={[styles.messageRow, isUser && styles.messageRowUser]}>
        {!isUser && (
          <View style={styles.avatar}>
            <Ionicons name="shield" size={16} color={PINK} />
          </View>
        )}
        <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleBot]}>
          <Text style={[styles.bubbleText, isUser && styles.bubbleTextUser]}>
            {item.content}
          </Text>
          {/* Helplines list */}
          {item.helplines && (
            <View style={styles.helplinesList}>
              {item.helplines.slice(0, 5).map((h, i) => (
                <TouchableOpacity
                  key={i}
                  style={styles.helplineItem}
                  onPress={() => Linking.openURL(`tel:${h.number}`)}
                >
                  <Text style={styles.helplineName}>{h.name}</Text>
                  <Text style={styles.helplineNumber}>📞 {h.number}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
          {/* Action chips */}
          {item.actions && item.actions.length > 0 && (
            <View style={styles.actionChips}>
              {item.actions.map((action, i) => (
                <TouchableOpacity
                  key={i}
                  style={styles.actionChip}
                  onPress={() => sendMessage(action)}
                >
                  <Text style={styles.actionChipText}>{action}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={88}
    >
      <FlatList
        ref={flatListRef}
        data={messages}
        renderItem={renderMessage}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.messageList}
        ListHeaderComponent={
          <ScrollableQuickPrompts onSelect={(p) => sendMessage(p)} />
        }
      />

      {loading && (
        <View style={styles.typingIndicator}>
          <ActivityIndicator size="small" color={PINK} />
          <Text style={styles.typingText}>ShieldHer is thinking...</Text>
        </View>
      )}

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={inputText}
          onChangeText={setInputText}
          placeholder="Ask about your rights..."
          placeholderTextColor="#aaa"
          multiline
          maxLength={500}
          returnKeyType="send"
          onSubmitEditing={() => sendMessage()}
        />
        <TouchableOpacity
          style={[styles.sendBtn, !inputText.trim() && styles.sendBtnDisabled]}
          onPress={() => sendMessage()}
          disabled={!inputText.trim() || loading}
        >
          <Ionicons name="send" size={20} color="#fff" />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

function ScrollableQuickPrompts({ onSelect }: { onSelect: (p: string) => void }) {
  return (
    <View style={styles.quickPromptsContainer}>
      {QUICK_PROMPTS.map((p, i) => (
        <TouchableOpacity key={i} style={styles.quickPrompt} onPress={() => onSelect(p)}>
          <Text style={styles.quickPromptText}>{p}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF8F9' },
  messageList: { padding: 16, paddingBottom: 8 },
  quickPromptsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  quickPrompt: {
    backgroundColor: PINK_LIGHT, borderRadius: 20, paddingVertical: 8,
    paddingHorizontal: 14, borderWidth: 1, borderColor: '#F8BBD9',
  },
  quickPromptText: { fontSize: 12, color: PINK, fontWeight: '500' },
  messageRow: { flexDirection: 'row', marginBottom: 12, gap: 8 },
  messageRowUser: { justifyContent: 'flex-end' },
  avatar: {
    width: 32, height: 32, borderRadius: 16, backgroundColor: PINK_LIGHT,
    alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-end',
  },
  bubble: { maxWidth: '78%', borderRadius: 16, padding: 12 },
  bubbleUser: { backgroundColor: PINK, borderBottomRightRadius: 4 },
  bubbleBot: { backgroundColor: '#fff', borderBottomLeftRadius: 4, borderWidth: 1, borderColor: '#F8BBD9' },
  bubbleText: { fontSize: 14, color: '#333', lineHeight: 21 },
  bubbleTextUser: { color: '#fff' },
  helplinesList: { marginTop: 10, gap: 6 },
  helplineItem: {
    flexDirection: 'row', justifyContent: 'space-between',
    backgroundColor: PINK_LIGHT, borderRadius: 8, padding: 8, alignItems: 'center',
  },
  helplineName: { fontSize: 13, fontWeight: '600', color: '#333' },
  helplineNumber: { fontSize: 13, color: PINK, fontWeight: '700' },
  actionChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  actionChip: {
    backgroundColor: PINK_LIGHT, borderRadius: 14, paddingVertical: 5,
    paddingHorizontal: 12, borderWidth: 1, borderColor: '#F8BBD9',
  },
  actionChipText: { fontSize: 12, color: PINK, fontWeight: '500' },
  typingIndicator: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 20, paddingVertical: 8, backgroundColor: '#fff',
    borderTopWidth: 1, borderTopColor: '#F8BBD9',
  },
  typingText: { fontSize: 13, color: '#999' },
  inputRow: {
    flexDirection: 'row', gap: 10, padding: 12,
    backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#F8BBD9',
    alignItems: 'flex-end',
  },
  input: {
    flex: 1, backgroundColor: '#F5F5F5', borderRadius: 24,
    paddingHorizontal: 16, paddingVertical: 10, fontSize: 14,
    maxHeight: 100, color: '#333',
  },
  sendBtn: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: PINK,
    alignItems: 'center', justifyContent: 'center',
  },
  sendBtnDisabled: { backgroundColor: '#ddd' },
});
