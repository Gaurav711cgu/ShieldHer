import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ScrollView, Alert, ActivityIndicator,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { authAPI } from '../services/api';

const PINK = '#C2185B';

export default function RegisterScreen({ navigation, onLogin }: any) {
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const update = (field: string, value: string) => setForm((f) => ({ ...f, [field]: value }));

  const handleRegister = async () => {
    if (!form.name || !form.email || !form.phone || !form.password) {
      Alert.alert('Missing fields', 'Please fill in all fields.');
      return;
    }
    if (form.password.length < 6) {
      Alert.alert('Weak password', 'Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      const { data } = await authAPI.register(form);
      await AsyncStorage.setItem('token', data.token);
      await AsyncStorage.setItem('user', JSON.stringify(data.user));
      Alert.alert('Welcome to ShieldHer! 🛡️', 'Your account is ready. Add your guardians in the Profile tab to get started.', [
        { text: 'Let\'s go!', onPress: onLogin },
      ]);
    } catch (err: any) {
      Alert.alert('Registration failed', err.response?.data?.error || 'Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={PINK} />
        </TouchableOpacity>

        <View style={styles.header}>
          <View style={styles.logoCircle}>
            <Ionicons name="shield-checkmark" size={40} color="#fff" />
          </View>
          <Text style={styles.title}>Create your account</Text>
          <Text style={styles.sub}>Join thousands of women staying safe with ShieldHer</Text>
        </View>

        {[
          { field: 'name', placeholder: 'Full name', icon: 'person-outline', keyboard: 'default' },
          { field: 'email', placeholder: 'Email address', icon: 'mail-outline', keyboard: 'email-address' },
          { field: 'phone', placeholder: 'Phone number (with country code)', icon: 'call-outline', keyboard: 'phone-pad' },
        ].map(({ field, placeholder, icon, keyboard }) => (
          <View style={styles.inputWrapper} key={field}>
            <Ionicons name={icon as any} size={20} color="#999" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder={placeholder}
              placeholderTextColor="#aaa"
              value={(form as any)[field]}
              onChangeText={(v) => update(field, v)}
              keyboardType={keyboard as any}
              autoCapitalize={field === 'name' ? 'words' : 'none'}
              autoCorrect={false}
            />
          </View>
        ))}

        <View style={styles.inputWrapper}>
          <Ionicons name="lock-closed-outline" size={20} color="#999" style={styles.inputIcon} />
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="Create a password (6+ chars)"
            placeholderTextColor="#aaa"
            value={form.password}
            onChangeText={(v) => update('password', v)}
            secureTextEntry={!showPassword}
          />
          <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
            <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color="#999" />
          </TouchableOpacity>
        </View>

        <Text style={styles.privacyNote}>
          🔒 Your data is encrypted and never sold. We only use it to protect you.
        </Text>

        <TouchableOpacity style={styles.registerBtn} onPress={handleRegister} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.registerBtnText}>Create Account</Text>}
        </TouchableOpacity>

        <TouchableOpacity style={styles.loginLink} onPress={() => navigation.goBack()}>
          <Text style={styles.loginLinkText}>
            Already have an account? <Text style={styles.loginLinkBold}>Sign in</Text>
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  content: { flexGrow: 1, padding: 24, paddingTop: 60 },
  backBtn: { position: 'absolute', top: 52, left: 24, zIndex: 1 },
  header: { alignItems: 'center', marginBottom: 32, marginTop: 24 },
  logoCircle: {
    width: 80, height: 80, borderRadius: 40, backgroundColor: PINK,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: PINK, shadowOpacity: 0.4, shadowOffset: { width: 0, height: 6 }, elevation: 8,
    marginBottom: 16,
  },
  title: { fontSize: 24, fontWeight: '800', color: '#222' },
  sub: { fontSize: 13, color: '#888', marginTop: 6, textAlign: 'center' },
  inputWrapper: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: '#eee', borderRadius: 14,
    paddingHorizontal: 14, marginBottom: 14, backgroundColor: '#FAFAFA',
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, height: 52, fontSize: 15, color: '#333' },
  privacyNote: {
    fontSize: 12, color: '#888', backgroundColor: '#F5F5F5',
    padding: 12, borderRadius: 10, marginBottom: 20, lineHeight: 18,
  },
  registerBtn: {
    backgroundColor: PINK, borderRadius: 14, height: 54,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: PINK, shadowOpacity: 0.35, shadowOffset: { width: 0, height: 4 }, elevation: 6,
  },
  registerBtnText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  loginLink: { alignItems: 'center', marginTop: 20 },
  loginLinkText: { fontSize: 14, color: '#666' },
  loginLinkBold: { color: PINK, fontWeight: '700' },
});
