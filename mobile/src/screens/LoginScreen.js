import React, { useRef, useState } from 'react';
import {
  Animated,
  Alert,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

import { api } from '../api';
import { useAuth } from '../../App';
import { COLORS } from '../theme';

const PIN_KEYS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['⌫', '0', '✓'],
];

export default function LoginScreen() {
  const { login } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const shakeAnim = useRef(new Animated.Value(0)).current;

  const shake = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 12, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -12, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 8, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 60, useNativeDriver: true }),
    ]).start();
  };

  const handlePinKey = (key) => {
    if (loading) return;

    if (key === '⌫') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setPin((p) => p.slice(0, -1));
    } else if (key === '✓') {
      handleSubmit();
    } else if (pin.length < 4) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setPin((p) => p + key);
    }
  };

  const handleSubmit = async () => {
    if (!username.trim()) {
      shake();
      Alert.alert('Missing username', 'Please enter a username first.');
      return;
    }
    if (pin.length !== 4) {
      shake();
      Alert.alert('Incomplete PIN', 'Please enter your full 4-digit PIN.');
      return;
    }

    setLoading(true);
    try {
      const result = isRegister
        ? await api.register(username.trim(), pin)
        : await api.login(username.trim(), pin);

      await login(result.token, result.username);
    } catch (err) {
      shake();
      Alert.alert(isRegister ? 'Register failed' : 'Login failed', err.message);
    } finally {
      setLoading(false);
    }
  };

  const switchMode = () => {
    setIsRegister((r) => !r);
    setPin('');
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          {/* Logo / Title */}
          <View style={styles.header}>
            <Text style={styles.logo}>🎮</Text>
            <Text style={styles.title}>DAILY DUEL</Text>
            <Text style={styles.subtitle}>Word · Number · Daily</Text>
          </View>

          {/* Form */}
          <Animated.View
            style={[styles.form, { transform: [{ translateX: shakeAnim }] }]}
          >
            <Text style={styles.label}>
              {isRegister ? 'Choose a username' : 'Username'}
            </Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. ShadowFox42"
              placeholderTextColor={COLORS.subtext}
              value={username}
              onChangeText={(t) => setUsername(t.replace(/\s/g, ''))}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={20}
              editable={!loading}
            />

            <Text style={styles.label}>
              {isRegister ? 'Create a 4-digit PIN' : 'Enter PIN'}
            </Text>

            {/* PIN dots */}
            <View style={styles.pinDots}>
              {[0, 1, 2, 3].map((i) => (
                <View
                  key={i}
                  style={[
                    styles.dot,
                    i < pin.length && styles.dotFilled,
                    i === pin.length && styles.dotActive,
                  ]}
                />
              ))}
            </View>

            {/* PIN pad */}
            <View style={styles.pinPad}>
              {PIN_KEYS.map((row, ri) => (
                <View key={ri} style={styles.pinRow}>
                  {row.map((key) => (
                    <TouchableOpacity
                      key={key}
                      style={[
                        styles.pinKey,
                        key === '✓' && styles.pinKeyConfirm,
                        key === '⌫' && styles.pinKeyBack,
                        loading && styles.pinKeyDisabled,
                      ]}
                      onPress={() => handlePinKey(key)}
                      disabled={loading}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.pinKeyText,
                          key === '✓' && styles.pinKeyConfirmText,
                        ]}
                      >
                        {loading && key === '✓' ? '…' : key}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ))}
            </View>
          </Animated.View>

          {/* Toggle register/login */}
          <TouchableOpacity style={styles.toggleBtn} onPress={switchMode}>
            <Text style={styles.toggleText}>
              {isRegister
                ? 'Already have an account?  '
                : "Don't have an account?  "}
              <Text style={styles.toggleLink}>
                {isRegister ? 'Login' : 'Register'}
              </Text>
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  scroll: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 32,
    gap: 8,
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
    gap: 6,
  },
  logo: {
    fontSize: 48,
    marginBottom: 4,
  },
  title: {
    fontSize: 34,
    fontWeight: '800',
    color: COLORS.text,
    letterSpacing: 8,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.subtext,
    letterSpacing: 3,
  },
  form: {
    width: '100%',
    alignItems: 'center',
    gap: 10,
  },
  label: {
    color: COLORS.subtext,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 2,
    alignSelf: 'flex-start',
    textTransform: 'uppercase',
    marginTop: 8,
  },
  input: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 17,
    color: COLORS.text,
    marginBottom: 8,
  },
  pinDots: {
    flexDirection: 'row',
    gap: 18,
    marginVertical: 12,
  },
  dot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: COLORS.border,
    backgroundColor: 'transparent',
  },
  dotFilled: {
    backgroundColor: COLORS.correct,
    borderColor: COLORS.correct,
  },
  dotActive: {
    borderColor: COLORS.text,
  },
  pinPad: {
    width: '100%',
    gap: 12,
    marginTop: 8,
  },
  pinRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 20,
  },
  pinKey: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinKeyConfirm: {
    backgroundColor: COLORS.correct,
    borderColor: COLORS.correct,
  },
  pinKeyBack: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
  },
  pinKeyDisabled: {
    opacity: 0.5,
  },
  pinKeyText: {
    fontSize: 24,
    fontWeight: '600',
    color: COLORS.text,
  },
  pinKeyConfirmText: {
    fontSize: 22,
  },
  toggleBtn: {
    marginTop: 28,
    paddingVertical: 8,
  },
  toggleText: {
    color: COLORS.subtext,
    fontSize: 14,
  },
  toggleLink: {
    color: COLORS.correct,
    fontWeight: '700',
  },
});
