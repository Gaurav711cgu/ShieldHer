import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Modal,
  TextInput, ScrollView, Alert,
} from 'react-native';
import MapView, { Marker, Circle, Heatmap } from 'react-native-maps';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { incidentsAPI, routeAPI } from '../services/api';

const PINK = '#C2185B';

const INCIDENT_TYPES = [
  { id: 'harassment', label: 'Harassment', color: '#FF5722', icon: '⚠️' },
  { id: 'stalking', label: 'Stalking', color: '#9C27B0', icon: '👁️' },
  { id: 'theft', label: 'Theft', color: '#FF9800', icon: '💰' },
  { id: 'assault', label: 'Assault', color: '#F44336', icon: '🚨' },
  { id: 'poor_lighting', label: 'Poor Lighting', color: '#607D8B', icon: '💡' },
  { id: 'unsafe_area', label: 'Unsafe Area', color: '#795548', icon: '🚧' },
];

export default function MapScreen() {
  const mapRef = useRef<MapView>(null);
  const [location, setLocation] = useState<any>(null);
  const [heatmapData, setHeatmapData] = useState<any[]>([]);
  const [nearbyIncidents, setNearbyIncidents] = useState<any[]>([]);
  const [reportModalVisible, setReportModalVisible] = useState(false);
  const [selectedType, setSelectedType] = useState('harassment');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState(3);

  useEffect(() => {
    initMap();
  }, []);

  const initMap = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return;
    const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    setLocation(loc.coords);
    fetchHeatmap(loc.coords.latitude, loc.coords.longitude);
    fetchNearby(loc.coords.latitude, loc.coords.longitude);
  };

  const fetchHeatmap = async (lat: number, lng: number) => {
    try {
      const { data } = await incidentsAPI.getHeatmap(lat, lng, 8000);
      setHeatmapData(data.data);
    } catch {}
  };

  const fetchNearby = async (lat: number, lng: number) => {
    try {
      const { data } = await incidentsAPI.getNearby(lat, lng, 1500);
      setNearbyIncidents(data.incidents);
    } catch {}
  };

  const submitReport = async () => {
    if (!location) return;
    try {
      await incidentsAPI.report({
        type: selectedType,
        severity,
        coordinates: [location.longitude, location.latitude],
        description,
        timeOfDay: getTimeOfDay(),
        anonymous: true,
      });
      setReportModalVisible(false);
      setDescription('');
      Alert.alert('Thank you!', 'Your report helps keep the community safer.');
      fetchHeatmap(location.latitude, location.longitude);
    } catch {
      Alert.alert('Error', 'Failed to submit report. Please try again.');
    }
  };

  const getTimeOfDay = (): string => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return 'morning';
    if (hour >= 12 && hour < 17) return 'afternoon';
    if (hour >= 17 && hour < 20) return 'evening';
    if (hour >= 20 && hour < 23) return 'night';
    return 'late_night';
  };

  const getSeverityColor = (s: number) => {
    if (s >= 4) return '#F44336';
    if (s >= 3) return '#FF9800';
    return '#FFC107';
  };

  return (
    <View style={styles.container}>
      {location && (
        <MapView
          ref={mapRef}
          style={styles.map}
          initialRegion={{
            latitude: location.latitude,
            longitude: location.longitude,
            latitudeDelta: 0.05,
            longitudeDelta: 0.05,
          }}
          showsUserLocation
          showsMyLocationButton
        >
          {/* Safety heatmap circles */}
          {heatmapData.slice(0, 100).map((point, i) => (
            <Circle
              key={i}
              center={{ latitude: point.lat, longitude: point.lng }}
              radius={150}
              fillColor={`rgba(244,67,54,${point.intensity * 0.08})`}
              strokeColor="transparent"
            />
          ))}

          {/* Nearby incident markers */}
          {nearbyIncidents.map((inc, i) => {
            const typeInfo = INCIDENT_TYPES.find((t) => t.id === inc.type);
            return (
              <Marker
                key={i}
                coordinate={{ latitude: inc.location.coordinates[1], longitude: inc.location.coordinates[0] }}
                title={typeInfo?.label || inc.type}
                description={inc.description || inc.timeOfDay}
                pinColor={typeInfo?.color || '#F44336'}
              />
            );
          })}
        </MapView>
      )}

      {/* Legend */}
      <View style={styles.legend}>
        <Text style={styles.legendTitle}>Safety Map</Text>
        <Text style={styles.legendSub}>Red zones = reported incidents</Text>
      </View>

      {/* Report button */}
      <TouchableOpacity style={styles.reportBtn} onPress={() => setReportModalVisible(true)}>
        <Ionicons name="add-circle" size={24} color="#fff" />
        <Text style={styles.reportBtnText}>Report Incident</Text>
      </TouchableOpacity>

      {/* Nearby count */}
      {nearbyIncidents.length > 0 && (
        <View style={styles.nearbyBadge}>
          <Ionicons name="warning" size={14} color="#FF5722" />
          <Text style={styles.nearbyText}>{nearbyIncidents.length} incident(s) within 1.5km</Text>
        </View>
      )}

      {/* Report Modal */}
      <Modal visible={reportModalVisible} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Report an Incident</Text>
            <TouchableOpacity onPress={() => setReportModalVisible(false)}>
              <Ionicons name="close" size={28} color="#333" />
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.modalBody}>
            <Text style={styles.fieldLabel}>Incident Type</Text>
            <View style={styles.typeGrid}>
              {INCIDENT_TYPES.map((t) => (
                <TouchableOpacity
                  key={t.id}
                  style={[styles.typeChip, selectedType === t.id && styles.typeChipSelected]}
                  onPress={() => setSelectedType(t.id)}
                >
                  <Text style={styles.typeChipText}>{t.icon} {t.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.fieldLabel}>Severity (1 = minor, 5 = serious)</Text>
            <View style={styles.severityRow}>
              {[1, 2, 3, 4, 5].map((s) => (
                <TouchableOpacity
                  key={s}
                  style={[styles.severityBtn, severity === s && { backgroundColor: getSeverityColor(s) }]}
                  onPress={() => setSeverity(s)}
                >
                  <Text style={[styles.severityBtnText, severity === s && { color: '#fff' }]}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.fieldLabel}>Description (optional, anonymous)</Text>
            <TextInput
              style={styles.input}
              multiline
              numberOfLines={3}
              placeholder="Briefly describe what happened..."
              value={description}
              onChangeText={setDescription}
            />

            <Text style={styles.anonymousNote}>
              🔒 All reports are anonymous by default. Your identity is never shared.
            </Text>

            <TouchableOpacity style={styles.submitBtn} onPress={submitReport}>
              <Text style={styles.submitBtnText}>Submit Report</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
  legend: {
    position: 'absolute', top: 12, left: 12,
    backgroundColor: 'rgba(255,255,255,0.95)', borderRadius: 12,
    padding: 10, shadowColor: '#000', shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 2 }, elevation: 4,
  },
  legendTitle: { fontWeight: '700', fontSize: 14, color: '#333' },
  legendSub: { fontSize: 11, color: '#666', marginTop: 2 },
  reportBtn: {
    position: 'absolute', bottom: 24, right: 16,
    backgroundColor: PINK, flexDirection: 'row', alignItems: 'center',
    gap: 8, paddingVertical: 14, paddingHorizontal: 20, borderRadius: 28,
    shadowColor: PINK, shadowOpacity: 0.4, shadowOffset: { width: 0, height: 4 }, elevation: 6,
  },
  reportBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  nearbyBadge: {
    position: 'absolute', bottom: 80, right: 16,
    backgroundColor: '#FFF3E0', borderRadius: 20, flexDirection: 'row',
    alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 14,
    borderWidth: 1, borderColor: '#FF5722',
  },
  nearbyText: { fontSize: 12, color: '#FF5722', fontWeight: '600' },
  modal: { flex: 1, backgroundColor: '#fff' },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 20, borderBottomWidth: 1, borderBottomColor: '#eee',
  },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#333' },
  modalBody: { padding: 20 },
  fieldLabel: { fontSize: 14, fontWeight: '600', color: '#333', marginTop: 16, marginBottom: 8 },
  typeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  typeChip: {
    paddingVertical: 8, paddingHorizontal: 14, borderRadius: 20,
    borderWidth: 1, borderColor: '#ddd', backgroundColor: '#f5f5f5',
  },
  typeChipSelected: { borderColor: PINK, backgroundColor: '#FCE4EC' },
  typeChipText: { fontSize: 13, color: '#333' },
  severityRow: { flexDirection: 'row', gap: 12 },
  severityBtn: {
    width: 44, height: 44, borderRadius: 22, borderWidth: 1.5,
    borderColor: '#ddd', alignItems: 'center', justifyContent: 'center',
  },
  severityBtnText: { fontSize: 16, fontWeight: '700', color: '#666' },
  input: {
    borderWidth: 1, borderColor: '#ddd', borderRadius: 12,
    padding: 12, fontSize: 14, textAlignVertical: 'top', minHeight: 80,
  },
  anonymousNote: {
    marginTop: 16, fontSize: 13, color: '#666', backgroundColor: '#F5F5F5',
    padding: 12, borderRadius: 10, lineHeight: 18,
  },
  submitBtn: {
    backgroundColor: PINK, padding: 16, borderRadius: 14,
    alignItems: 'center', marginTop: 20, marginBottom: 40,
  },
  submitBtnText: { color: '#fff', fontSize: 17, fontWeight: '700' },
});
