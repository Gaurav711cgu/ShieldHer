import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  Alert, TextInput, Modal, Switch, ActivityIndicator,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { guardiansAPI, userAPI } from '../services/api';

const PINK = '#C2185B';
const PINK_LIGHT = '#FCE4EC';

const RELATIONS = ['parent', 'sibling', 'friend', 'partner', 'other'];

export default function ProfileScreen({ onLogout }: any) {
  const [user, setUser] = useState<any>(null);
  const [guardians, setGuardians] = useState<any[]>([]);
  const [settings, setSettings] = useState({ audioMonitoring: false, shakeToSOS: true, shareLocationWithGuardians: true, sosCountdown: 5 });
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [newGuardian, setNewGuardian] = useState({ name: '', phone: '', email: '', relation: 'parent' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadAll();
  }, []);

  const loadAll = async () => {
    setLoading(true);
    try {
      const stored = await AsyncStorage.getItem('user');
      if (stored) setUser(JSON.parse(stored));
      const [guardiansRes, profileRes] = await Promise.all([
        guardiansAPI.list(),
        userAPI.getProfile(),
      ]);
      setGuardians(guardiansRes.data.guardians);
      setSettings(profileRes.data.user.settings);
    } catch {}
    setLoading(false);
  };

  const addGuardian = async () => {
    if (!newGuardian.name.trim() || !newGuardian.phone.trim()) {
      Alert.alert('Required', 'Name and phone number are required.');
      return;
    }
    setSaving(true);
    try {
      await guardiansAPI.add(newGuardian);
      setNewGuardian({ name: '', phone: '', email: '', relation: 'parent' });
      setAddModalVisible(false);
      await loadAll();
      Alert.alert('Guardian added!', `${newGuardian.name} will be notified in case of an SOS.`);
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.error || 'Failed to add guardian.');
    }
    setSaving(false);
  };

  const removeGuardian = (id: string, name: string) => {
    Alert.alert('Remove Guardian', `Remove ${name} from your guardians?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove', style: 'destructive',
        onPress: async () => {
          try {
            await guardiansAPI.remove(id);
            setGuardians((g) => g.filter((x) => x._id !== id));
          } catch {}
        },
      },
    ]);
  };

  const updateSetting = async (key: string, value: any) => {
    const updated = { ...settings, [key]: value };
    setSettings(updated);
    await AsyncStorage.setItem('settings', JSON.stringify(updated));
    try {
      await userAPI.updateSettings({ [key]: value });
    } catch {}
  };

  const handleLogout = async () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out', style: 'destructive',
        onPress: async () => {
          await AsyncStorage.multiRemove(['token', 'user', 'settings']);
          onLogout();
        },
      },
    ]);
  };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color={PINK} /></View>;
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* User card */}
      <View style={styles.userCard}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarText}>{user?.name?.[0]?.toUpperCase() || '?'}</Text>
        </View>
        <View>
          <Text style={styles.userName}>{user?.name || 'User'}</Text>
          <Text style={styles.userEmail}>{user?.email}</Text>
          <Text style={styles.userPhone}>{user?.phone}</Text>
        </View>
      </View>

      {/* Guardians section */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>My Guardians</Text>
          <TouchableOpacity style={styles.addBtn} onPress={() => setAddModalVisible(true)} disabled={guardians.length >= 5}>
            <Ionicons name="add" size={18} color="#fff" />
            <Text style={styles.addBtnText}>Add</Text>
          </TouchableOpacity>
        </View>

        {guardians.length === 0 ? (
          <TouchableOpacity style={styles.emptyGuardians} onPress={() => setAddModalVisible(true)}>
            <Ionicons name="people-outline" size={32} color={PINK} />
            <Text style={styles.emptyGuardiansText}>No guardians added yet</Text>
            <Text style={styles.emptyGuardiansSub}>Add trusted contacts to notify in an emergency</Text>
          </TouchableOpacity>
        ) : (
          guardians.map((g) => (
            <View key={g._id} style={styles.guardianCard}>
              <View style={styles.guardianAvatar}>
                <Text style={styles.guardianAvatarText}>{g.name[0].toUpperCase()}</Text>
              </View>
              <View style={styles.guardianInfo}>
                <Text style={styles.guardianName}>{g.name}</Text>
                <Text style={styles.guardianDetail}>{g.phone}</Text>
                <Text style={styles.guardianRelation}>{g.relation}</Text>
              </View>
              <TouchableOpacity onPress={() => removeGuardian(g._id, g.name)} style={styles.removeBtn}>
                <Ionicons name="trash-outline" size={20} color="#E53935" />
              </TouchableOpacity>
            </View>
          ))
        )}
      </View>

      {/* Settings section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Safety Settings</Text>
        {[
          { key: 'shakeToSOS', label: 'Shake to trigger SOS', sub: 'Shake phone 3x quickly', icon: 'phone-portrait-outline' },
          { key: 'audioMonitoring', label: 'Audio distress detection', sub: 'AI monitors for distress keywords', icon: 'mic-outline' },
          { key: 'shareLocationWithGuardians', label: 'Share live location', sub: 'Guardians can see your location', icon: 'location-outline' },
        ].map(({ key, label, sub, icon }) => (
          <View key={key} style={styles.settingRow}>
            <Ionicons name={icon as any} size={22} color={PINK} style={styles.settingIcon} />
            <View style={styles.settingInfo}>
              <Text style={styles.settingLabel}>{label}</Text>
              <Text style={styles.settingSub}>{sub}</Text>
            </View>
            <Switch
              value={(settings as any)[key]}
              onValueChange={(v) => updateSetting(key, v)}
              trackColor={{ false: '#ddd', true: '#F48FB1' }}
              thumbColor={(settings as any)[key] ? PINK : '#aaa'}
            />
          </View>
        ))}
      </View>

      {/* Helplines quick access */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Emergency Helplines</Text>
        {[
          { name: 'Police', number: '100', icon: 'shield-outline' },
          { name: 'Women Helpline', number: '1091', icon: 'woman-outline' },
          { name: 'One Stop Centre', number: '181', icon: 'home-outline' },
          { name: 'Cyber Crime', number: '1930', icon: 'laptop-outline' },
        ].map((h) => (
          <View key={h.number} style={styles.helplineRow}>
            <Ionicons name={h.icon as any} size={20} color={PINK} />
            <Text style={styles.helplineName}>{h.name}</Text>
            <Text style={styles.helplineNum}>{h.number}</Text>
          </View>
        ))}
      </View>

      <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
        <Ionicons name="log-out-outline" size={20} color="#E53935" />
        <Text style={styles.logoutBtnText}>Sign Out</Text>
      </TouchableOpacity>

      <Text style={styles.version}>ShieldHer v1.0.0 • Devcation Delhi 2026</Text>

      {/* Add Guardian Modal */}
      <Modal visible={addModalVisible} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Add Guardian</Text>
            <TouchableOpacity onPress={() => setAddModalVisible(false)}>
              <Ionicons name="close" size={28} color="#333" />
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.modalBody}>
            {[
              { field: 'name', placeholder: 'Full name *', keyboard: 'default' },
              { field: 'phone', placeholder: 'Phone number (e.g. +919876543210) *', keyboard: 'phone-pad' },
              { field: 'email', placeholder: 'Email (optional)', keyboard: 'email-address' },
            ].map(({ field, placeholder, keyboard }) => (
              <TextInput
                key={field}
                style={styles.modalInput}
                placeholder={placeholder}
                placeholderTextColor="#aaa"
                value={(newGuardian as any)[field]}
                onChangeText={(v) => setNewGuardian((g) => ({ ...g, [field]: v }))}
                keyboardType={keyboard as any}
                autoCapitalize={field === 'name' ? 'words' : 'none'}
              />
            ))}

            <Text style={styles.fieldLabel}>Relation</Text>
            <View style={styles.relationsRow}>
              {RELATIONS.map((r) => (
                <TouchableOpacity
                  key={r}
                  style={[styles.relationChip, newGuardian.relation === r && styles.relationChipSelected]}
                  onPress={() => setNewGuardian((g) => ({ ...g, relation: r }))}
                >
                  <Text style={[styles.relationChipText, newGuardian.relation === r && styles.relationChipTextSelected]}>
                    {r.charAt(0).toUpperCase() + r.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.guardianNote}>
              📱 Your guardian will receive an SMS with a live tracking link whenever you trigger SOS.
            </Text>

            <TouchableOpacity style={styles.saveBtn} onPress={addGuardian} disabled={saving}>
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Add Guardian</Text>}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF8F9' },
  content: { padding: 20, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  userCard: {
    flexDirection: 'row', alignItems: 'center', gap: 16,
    backgroundColor: '#fff', borderRadius: 16, padding: 20, marginBottom: 20,
    borderWidth: 1, borderColor: '#F8BBD9',
  },
  avatarCircle: {
    width: 60, height: 60, borderRadius: 30, backgroundColor: PINK,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { fontSize: 26, fontWeight: '700', color: '#fff' },
  userName: { fontSize: 18, fontWeight: '700', color: '#222' },
  userEmail: { fontSize: 13, color: '#666', marginTop: 2 },
  userPhone: { fontSize: 13, color: '#666' },
  section: { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: '#F8BBD9' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#222', marginBottom: 4 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: PINK, borderRadius: 20, paddingVertical: 6, paddingHorizontal: 14 },
  addBtnText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  emptyGuardians: { alignItems: 'center', padding: 24, gap: 8 },
  emptyGuardiansText: { fontSize: 15, fontWeight: '600', color: '#555' },
  emptyGuardiansSub: { fontSize: 13, color: '#999', textAlign: 'center' },
  guardianCard: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#F5F5F5' },
  guardianAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: PINK_LIGHT, alignItems: 'center', justifyContent: 'center' },
  guardianAvatarText: { fontSize: 18, fontWeight: '700', color: PINK },
  guardianInfo: { flex: 1 },
  guardianName: { fontSize: 15, fontWeight: '600', color: '#222' },
  guardianDetail: { fontSize: 13, color: '#666' },
  guardianRelation: { fontSize: 11, color: PINK, fontWeight: '500', textTransform: 'capitalize', marginTop: 2 },
  removeBtn: { padding: 8 },
  settingRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F5F5F5' },
  settingIcon: { marginRight: 12 },
  settingInfo: { flex: 1 },
  settingLabel: { fontSize: 14, fontWeight: '600', color: '#222' },
  settingSub: { fontSize: 12, color: '#999', marginTop: 2 },
  helplineRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F5F5F5' },
  helplineName: { flex: 1, fontSize: 14, color: '#333', fontWeight: '500' },
  helplineNum: { fontSize: 15, fontWeight: '700', color: PINK },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 16, borderRadius: 14, borderWidth: 1.5, borderColor: '#E53935', marginBottom: 16 },
  logoutBtnText: { color: '#E53935', fontSize: 16, fontWeight: '600' },
  version: { textAlign: 'center', fontSize: 11, color: '#ccc' },
  modal: { flex: 1, backgroundColor: '#fff' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: '#eee' },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#333' },
  modalBody: { padding: 20 },
  modalInput: { borderWidth: 1.5, borderColor: '#eee', borderRadius: 12, padding: 14, fontSize: 15, marginBottom: 12, color: '#333', backgroundColor: '#FAFAFA' },
  fieldLabel: { fontSize: 14, fontWeight: '600', color: '#333', marginBottom: 8 },
  relationsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  relationChip: { paddingVertical: 7, paddingHorizontal: 16, borderRadius: 20, borderWidth: 1.5, borderColor: '#ddd' },
  relationChipSelected: { borderColor: PINK, backgroundColor: PINK_LIGHT },
  relationChipText: { fontSize: 13, color: '#555' },
  relationChipTextSelected: { color: PINK, fontWeight: '600' },
  guardianNote: { fontSize: 13, color: '#666', backgroundColor: '#F5F5F5', padding: 12, borderRadius: 10, marginBottom: 20, lineHeight: 18 },
  saveBtn: { backgroundColor: PINK, borderRadius: 14, height: 52, alignItems: 'center', justifyContent: 'center', marginBottom: 40 },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  PINK_LIGHT: '#FCE4EC',
});

const PINK_LIGHT = '#FCE4EC';
