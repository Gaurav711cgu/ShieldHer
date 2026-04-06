import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ScrollView, Alert, ActivityIndicator,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { authAPI } from '../services/api';

const PINK = '#C2185B';

export default function LoginScreen({ navigation, onLogin }: any) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Missing fields', 'Please enter your email and password.');
      return;
    }
    setLoading(true);
    try {
      const { data } = await authAPI.login(email.trim().toLowerCase(), password);
      await AsyncStorage.setItem('token', data.token);
      await AsyncStorage.setItem('user', JSON.stringify(data.user));
      onLogin();
    } catch (err: any) {
      Alert.alert('Login failed', err.response?.data?.error || 'Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.logoCircle}>
            <Ionicons name="shield" size={48} color="#fff" />
          </View>
          <Text style={styles.appName}>ShieldHer</Text>
          <Text style={styles.tagline}>Where Speed, Safety, and Care Converge</Text>
        </View>

        {/* Form */}
        <View style={styles.form}>
          <Text style={styles.formTitle}>Welcome back</Text>

          <View style={styles.inputWrapper}>
            <Ionicons name="mail-outline" size={20} color="#999" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Email address"
              placeholderTextColor="#aaa"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <View style={styles.inputWrapper}>
            <Ionicons name="lock-closed-outline" size={20} color="#999" style={styles.inputIcon} />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="Password"
              placeholderTextColor="#aaa"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
            />
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
              <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color="#999" />
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.loginBtn} onPress={handleLogin} disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.loginBtnText}>Sign In</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.registerLink} onPress={() => navigation.navigate('Register')}>
            <Text style={styles.registerLinkText}>
              Don't have an account? <Text style={styles.registerLinkBold}>Create one</Text>
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.helplineStrip}>
          <Ionicons name="call" size={14} color={PINK} />
          <Text style={styles.helplineStripText}>Emergency? Call Women Helpline: </Text>
          <Text style={styles.helplineStripNumber}>1091</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  content: { flexGrow: 1, padding: 24, justifyContent: 'center' },
  header: { alignItems: 'center', marginBottom: 40 },
  logoCircle: {
    width: 96, height: 96, borderRadius: 48,
    backgroundColor: PINK, alignItems: 'center', justifyContent: 'center',
    shadowColor: PINK, shadowOpacity: 0.4, shadowOffset: { width: 0, height: 8 },
    shadowRadius: 16, elevation: 10, marginBottom: 16,
  },
  appName: { fontSize: 36, fontWeight: '900', color: PINK, letterSpacing: 1 },
  tagline: { fontSize: 13, color: '#999', marginTop: 4, textAlign: 'center' },
  form: { backgroundColor: '#fff' },
  formTitle: { fontSize: 22, fontWeight: '700', color: '#222', marginBottom: 24 },
  inputWrapper: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: '#eee', borderRadius: 14,
    paddingHorizontal: 14, marginBottom: 16, backgroundColor: '#FAFAFA',
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, height: 52, fontSize: 15, color: '#333' },
  eyeBtn: { padding: 4 },
  loginBtn: {
    backgroundColor: PINK, borderRadius: 14, height: 54,
    alignItems: 'center', justifyContent: 'center', marginTop: 8,
    shadowColor: PINK, shadowOpacity: 0.35, shadowOffset: { width: 0, height: 4 }, elevation: 6,
  },
  loginBtnText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  registerLink: { alignItems: 'center', marginTop: 20 },
  registerLinkText: { fontSize: 14, color: '#666' },
  registerLinkBold: { color: PINK, fontWeight: '700' },
  helplineStrip: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    marginTop: 40, gap: 4,
  },
  helplineStripText: { fontSize: 12, color: '#999' },
  helplineStripNumber: { fontSize: 12, fontWeight: '700', color: PINK },
});
