import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchMissions } from '../../src/api';
import { Colors, WS_BASE_URL, MissionStatus } from '../../src/constants';
import { useAppStore } from '../../src/store';
import { router } from 'expo-router';

function StatCard({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <View style={[styles.statCard, { borderTopColor: accent ?? Colors.green }]}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function MissionBanner({ mission, onPress }: { mission: any; onPress: () => void }) {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 0.6, duration: 800, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);

  return (
    <TouchableOpacity style={styles.missionBanner} onPress={onPress} activeOpacity={0.85}>
      <Animated.View style={[styles.alertDot, { opacity: pulseAnim }]} />
      <View style={{ flex: 1 }}>
        <Text style={styles.missionTitle}>🚨 MISSION ASSIGNED — {mission.mission_code}</Text>
        <Text style={styles.missionSub}>{mission.pickup_address ?? 'Location pending'}</Text>
        <Text style={styles.missionPriority}>Priority: {mission.priority.toUpperCase()}</Text>
      </View>
      <Text style={{ color: Colors.white, fontSize: 20 }}>›</Text>
    </TouchableOpacity>
  );
}

export default function DashboardScreen() {
  const user = useAppStore((s) => s.user);
  const token = useAppStore((s) => s.token);
  const setActiveMission = useAppStore((s) => s.setActiveMission);
  const activeMission = useAppStore((s) => s.activeMission);
  const [wsStatus, setWsStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  const wsRef = useRef<WebSocket | null>(null);

  const { data: missions, refetch, isRefetching } = useQuery({
    queryKey: ['driver-missions'],
    queryFn: () => fetchMissions(MissionStatus.PENDING),
    enabled: !!token,
    refetchInterval: 10000,
  });

  // WebSocket connection for real-time mission push
  useEffect(() => {
    if (!user?.ambulanceCode) return;
    const ws = new WebSocket(`${WS_BASE_URL}/ws/driver/${user.ambulanceCode}`);
    wsRef.current = ws;

    ws.onopen = () => setWsStatus('connected');
    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);
        if (msg.event === 'mission_assigned') {
          setActiveMission(msg.mission);
          refetch();
        }
      } catch {}
    };
    ws.onclose = () => setWsStatus('disconnected');
    ws.onerror = () => setWsStatus('disconnected');

    return () => ws.close();
  }, [user?.ambulanceCode]);

  const now = new Date();
  const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  const dateStr = now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

  const pendingMissions = missions?.items ?? [];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Hello, {user?.name?.split(' ')[0]} 👋</Text>
          <Text style={styles.dateText}>{dateStr}</Text>
        </View>
        <View style={styles.headerRight}>
          <View style={[styles.wsIndicator, { backgroundColor: wsStatus === 'connected' ? Colors.green : Colors.orange }]} />
          <Text style={styles.wsText}>{wsStatus === 'connected' ? 'LIVE' : 'OFF'}</Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 24 }}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={Colors.green} />}
      >
        {/* Unit status */}
        <View style={styles.unitCard}>
          <View>
            <Text style={styles.unitCode}>{user?.ambulanceCode ?? 'AMB-???'}</Text>
            <Text style={styles.unitLabel}>AMBULANCE UNIT</Text>
          </View>
          <View style={[styles.statusPill, { backgroundColor: activeMission ? Colors.redDim : '#14532d' }]}>
            <View style={[styles.statusDot, { backgroundColor: activeMission ? Colors.red : Colors.green }]} />
            <Text style={[styles.statusText, { color: activeMission ? Colors.red : Colors.green }]}>
              {activeMission ? 'ON MISSION' : 'STANDBY'}
            </Text>
          </View>
        </View>

        {/* Stats row */}
        <View style={styles.statsRow}>
          <StatCard label="Status" value={activeMission ? 'ACTIVE' : 'READY'} accent={activeMission ? Colors.red : Colors.green} />
          <StatCard label="Time" value={timeStr} accent={Colors.blue} />
          <StatCard label="Pending" value={String(pendingMissions.length)} accent={Colors.orange} />
        </View>

        {/* Incoming missions */}
        {pendingMissions.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>INCOMING MISSIONS</Text>
            {pendingMissions.map((m: any) => (
              <MissionBanner
                key={m.id}
                mission={m}
                onPress={() => {
                  setActiveMission(m);
                  router.push('/(main)/emergency');
                }}
              />
            ))}
          </View>
        )}

        {/* No mission placeholder */}
        {pendingMissions.length === 0 && !activeMission && (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>🟢</Text>
            <Text style={styles.emptyTitle}>All Clear</Text>
            <Text style={styles.emptyText}>No pending missions. Waiting for dispatch…</Text>
          </View>
        )}

        {/* Today info strip */}
        <View style={styles.infoStrip}>
          <Text style={styles.infoText}>🚑  {user?.ambulanceCode ?? 'AMB'} · Bengaluru Emergency Network</Text>
          <Text style={styles.infoText}>Driver ID: {user?.driverCode ?? user?.id?.slice(0, 8) ?? '—'}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 16,
  },
  greeting: { fontSize: 20, fontWeight: '700', color: Colors.white },
  dateText: { fontSize: 12, color: Colors.muted, marginTop: 2 },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.card,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  wsIndicator: { width: 8, height: 8, borderRadius: 4 },
  wsText: { fontSize: 11, fontWeight: '700', color: Colors.white },
  unitCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.card,
    marginHorizontal: 20,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 16,
  },
  unitCode: { fontSize: 22, fontWeight: '800', color: Colors.white },
  unitLabel: { fontSize: 10, color: Colors.muted, letterSpacing: 1.5, marginTop: 2 },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 10,
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 14,
    borderTopWidth: 3,
    borderTopColor: Colors.green,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statValue: { fontSize: 18, fontWeight: '800', color: Colors.white },
  statLabel: { fontSize: 10, color: Colors.muted, marginTop: 2, letterSpacing: 0.5 },
  section: { paddingHorizontal: 20, marginBottom: 16 },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.muted,
    letterSpacing: 1.5,
    marginBottom: 10,
  },
  missionBanner: {
    backgroundColor: '#450a0a',
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: Colors.red,
    marginBottom: 8,
  },
  alertDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.red,
  },
  missionTitle: { fontSize: 14, fontWeight: '700', color: Colors.white },
  missionSub: { fontSize: 12, color: Colors.muted, marginTop: 2 },
  missionPriority: { fontSize: 11, color: Colors.red, fontWeight: '600', marginTop: 4 },
  emptyCard: {
    margin: 20,
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  emptyIcon: { fontSize: 40, marginBottom: 12 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: Colors.white, marginBottom: 6 },
  emptyText: { fontSize: 13, color: Colors.muted, textAlign: 'center', lineHeight: 20 },
  infoStrip: {
    marginHorizontal: 20,
    marginTop: 8,
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 14,
    gap: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  infoText: { fontSize: 12, color: Colors.muted },
});
