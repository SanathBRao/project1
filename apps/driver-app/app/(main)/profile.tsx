import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Colors } from '../../src/constants';
import { useAppStore } from '../../src/store';

function ProfileRow({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <View style={styles.profileRow}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, accent ? { color: accent } : {}]}>{value}</Text>
    </View>
  );
}

function StatBlock({ value, label, color }: { value: string; label: string; color: string }) {
  return (
    <View style={[styles.statBlock, { borderTopColor: color }]}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export default function ProfileScreen() {
  const user = useAppStore((s) => s.user);
  const clearAuth = useAppStore((s) => s.clearAuth);

  const handleSignOut = () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            await clearAuth();
            router.replace('/(auth)/login');
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Profile</Text>
        </View>

        {/* Avatar Card */}
        <View style={styles.avatarCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarInitial}>
              {user?.name?.charAt(0).toUpperCase() ?? 'D'}
            </Text>
          </View>
          <Text style={styles.userName}>{user?.name ?? '—'}</Text>
          <View style={styles.roleTag}>
            <View style={styles.roleDot} />
            <Text style={styles.roleText}>DRIVER</Text>
          </View>
        </View>

        {/* Stats */}
        <View style={styles.statsRow}>
          <StatBlock value="—" label="Missions" color={Colors.green} />
          <StatBlock value="—" label="Avg ETA" color={Colors.blue} />
          <StatBlock value="—%" label="Accuracy" color={Colors.orange} />
        </View>

        {/* Identity Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>IDENTITY</Text>
          <ProfileRow label="Full Name" value={user?.name ?? '—'} />
          <ProfileRow label="Driver ID" value={user?.driverCode ?? user?.id?.slice(0, 12) ?? '—'} />
          <ProfileRow label="Phone" value={user?.phone ?? '—'} />
          <ProfileRow label="Email" value={user?.email ?? '—'} />
        </View>

        {/* Ambulance Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>ASSIGNED VEHICLE</Text>
          <ProfileRow label="Unit Code" value={user?.ambulanceCode ?? 'Not assigned'} accent={Colors.green} />
          <ProfileRow label="Licence Type" value="ALS" />
          <ProfileRow label="Station" value="Central Depot, Bengaluru" />
        </View>

        {/* App Info */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>APP INFO</Text>
          <ProfileRow label="Version" value="1.0.0" />
          <ProfileRow label="Backend" value="STMS API v1.0" />
          <ProfileRow label="Role" value={user?.role?.toUpperCase() ?? 'DRIVER'} accent={Colors.blue} />
        </View>

        {/* Sign Out */}
        <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut} activeOpacity={0.8}>
          <Text style={styles.signOutText}>Sign Out</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 16,
  },
  headerTitle: { fontSize: 26, fontWeight: '800', color: Colors.white },
  avatarCard: {
    alignItems: 'center',
    backgroundColor: Colors.card,
    marginHorizontal: 20,
    borderRadius: 20,
    paddingVertical: 28,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.bg,
    borderWidth: 3,
    borderColor: Colors.green,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: Colors.green,
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 8,
  },
  avatarInitial: { fontSize: 32, fontWeight: '800', color: Colors.green },
  userName: { fontSize: 20, fontWeight: '700', color: Colors.white, marginBottom: 8 },
  roleTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.bg,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  roleDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: Colors.green },
  roleText: { fontSize: 11, fontWeight: '700', color: Colors.green, letterSpacing: 1.5 },
  statsRow: {
    flexDirection: 'row',
    marginHorizontal: 20,
    gap: 10,
    marginBottom: 16,
  },
  statBlock: {
    flex: 1,
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    borderTopWidth: 3,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statValue: { fontSize: 20, fontWeight: '800', marginBottom: 2 },
  statLabel: { fontSize: 10, color: Colors.muted, letterSpacing: 0.5 },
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
  profileRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  rowLabel: { fontSize: 13, color: Colors.muted },
  rowValue: { fontSize: 13, color: Colors.white, fontWeight: '500', maxWidth: '60%', textAlign: 'right' },
  signOutBtn: {
    marginHorizontal: 20,
    marginTop: 8,
    backgroundColor: Colors.card,
    borderRadius: 14,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.red,
  },
  signOutText: { fontSize: 15, fontWeight: '700', color: Colors.red },
});
