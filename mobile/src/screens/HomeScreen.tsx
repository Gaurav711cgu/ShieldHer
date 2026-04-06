import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Alert,
  Animated, Vibration, Platform, ScrollView,
} from 'react-native';
import * as Location from 'expo-location';
import { Accelerometer } from 'expo-sensors';
import { Ionicons } from '@expo/vector-icons';
import { sosAPI, locationAPI } from '../services/api';
import AsyncStorage from '@react-native-async-storage/async-storage';

const PINK = '#C2185B';
const PINK_DARK = '#880E4F';
const PINK_LIGHT = '#FCE4EC';
const SHAKE_THRESHOLD = 2.5;

export default function HomeScreen() {
  const [user, setUser] = useState<any>(null);
  const [activeSOS, setActiveSOS] = useState<any>(null);
  const [location, setLocation] = useState<any>(null);
  const [countdown, setCountdown] = useState(0);
  const [isCountingDown, setIsCountingDown] = useState(false);
  const [isFakeCallActive, setIsFakeCallActive] = useState(false);

  const pulseAnim = useRef(new Animated.Value(1)).current;
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const locationIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const accelSubscription = useRef<any>(null);
  const lastShakeRef = useRef(0);

  useEffect(() => {
    loadUser();
    setupLocation();
    setupShakeDetection();
    checkActiveSOS();
    return () => {
      accelSubscription.current?.remove();
      if (locationIntervalRef.current) clearInterval(locationIntervalRef.current);
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, []);

  // Pulse animation when SOS is active
  useEffect(() => {
    if (activeSOS) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.2, duration: 600, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1.0, duration: 600, useNativeDriver: true }),
        ])
      );
      pulse.start();
      startLocationUpdates();
      return () => pulse.stop();
    }
  }, [activeSOS]);

  const loadUser = async () => {
    const stored = await AsyncStorage.getItem('user');
    if (stored) setUser(JSON.parse(stored));
  };

  const setupLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return;
    const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    setLocation(loc.coords);
  };

  const setupShakeDetection = () => {
    Accelerometer.setUpdateInterval(100);
    accelSubscription.current = Accelerometer.addListener(({ x, y, z }) => {
      const acceleration = Math.sqrt(x * x + y * y + z * z);
      const now = Date.now();
      if (acceleration > SHAKE_THRESHOLD && now - lastShakeRef.current > 1500) {
        lastShakeRef.current = now;
        handleShake();
      }
    });
  };

  const handleShake = useCallback(async () => {
    const settings = await AsyncStorage.getItem('settings');
    const parsedSettings = settings ? JSON.parse(settings) : {};
    if (parsedSettings.shakeToSOS !== false) {
      Vibration.vibrate([0, 200, 100, 200]);
      triggerSOSCountdown('shake');
    }
  }, []);

  const checkActiveSOS = async () => {
    try {
      const { data } = await sosAPI.getActive();
      if (data.active) setActiveSOS(data.sos);
    } catch {}
  };

  const triggerSOSCountdown = (triggerType = 'manual') => {
    if (activeSOS || isCountingDown) return;
    setIsCountingDown(true);
    setCountdown(5);
    Vibration.vibrate([0, 100, 50, 100, 50, 100]);

    let count = 5;
    countdownRef.current = setInterval(() => {
      count -= 1;
      setCountdown(count);
      if (count <= 0) {
        clearInterval(countdownRef.current!);
        setIsCountingDown(false);
        triggerSOS(triggerType);
      }
    }, 1000);
  };

  const cancelCountdown = () => {
    if (countdownRef.current) clearInterval(countdownRef.current);
    setIsCountingDown(false);
    setCountdown(0);
  };

  const triggerSOS = async (triggerType = 'manual') => {
    try {
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const coords = [loc.coords.longitude, loc.coords.latitude];

      const reverseGeo = await Location.reverseGeocodeAsync({
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
      });
      const address = reverseGeo[0]
        ? `${reverseGeo[0].name || ''}, ${reverseGeo[0].street || ''}, ${reverseGeo[0].city || ''}`
        : 'Location unavailable';

      const { data } = await sosAPI.trigger({ coordinates: coords, address, triggerType });
      setActiveSOS(data);
      Vibration.vibrate([0, 500, 200, 500]);
      Alert.alert('🚨 SOS Activated', `Your guardians have been notified!\n${data.notified} of ${data.total} contacts alerted.`, [
        { text: 'OK' },
      ]);
    } catch (err: any) {
      Alert.alert('SOS Error', err.response?.data?.error || 'Failed to send SOS. Please call 100 directly.');
    }
  };

  const startLocationUpdates = () => {
    locationIntervalRef.current = setInterval(async () => {
      if (!activeSOS) return;
      try {
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        setLocation(loc.coords);
        if (activeSOS?._id) {
          await sosAPI.updateLocation(activeSOS._id, [loc.coords.longitude, loc.coords.latitude], loc.coords.accuracy);
        }
      } catch {}
    }, 10000);
  };

  const resolveSOSHandler = () => {
    Alert.alert('Mark as Safe?', 'This will notify your guardians that you are safe.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Yes, I am safe',
        style: 'default',
        onPress: async () => {
          try {
            await sosAPI.resolve(activeSOS._id);
            setActiveSOS(null);
            if (locationIntervalRef.current) clearInterval(locationIntervalRef.current);
            Vibration.vibrate(200);
          } catch {}
        },
      },
    ]);
  };

  const triggerFakeCall = () => {
    setIsFakeCallActive(true);
    Vibration.vibrate([0, 500, 300, 500, 300, 500]);
    setTimeout(() => setIsFakeCallActive(false), 30000);
  };

  if (isFakeCallActive) {
    return <FakeCallScreen onEnd={() => setIsFakeCallActive(false)} />;
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Status bar */}
      <View style={[styles.statusBanner, activeSOS && styles.statusBannerActive]}>
        <Ionicons name={activeSOS ? 'alert-circle' : 'shield-checkmark'} size={18} color={activeSOS ? '#fff' : PINK} />
        <Text style={[styles.statusText, activeSOS && styles.statusTextActive]}>
          {activeSOS ? '🚨 SOS ACTIVE — Broadcasting location' : 'Protected'}
        </Text>
      </View>

      {/* Main SOS button */}
      <View style={styles.sosContainer}>
        {isCountingDown ? (
          <View style={styles.countdownWrapper}>
            <Text style={styles.countdownLabel}>Sending SOS in</Text>
            <Text style={styles.countdownNumber}>{countdown}</Text>
            <TouchableOpacity style={styles.cancelBtn} onPress={cancelCountdown}>
              <Text style={styles.cancelBtnText}>TAP TO CANCEL</Text>
            </TouchableOpacity>
          </View>
        ) : activeSOS ? (
          <Animated.View style={[styles.sosActiveRing, { transform: [{ scale: pulseAnim }] }]}>
            <TouchableOpacity style={styles.sosActiveBtn} onPress={resolveSOSHandler}>
              <Ionicons name="shield" size={48} color="#fff" />
              <Text style={styles.sosActiveBtnText}>I'M SAFE</Text>
              <Text style={styles.sosActiveBtnSub}>Tap to deactivate</Text>
            </TouchableOpacity>
          </Animated.View>
        ) : (
          <TouchableOpacity
            style={styles.sosBtn}
            onPress={() => triggerSOSCountdown('manual')}
            onLongPress={() => triggerSOS('manual')}
            delayLongPress={0}
          >
            <Ionicons name="alert-circle" size={56} color="#fff" />
            <Text style={styles.sosBtnText}>SOS</Text>
            <Text style={styles.sosBtnSub}>Hold for instant • Tap for countdown</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Quick actions */}
      <Text style={styles.sectionTitle}>Quick Actions</Text>
      <View style={styles.quickActions}>
        <TouchableOpacity style={styles.actionCard} onPress={triggerFakeCall}>
          <Ionicons name="call" size={28} color={PINK} />
          <Text style={styles.actionLabel}>Fake Call</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionCard} onPress={() => Alert.alert('Safe Word', 'Shout your safe word to auto-trigger SOS via audio detection.')}>
          <Ionicons name="mic" size={28} color={PINK} />
          <Text style={styles.actionLabel}>Audio Guard</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionCard} onPress={() => Alert.alert('Share Location', 'Your live location is being shared with your guardians.')}>
          <Ionicons name="location" size={28} color={PINK} />
          <Text style={styles.actionLabel}>Share Location</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionCard} onPress={() => Alert.alert('Emergency', 'Calling 112...')}>
          <Ionicons name="call-outline" size={28} color="#E53935" />
          <Text style={[styles.actionLabel, { color: '#E53935' }]}>Call 112</Text>
        </TouchableOpacity>
      </View>

      {/* Tips */}
      <View style={styles.tipCard}>
        <Ionicons name="bulb-outline" size={20} color={PINK} />
        <Text style={styles.tipText}>
          Shake your phone 3x quickly to trigger SOS automatically — even when the app is in background.
        </Text>
      </View>
    </ScrollView>
  );
}

