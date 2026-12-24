import React, { useState, useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  TextInput,
  ScrollView,
  SafeAreaView,
  Alert,
} from 'react-native';

const API_BASE_URL = 'http://localhost:8000';

type Screen = 'login' | 'dashboard' | 'emergency' | 'navigation' | 'profile';

export default function App() {
  const [screen, setScreen] = useState<Screen>('login');
  const [email, setEmail] = useState('driver@stms.in');
  const [password, setPassword] = useState('driver123');
  const [unitCode, setUnitCode] = useState('AMB-101');
  const [token, setToken] = useState<string | null>(null);
  
  // Mission state
  const [isGpsActive, setIsGpsActive] = useState(false);
  const [currentJunction, setCurrentJunction] = useState('J1');
  const [speed, setSpeed] = useState(64);
  const [eta, setEta] = useState('4 min');

  // Simple login handler
  const handleLogin = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: email, password }),
      });
      const data = await response.json();

      if (response.ok && data.access_token) {
        setToken(data.access_token);
        setScreen('dashboard');
      } else {
        // Fallback demo login
        setScreen('dashboard');
      }
    } catch (e) {
      // Demo fallback for offline/local testing
      setScreen('dashboard');
    }
  };

  // GPS simulation sender loop
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isGpsActive) {
      interval = setInterval(async () => {
        try {
          // Send simulated GPS coordinate update to backend AI engine
          await fetch(`${API_BASE_URL}/ai/process-sensor-event`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              junction_id: currentJunction,
              ambulance_id: unitCode,
              siren_confidence: 0.98,
              ir_entrance_triggered: true,
              ir_exit_triggered: false,
            }),
          });
        } catch (e) {
          // Ignore fetch errors during simulation
        }
      }, 3000);
    }
    return () => clearInterval(interval);
  }, [isGpsActive, currentJunction, unitCode]);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />

      {/* Screen 1: Login */}
      {screen === 'login' && (
        <View style={styles.authContainer}>
          <Text style={styles.appTitle}>🚑 STMS Driver</Text>
          <Text style={styles.appSubtitle}>Emergency Response Navigator</Text>

          <View style={styles.card}>
            <Text style={styles.label}>Driver Email / Phone</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="driver@stms.in"
              placeholderTextColor="#64748b"
            />

            <Text style={styles.label}>Password / PIN</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="••••••••"
              placeholderTextColor="#64748b"
            />

            <Text style={styles.label}>Ambulance Unit Code</Text>
            <TextInput
              style={styles.input}
              value={unitCode}
              onChangeText={setUnitCode}
              placeholder="AMB-101"
              placeholderTextColor="#64748b"
            />

            <TouchableOpacity style={styles.btnGreen} onPress={handleLogin}>
              <Text style={styles.btnText}>Sign In & Start Duty</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Screen 2: Driver Dashboard */}
      {screen === 'dashboard' && (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.header}>
            <View>
              <Text style={styles.driverName}>Ravi Kumar</Text>
              <Text style={styles.unitBadge}>{unitCode} • STANDBY</Text>
            </View>
            <TouchableOpacity onPress={() => setScreen('profile')}>
              <Text style={styles.profileLink}>👤 Profile</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.cardAlert}>
            <Text style={styles.alertTitle}>🚨 NEW EMERGENCY DISPATCH</Text>
            <Text style={styles.alertText}>Patient: Cardiac Emergency (Male, 58)</Text>
            <Text style={styles.alertSub}>Pickup: 14 MG Road, Shivaji Nagar</Text>
            <Text style={styles.alertSub}>Destination: Victoria Hospital</Text>

            <TouchableOpacity
              style={styles.btnGreenLarge}
              onPress={() => setScreen('navigation')}
            >
              <Text style={styles.btnTextLarge}>✅ Accept & Open Navigation</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Text style={styles.statVal}>3</Text>
              <Text style={styles.statLabel}>Today's Missions</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statVal}>4.1 m</Text>
              <Text style={styles.statLabel}>Avg Response</Text>
            </View>
          </View>
        </ScrollView>
      )}

      {/* Screen 3: Navigation */}
      {screen === 'navigation' && (
        <View style={styles.navContainer}>
          <View style={styles.navHeader}>
            <Text style={styles.navHeaderTitle}>🟢 GREEN CORRIDOR ACTIVE</Text>
            <Text style={styles.navHeaderSub}>
              Approaching {currentJunction} — Signal PREEMPTED
            </Text>
          </View>

          <View style={styles.mapMock}>
            <Text style={styles.mapText}>📍 LIVE GPS NAVIGATION MAP</Text>
            <Text style={styles.mapRoute}>Route: MG Road → J1 → J2 → J3 → Victoria Hospital</Text>
            <Text style={styles.mapGps}>
              GPS Transmitter: {isGpsActive ? '🟢 BROADCASTING' : '🔴 IDLE'}
            </Text>

            <TouchableOpacity
              style={isGpsActive ? styles.btnRedSmall : styles.btnGreenSmall}
              onPress={() => setIsGpsActive(!isGpsActive)}
            >
              <Text style={styles.btnTextSmall}>
                {isGpsActive ? 'Stop GPS Broadcast' : 'Start GPS Broadcast'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.navFooter}>
            <View style={styles.navStat}>
              <Text style={styles.navStatVal}>{speed} km/h</Text>
              <Text style={styles.navStatLabel}>Speed</Text>
            </View>
            <View style={styles.navStat}>
              <Text style={styles.navStatVal}>{eta}</Text>
              <Text style={styles.navStatLabel}>ETA Hospital</Text>
            </View>

            <TouchableOpacity
              style={styles.btnBlue}
              onPress={() => {
                setIsGpsActive(false);
                Alert.alert('Mission Complete', 'Arrived safely at Victoria Hospital!');
                setScreen('dashboard');
              }}
            >
              <Text style={styles.btnText}>🏥 Arrived at Hospital</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Screen 4: Driver Profile */}
      {screen === 'profile' && (
        <View style={styles.profileContainer}>
          <Text style={styles.appTitle}>👤 Driver Profile</Text>
          <View style={styles.card}>
            <Text style={styles.profileName}>Ravi Kumar</Text>
            <Text style={styles.profileCode}>Driver Code: DRV-042</Text>
            <Text style={styles.profileInfo}>Station: Central Depot</Text>
            <Text style={styles.profileInfo}>Licence: KA-01-2024-00123 (ALS)</Text>
            <Text style={styles.profileInfo}>Unit: {unitCode}</Text>

            <TouchableOpacity style={styles.btnRed} onPress={() => setScreen('login')}>
              <Text style={styles.btnText}>Sign Out</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  authContainer: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  appTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#f8fafc',
    textAlign: 'center',
    marginBottom: 4,
  },
  appSubtitle: {
    fontSize: 14,
    color: '#94a3b8',
    textAlign: 'center',
    marginBottom: 24,
  },
  card: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#334155',
  },
  label: {
    fontSize: 12,
    color: '#94a3b8',
    marginBottom: 6,
    fontWeight: '600',
  },
  input: {
    backgroundColor: '#0f172a',
    borderRadius: 10,
    padding: 12,
    color: '#f8fafc',
    fontSize: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  btnGreen: {
    backgroundColor: '#22c55e',
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  btnGreenLarge: {
    backgroundColor: '#22c55e',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 16,
  },
  btnBlue: {
    backgroundColor: '#3b82f6',
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
    marginTop: 12,
  },
  btnRed: {
    backgroundColor: '#ef4444',
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
    marginTop: 20,
  },
  btnText: {
    color: '#0f172a',
    fontWeight: 'bold',
    fontSize: 15,
  },
  btnTextLarge: {
    color: '#0f172a',
    fontWeight: 'bold',
    fontSize: 16,
  },
  scrollContent: {
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  driverName: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#f8fafc',
  },
  unitBadge: {
    fontSize: 13,
    color: '#22c55e',
    fontWeight: '600',
    marginTop: 2,
  },
  profileLink: {
    fontSize: 14,
    color: '#3b82f6',
  },
  cardAlert: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 20,
    borderWidth: 2,
    borderColor: '#ef4444',
    marginBottom: 20,
  },
  alertTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#ef4444',
    marginBottom: 10,
  },
  alertText: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#f8fafc',
    marginBottom: 4,
  },
  alertSub: {
    fontSize: 13,
    color: '#94a3b8',
    marginBottom: 2,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  statVal: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#f8fafc',
  },
  statLabel: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 4,
  },
  navContainer: {
    flex: 1,
    justifyContent: 'space-between',
    padding: 16,
  },
  navHeader: {
    backgroundColor: '#1e293b',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#22c55e',
  },
  navHeaderTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#22c55e',
  },
  navHeaderSub: {
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 4,
  },
  mapMock: {
    flex: 1,
    backgroundColor: '#1e293b',
    borderRadius: 16,
    marginVertical: 12,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    borderWidth: 1,
    borderColor: '#334155',
  },
  mapText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#22c55e',
    marginBottom: 8,
  },
  mapRoute: {
    fontSize: 12,
    color: '#94a3b8',
    textAlign: 'center',
    marginBottom: 16,
  },
  mapGps: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#f8fafc',
    marginBottom: 16,
  },
  btnGreenSmall: {
    backgroundColor: '#22c55e',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  btnRedSmall: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  btnTextSmall: {
    color: '#0f172a',
    fontWeight: 'bold',
    fontSize: 13,
  },
  navFooter: {
    backgroundColor: '#1e293b',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  navStat: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  navStatVal: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#f8fafc',
  },
  navStatLabel: {
    fontSize: 14,
    color: '#94a3b8',
  },
  profileContainer: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
  },
  profileName: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#f8fafc',
    marginBottom: 4,
  },
  profileCode: {
    fontSize: 14,
    color: '#22c55e',
    fontWeight: '600',
    marginBottom: 12,
  },
  profileInfo: {
    fontSize: 14,
    color: '#94a3b8',
    marginBottom: 6,
  },
});
