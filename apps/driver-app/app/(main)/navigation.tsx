import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import * as Location from 'expo-location';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { setMissionArrived } from '../../src/api';
import { Colors, WS_BASE_URL, MissionStatus } from '../../src/constants';
import { useAppStore } from '../../src/store';

const BENGALURU_COORDS = { latitude: 12.9716, longitude: 77.5946, latitudeDelta: 0.05, longitudeDelta: 0.05 };

// Mock coordinates for corridors (real app pulls from junction registry)
const JUNCTION_COORDS: Record<string, { latitude: number; longitude: number }> = {
  J1: { latitude: 12.9819, longitude: 77.5939 },
  J2: { latitude: 12.9738, longitude: 77.5974 },
  J3: { latitude: 12.9716, longitude: 77.5946 },
  J4: { latitude: 12.9640, longitude: 77.5828 },
  J5: { latitude: 12.9600, longitude: 77.5700 },
};

export default function NavigationScreen() {
  const mission = useAppStore((s) => s.activeMission);
  const setActiveMission = useAppStore((s) => s.setActiveMission);
  const user = useAppStore((s) => s.user);
  const qc = useQueryClient();

  const [position, setPosition] = useState<{ latitude: number; longitude: number } | null>(null);
  const [speed, setSpeed] = useState<number>(0);
  const [eta, setEta] = useState('—');
  const [junctionSignals, setJunctionSignals] = useState<Record<string, string>>({});
  const wsRef = useRef<WebSocket | null>(null);
  const mapRef = useRef<MapView>(null);

  // GPS tracking
  useEffect(() => {
    let sub: Location.LocationSubscription | null = null;
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      sub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, distanceInterval: 10, timeInterval: 2000 },
        (loc) => {
          const pos = { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
          setPosition(pos);
          setSpeed(Math.round((loc.coords.speed ?? 0) * 3.6)); // m/s → km/h
          // Send GPS to backend via WebSocket
          wsRef.current?.readyState === WebSocket.OPEN &&
            wsRef.current?.send(JSON.stringify({ type: 'gps_update', ...pos }));
          // Pan map
          mapRef.current?.animateToRegion({ ...pos, latitudeDelta: 0.01, longitudeDelta: 0.01 }, 500);
        }
      );
    })();
    return () => { sub?.remove(); };
  }, []);

  // WebSocket for real-time signal state updates
  useEffect(() => {
    if (!user?.ambulanceCode) return;
    const ws = new WebSocket(`${WS_BASE_URL}/ws/driver/${user.ambulanceCode}`);
    wsRef.current = ws;
    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);
        if (msg.event === 'corridor_activated') {
          Alert.alert('Corridor Activated', 'Green corridor is now ACTIVE. All signals pre-cleared.');
        }
        if (msg.event === 'signal_state') {
          setJunctionSignals((prev) => ({ ...prev, [msg.junction_code]: msg.state }));
        }
      } catch {}
    };
    return () => ws.close();
  }, [user?.ambulanceCode]);

  const arrivedMut = useMutation({
    mutationFn: () => setMissionArrived(mission!.id),
    onSuccess: (updated) => {
      setActiveMission(updated);
      qc.invalidateQueries({ queryKey: ['driver-missions'] });
      Alert.alert('Arrived!', 'Mission marked as arrived at hospital.', [
        { text: 'OK', onPress: () => router.replace('/(main)/') },
      ]);
    },
    onError: () => Alert.alert('Error', 'Could not mark arrival.'),
  });

  if (!mission) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <Text style={{ color: Colors.muted, fontSize: 16 }}>No active mission.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const junctionSeq: string[] = mission.junction_sequence ?? [];
  const corridorCoords = junctionSeq
    .map((j) => JUNCTION_COORDS[j])
    .filter(Boolean);

  const pickupMarker =
    mission.pickup_lat != null && mission.pickup_lng != null
      ? { latitude: mission.pickup_lat, longitude: mission.pickup_lng }
      : null;

  return (
    <View style={styles.root}>
      {/* Signal Status Bar */}
      <SafeAreaView style={styles.topBar} edges={['top']}>
        <View style={styles.topBarInner}>
          {junctionSeq.length > 0 ? (
            <>
              <View style={styles.corridorActive}>
                <View style={styles.greenDot} />
                <Text style={styles.corridorLabel}>CORRIDOR ACTIVE</Text>
              </View>
              <ScrollableJunctions junctions={junctionSeq} signals={junctionSignals} />
            </>
          ) : (
            <Text style={styles.noCorridorText}>No corridor — standard navigation</Text>
          )}
        </View>
      </SafeAreaView>

      {/* Full-screen Map */}
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        provider={PROVIDER_GOOGLE}
        initialRegion={
          pickupMarker
            ? { ...pickupMarker, latitudeDelta: 0.05, longitudeDelta: 0.05 }
            : BENGALURU_COORDS
        }
        showsUserLocation
        showsMyLocationButton={false}
        customMapStyle={darkMapStyle}
      >
        {/* Pickup marker */}
        {pickupMarker && (
          <Marker coordinate={pickupMarker} title="Pickup Location">
            <View style={styles.pickupMarker}>
              <Text style={{ fontSize: 20 }}>📍</Text>
            </View>
          </Marker>
        )}

        {/* Corridor junction markers */}
        {junctionSeq.map((code) => {
          const coord = JUNCTION_COORDS[code];
          if (!coord) return null;
          const state = junctionSignals[code] ?? 'GREEN';
          return (
            <Marker key={code} coordinate={coord} title={`Junction ${code}`}>
              <View style={[styles.junctionMarker, { borderColor: state === 'GREEN' ? Colors.green : Colors.red }]}>
                <Text style={styles.junctionCode}>{code}</Text>
                <View style={[styles.junctionLight, { backgroundColor: state === 'GREEN' ? Colors.green : Colors.red }]} />
              </View>
            </Marker>
          );
        })}

        {/* Corridor polyline */}
        {corridorCoords.length > 1 && (
          <Polyline
            coordinates={corridorCoords}
            strokeWidth={5}
            strokeColor={Colors.green}
            lineDashPattern={[10, 4]}
          />
        )}
      </MapView>

      {/* Bottom HUD */}
      <View style={styles.hud}>
        <View style={styles.hudRow}>
          <View style={styles.hudStat}>
            <Text style={styles.hudValue}>{speed}</Text>
            <Text style={styles.hudUnit}>km/h</Text>
          </View>
          <View style={styles.hudCenter}>
            <Text style={styles.hudMission}>{mission.mission_code}</Text>
            <Text style={styles.hudStatus}>{mission.status.replace('_', ' ').toUpperCase()}</Text>
          </View>
          <View style={styles.hudStat}>
            <Text style={styles.hudValue}>{eta}</Text>
            <Text style={styles.hudUnit}>ETA</Text>
          </View>
        </View>

        {junctionSeq.length > 0 && (
          <View style={styles.nextSignal}>
            <Text style={styles.nextLabel}>NEXT JUNCTION</Text>
            <Text style={styles.nextValue}>{junctionSeq[0]} · {junctionSignals[junctionSeq[0]] ?? 'GREEN'}</Text>
            <View style={[styles.signalDot, {
              backgroundColor: (junctionSignals[junctionSeq[0]] ?? 'GREEN') === 'GREEN' ? Colors.green : Colors.red
            }]} />
          </View>
        )}

        <TouchableOpacity
          style={styles.arrivedBtn}
          onPress={() =>
            Alert.alert('Confirm Arrival?', 'Mark mission as arrived at hospital?', [
              { text: 'Not yet', style: 'cancel' },
              { text: 'Arrived!', style: 'default', onPress: () => arrivedMut.mutate() },
            ])
          }
          disabled={arrivedMut.isPending || mission.status !== MissionStatus.EN_ROUTE}
          activeOpacity={0.85}
        >
          <Text style={styles.arrivedBtnText}>
            {arrivedMut.isPending ? 'Marking Arrival…' : '🏥  Arrived at Hospital'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function ScrollableJunctions({
  junctions,
  signals,
}: {
  junctions: string[];
  signals: Record<string, string>;
}) {
  return (
    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
      {junctions.map((j) => {
        const state = signals[j] ?? 'GREEN';
        return (
          <View key={j} style={[styles.junctionPill, { borderColor: state === 'GREEN' ? Colors.green : Colors.red }]}>
            <View style={[styles.pillDot, { backgroundColor: state === 'GREEN' ? Colors.green : Colors.red }]} />
            <Text style={[styles.pillText, { color: state === 'GREEN' ? Colors.green : Colors.red }]}>{j}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  safe: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 },
  topBar: { backgroundColor: Colors.overlay, borderBottomWidth: 1, borderBottomColor: Colors.border },
  topBarInner: { paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
  corridorActive: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  greenDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.green },
  corridorLabel: { fontSize: 12, fontWeight: '700', color: Colors.green, letterSpacing: 1.5 },
  noCorridorText: { fontSize: 12, color: Colors.muted },
  junctionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  pillDot: { width: 6, height: 6, borderRadius: 3 },
  pillText: { fontSize: 11, fontWeight: '700' },
  pickupMarker: { padding: 4 },
  junctionMarker: {
    backgroundColor: Colors.card,
    borderWidth: 2,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignItems: 'center',
    gap: 4,
  },
  junctionCode: { fontSize: 11, fontWeight: '800', color: Colors.white },
  junctionLight: { width: 8, height: 8, borderRadius: 4 },
  hud: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.overlay,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 32,
    gap: 12,
    backdropFilter: 'blur(20px)',
  },
  hudRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hudStat: { alignItems: 'center', backgroundColor: Colors.card, padding: 12, borderRadius: 12, minWidth: 70 },
  hudValue: { fontSize: 24, fontWeight: '800', color: Colors.white },
  hudUnit: { fontSize: 11, color: Colors.muted, marginTop: 2 },
  hudCenter: { alignItems: 'center' },
  hudMission: { fontSize: 18, fontWeight: '800', color: Colors.white },
  hudStatus: { fontSize: 11, color: Colors.green, fontWeight: '600', letterSpacing: 1, marginTop: 2 },
  nextSignal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  nextLabel: { fontSize: 10, color: Colors.muted, letterSpacing: 1, flex: 1 },
  nextValue: { fontSize: 13, fontWeight: '700', color: Colors.green },
  signalDot: { width: 10, height: 10, borderRadius: 5 },
  arrivedBtn: {
    backgroundColor: Colors.blue,
    borderRadius: 16,
    height: 54,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: Colors.blue,
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  arrivedBtnText: { fontSize: 16, fontWeight: '700', color: Colors.white },
});

const darkMapStyle = [
  { elementType: 'geometry', stylers: [{ color: '#1E293B' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0F172A' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#94A3B8' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#334155' }] },
  { featureType: 'road.arterial', elementType: 'labels.text.fill', stylers: [{ color: '#CBD5E1' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0F172A' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
];
