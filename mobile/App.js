import React, { createContext, useContext, useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View, StyleSheet } from 'react-native';

import LoginScreen from './src/screens/LoginScreen';
import GameScreen from './src/screens/GameScreen';
import LeaderboardScreen from './src/screens/LeaderboardScreen';
import { COLORS } from './src/theme';

// ─── Auth context ─────────────────────────────────────────────────────────────

export const AuthContext = createContext(null);

export function useAuth() {
  return useContext(AuthContext);
}

const Stack = createStackNavigator();

// ─── App ──────────────────────────────────────────────────────────────────────

export default function App() {
  const [token, setToken] = useState(null);
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [savedToken, savedUser] = await Promise.all([
        AsyncStorage.getItem('token'),
        AsyncStorage.getItem('username'),
      ]);
      if (savedToken) {
        setToken(savedToken);
        setUsername(savedUser || '');
      }
      setLoading(false);
    })();
  }, []);

  const login = async (newToken, newUsername) => {
    await Promise.all([
      AsyncStorage.setItem('token', newToken),
      AsyncStorage.setItem('username', newUsername),
    ]);
    setToken(newToken);
    setUsername(newUsername);
  };

  const logout = async () => {
    await Promise.all([
      AsyncStorage.removeItem('token'),
      AsyncStorage.removeItem('username'),
    ]);
    setToken(null);
    setUsername('');
  };

  if (loading) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator color={COLORS.correct} size="large" />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthContext.Provider value={{ token, username, login, logout }}>
        <NavigationContainer>
          <StatusBar style="light" />
          <Stack.Navigator
            screenOptions={{
              headerShown: false,
              cardStyle: { backgroundColor: COLORS.bg },
            }}
          >
            {!token ? (
              <Stack.Screen name="Login" component={LoginScreen} />
            ) : (
              <>
                <Stack.Screen name="Game" component={GameScreen} />
                <Stack.Screen
                  name="Leaderboard"
                  component={LeaderboardScreen}
                  options={{
                    cardStyleInterpolator: ({ current }) => ({
                      cardStyle: { opacity: current.progress },
                    }),
                  }}
                />
              </>
            )}
          </Stack.Navigator>
        </NavigationContainer>
      </AuthContext.Provider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
