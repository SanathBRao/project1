import { useEffect, useRef } from 'react';
import {
  Alert,
  Animated,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { acceptMission, rejectMission, setMissionEnRoute } from '../../src/api';
import { Colors, MissionStatus } from '../../src/constants';
import { useAppStore } from '../../src/store';

function InfoRow({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoIcon}>{icon}</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value}</Text>
      </View>
    </View>
  );
}

function CorridorTag({ code }: { code: string }) {
  return (
    <View style={styles.corridorTag}>
      <Text style={styles.corridorText}>{code}</Text>
    </View>
  );
}

export default function EmergencyScreen() {
  const mission = useAppStore((s) => s.activeMission);
  const setActiveMission = useAppStore((s) => s.setActiveMission);
  const qc = useQueryClient();
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!mission || mission.status !== MissionStatus.PENDING) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 0.5, duration: 600, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [mission?.status]);

  const acceptMut = useMutation({
    mutationFn: () => acceptMission(mission!.id),
    onSuccess: (updated) => {
      setActiveMission(updated);
      qc.invalidateQueries({ queryKey: ['driver-missions'] });
    },
    onError: () => Alert.alert('Error', 'Could not accept mission.'),
  });

  const rejectMut = useMutation({
    mutationFn: () => rejectMission(mission!.id),
    onSuccess: () => {
      setActiveMission(null);
      qc.invalidateQueries({ queryKey: ['driver-missions'] });
      router.replace('/(main)/');
    },
    onError: () => Alert.alert('Error', 'Could not reject mission.'),
  });

  const enRouteMut = useMutation({
    mutationFn: () => setMissionEnRoute(mission!.id),
    onSuccess: (updated) => {
      setActiveMission(updated);
      router.push('/(main)/navigation');
    },
    onError: () => Alert.alert('Error', 'Could not start navigation.'),
  });

  if (!mission) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>📭</Text>
          <Text style={styles.emptyTitle}>No Active Mission</Text>
          <Text style={styles.emptyText}>
            No mission has been assigned yet.{'\n'}Return to Dashboard.
          </Text>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.replace('/(main)/')}>
            <Text style={styles.backBtnText}>← Back to Dashboard</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const isPending = mission.status === MissionStatus.PENDING;
  const isAccepted = mission.status === MissionStatus.ACCEPTED;
  const isEnRoute = mission.status === MissionStatus.EN_ROUTE;
  const junctionSeq: string[] = mission.junction_sequence ?? [];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Alert Banner */}
      <Animated.View
        style={[styles.alertBanner, { opacity: isPending ? pulseAnim : 1 }]}
      >
        <Text style={styles.alertIcon}>{isPending ? '🚨' : isAccepted ? '✅' : '🟢'}</Text>
        <Text style={styles.alertTitle}>
          {isPending
            ? 'NEW EMERGENCY — ACTION REQUIRED'
            : isAccepted
            ? 'MISSION ACCEPTED — READY TO DEPART'
            : 'MISSION IN PROGRESS'}
        </Text>
        <View style={[styles.priorityBadge,
          { backgroundColor: mission.priority === 'critical' || mission.priority === 'high' ? Colors.redDim : '#78350f' }
        ]}>
          <Text style={styles.priorityText}>{mission.priority.toUpperCase()}</Text>
        </View>
      </Animated.View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
        {/* Mission Code */}
        <View style={styles.codeRow}>
          <Text style={styles.missionCode}>{mission.mission_code}</Text>
          <View style={[styles.statusPill, { backgroundColor: isPending ? Colors.redDim : '#14532d' }]}>
            <Text style={[styles.statusText, { color: isPending ? Colors.red : Colors.green }]}>
              {mission.status.replace('_', ' ').toUpperCase()}
            </Text>
          </View>
        </View>

        {/* Details card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>MISSION DETAILS</Text>
          <InfoRow icon="🏥" label="Condition" value={mission.patient_condition ?? 'Not specified'} />
          <InfoRow icon="📍" label="Pickup Location" value={mission.pickup_address ?? 'Coordinates provided'} />
          {mission.pickup_lat != null && mission.pickup_lng != null && (
            <InfoRow
              icon="🌐"
              label="Coordinates"
              value={`${mission.pickup_lat.toFixed(4)}, ${mission.pickup_lng.toFixed(4)}`}
            />
          )}
          <InfoRow icon="🕐" label="Dispatched At" value={new Date(mission.dispatched_at).toLocaleTimeString('en-IN')} />
        </View>

        {/* Green Corridor */}
        {junctionSeq.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>🟢 GREEN CORRIDOR</Text>
            <View style={styles.corridorRow}>
              {junctionSeq.map((j, idx) => (
                <View key={j} style={styles.corridorItem}>
                  <CorridorTag code={j} />
                  {idx < junctionSeq.length - 1 && (
                    <Text style={styles.corridorArrow}>→</Text>
                  )}
                </View>
              ))}
            </View>
            <Text style={styles.corridorNote}>PRE-CLEARED ✅ — Signals set to GREEN</Text>
          </View>
        )}

        {/* Action Buttons */}
        <View style={styles.actionsCard}>
          {isPending && (
            <>
              <TouchableOpacity
                style={[styles.actionBtn, styles.acceptBtn]}
                onPress={() => acceptMut.mutate()}
                disabled={acceptMut.isPending}
                activeOpacity={0.8}
              >
                <Text style={styles.actionBtnText}>
                  {acceptMut.isPending ? 'Accepting…' : '✅  Accept Mission'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionBtn, styles.rejectBtn]}
                onPress={() =>
                  Alert.alert('Reject Mission?', 'This will return the mission to dispatch.', [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Reject', style: 'destructive', onPress: () => rejectMut.mutate() },
                  ])
                }
                disabled={rejectMut.isPending}
                activeOpacity={0.8}
              >
                <Text style={[styles.actionBtnText, { color: Colors.red }]}>
                  {rejectMut.isPending ? 'Rejecting…' : '❌  Reject Mission'}
                </Text>
              </TouchableOpacity>
            </>
          )}

          {isAccepted && (
            <TouchableOpacity
              style={[styles.actionBtn, styles.enRouteBtn]}
              onPress={() => enRouteMut.mutate()}
              disabled={enRouteMut.isPending}
              activeOpacity={0.8}
            >
              <Text style={styles.actionBtnText}>
                {enRouteMut.isPending ? 'Starting…' : '🚑  Begin Navigation →'}
              </Text>
            </TouchableOpacity>
          )}

          {isEnRoute && (
            <TouchableOpacity
              style={[styles.actionBtn, styles.enRouteBtn]}
              onPress={() => router.push('/(main)/navigation')}
              activeOpacity={0.8}
            >
              <Text style={styles.actionBtnText}>🗺️  Open Navigation</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyIcon: { fontSize: 56, marginBottom: 16 },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: Colors.white, marginBottom: 8 },
  emptyText: { fontSize: 14, color: Colors.muted, textAlign: 'center', lineHeight: 22 },
  backBtn: {
    marginTop: 24,
    backgroundColor: Colors.card,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  backBtnText: { color: Colors.white, fontWeight: '600' },
  alertBanner: {
    backgroundColor: '#450a0a',
    borderBottomWidth: 1,
    borderBottomColor: Colors.red,
    paddingHorizontal: 20,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  alertIcon: { fontSize: 20 },
  alertTitle: { flex: 1, fontSize: 12, fontWeight: '700', color: Colors.white, letterSpacing: 0.5 },
  priorityBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  priorityText: { fontSize: 10, fontWeight: '800', color: Colors.orange, letterSpacing: 1 },
  codeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  missionCode: { fontSize: 26, fontWeight: '800', color: Colors.white },
  statusPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
  },
  statusText: { fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  card: {
    backgroundColor: Colors.card,
    marginHorizontal: 20,
    borderRadius: 16,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.muted,
    letterSpacing: 1.5,
    marginBottom: 14,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 12,
  },
  infoIcon: { fontSize: 18, marginTop: 1 },
  infoLabel: { fontSize: 11, color: Colors.muted, marginBottom: 1 },
  infoValue: { fontSize: 14, color: Colors.white, fontWeight: '500' },
  corridorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    alignItems: 'center',
    marginBottom: 10,
  },
  corridorItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  corridorTag: {
    backgroundColor: '#14532d',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: Colors.green,
  },
  corridorText: { fontSize: 13, fontWeight: '700', color: Colors.green },
  corridorArrow: { fontSize: 16, color: Colors.green, fontWeight: '700' },
  corridorNote: { fontSize: 12, color: Colors.green, fontWeight: '600' },
  actionsCard: {
    marginHorizontal: 20,
    gap: 12,
  },
  actionBtn: {
    borderRadius: 16,
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  acceptBtn: {
    backgroundColor: Colors.green,
    borderColor: Colors.green,
    shadowColor: Colors.green,
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 8,
  },
  rejectBtn: {
    backgroundColor: Colors.card,
    borderColor: Colors.red,
  },
  enRouteBtn: {
    backgroundColor: Colors.blue,
    borderColor: Colors.blue,
    shadowColor: Colors.blue,
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  actionBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.white,
    letterSpacing: 0.3,
  },
});
