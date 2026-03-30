import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from './config';

async function getToken() {
  return AsyncStorage.getItem('token');
}

async function request(method, path, body) {
  const token = await getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export const api = {
  register: (username, pin) => request('POST', '/api/register', { username, pin }),
  login: (username, pin) => request('POST', '/api/login', { username, pin }),
  getPuzzleToday: () => request('GET', '/api/puzzle/today'),
  submitGuess: (guess) => request('POST', '/api/puzzle/guess', { guess }),
  getLeaderboard: () => request('GET', '/api/leaderboard/today'),
};