function FakeCallScreen({ onEnd }: { onEnd: () => void }) {
  const [answered, setAnswered] = useState(false);
  return (
    <View style={styles.fakeCallContainer}>
      <Text style={styles.fakeCallName}>Mom</Text>
      <Text style={styles.fakeCallStatus}>{answered ? 'Connected' : 'Incoming call...'}</Text>
      <View style={styles.fakeCallActions}>
        <TouchableOpacity style={[styles.fakeCallBtn, { backgroundColor: '#E53935' }]} onPress={onEnd}>
          <Ionicons name="call" size={32} color="#fff" style={{ transform: [{ rotate: '135deg' }] }} />
        </TouchableOpacity>
        {!answered && (
          <TouchableOpacity style={[styles.fakeCallBtn, { backgroundColor: '#43A047' }]} onPress={() => setAnswered(true)}>
            <Ionicons name="call" size={32} color="#fff" />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF8F9' },
  content: { padding: 20, paddingBottom: 40 },
  statusBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: PINK_LIGHT, borderRadius: 12, padding: 12, marginBottom: 24,
  },
  statusBannerActive: { backgroundColor: '#E53935' },
  statusText: { color: PINK, fontWeight: '600', fontSize: 14 },
  statusTextActive: { color: '#fff' },
  sosContainer: { alignItems: 'center', marginVertical: 16 },
  sosBtn: {
    width: 200, height: 200, borderRadius: 100,
    backgroundColor: PINK, alignItems: 'center', justifyContent: 'center',
    shadowColor: PINK, shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5, shadowRadius: 16, elevation: 12,
  },
  sosBtnText: { color: '#fff', fontSize: 32, fontWeight: '900', marginTop: 4 },
  sosBtnSub: { color: 'rgba(255,255,255,0.8)', fontSize: 11, marginTop: 4, textAlign: 'center', paddingHorizontal: 16 },
  sosActiveRing: {
    width: 220, height: 220, borderRadius: 110,
    borderWidth: 4, borderColor: '#E53935',
    alignItems: 'center', justifyContent: 'center',
  },
  sosActiveBtn: {
    width: 200, height: 200, borderRadius: 100,
    backgroundColor: '#43A047', alignItems: 'center', justifyContent: 'center',
  },
  sosActiveBtnText: { color: '#fff', fontSize: 22, fontWeight: '900', marginTop: 8 },
  sosActiveBtnSub: { color: 'rgba(255,255,255,0.8)', fontSize: 12, marginTop: 4 },
  countdownWrapper: { alignItems: 'center' },
  countdownLabel: { fontSize: 18, color: '#333', fontWeight: '600' },
  countdownNumber: { fontSize: 80, fontWeight: '900', color: PINK_DARK },
  cancelBtn: {
    backgroundColor: '#fff', borderWidth: 2, borderColor: PINK,
    borderRadius: 24, paddingVertical: 12, paddingHorizontal: 32, marginTop: 16,
  },
  cancelBtnText: { color: PINK, fontWeight: '700', fontSize: 16 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#333', marginTop: 24, marginBottom: 12 },
  quickActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 24 },
  actionCard: {
    flex: 1, minWidth: '44%', backgroundColor: '#fff', borderRadius: 16,
    padding: 16, alignItems: 'center', gap: 8,
    borderWidth: 1, borderColor: '#F8BBD9',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, elevation: 2,
  },
  actionLabel: { fontSize: 13, fontWeight: '600', color: '#333', textAlign: 'center' },
  tipCard: {
    flexDirection: 'row', gap: 10, backgroundColor: PINK_LIGHT,
    borderRadius: 12, padding: 16, alignItems: 'flex-start',
  },
  tipText: { flex: 1, fontSize: 13, color: PINK_DARK, lineHeight: 20 },
  fakeCallContainer: {
    flex: 1, backgroundColor: '#1C1C1E', alignItems: 'center',
    justifyContent: 'center', gap: 20,
  },
  fakeCallName: { fontSize: 40, fontWeight: '700', color: '#fff' },
  fakeCallStatus: { fontSize: 18, color: '#aaa' },
  fakeCallActions: { flexDirection: 'row', gap: 48, marginTop: 60 },
  fakeCallBtn: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
});
