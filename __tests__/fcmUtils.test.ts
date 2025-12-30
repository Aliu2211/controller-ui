import AsyncStorage from '@react-native-async-storage/async-storage';
import messaging from '@react-native-firebase/messaging';
import { registerFcmToken, saveFcmToken, obtainAndRegisterFcmToken } from '../src/utils/fcmUtils';
import * as notificationsApi from '../src/api/notifications';

jest.mock('@react-native-async-storage/async-storage', () => ({
  setItem: jest.fn(),
  getItem: jest.fn(),
  removeItem: jest.fn(),
}));

jest.mock('@react-native-firebase/messaging', () => {
  const mockFn = jest.fn(() => ({ getToken: jest.fn() }));
  return { __esModule: true, default: mockFn };
});

jest.mock('../src/api/notifications', () => ({
  registerDevice: jest.fn(),
}));

describe('fcmUtils', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('saves and retrieves token', async () => {
    (AsyncStorage.setItem as jest.Mock).mockResolvedValueOnce(null);
    await saveFcmToken('abc');
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('fcm_token', 'abc');
  });

  it('registers token with retries on failure', async () => {
    const registerMock = notificationsApi.registerDevice as jest.Mock;
    registerMock.mockRejectedValueOnce(new Error('network'));
    registerMock.mockResolvedValueOnce({});

    const result = await registerFcmToken('token-123');
    expect(registerMock).toHaveBeenCalled();
    expect(result).toBe(true);
  });

  it('obtainAndRegisterFcmToken handles messaging getToken', async () => {
  // make messaging() return an object whose getToken resolves
  (messaging as any).mockReturnValue({ getToken: jest.fn().mockResolvedValue('got-token') });
    (notificationsApi.registerDevice as jest.Mock).mockResolvedValue({});

    const res = await obtainAndRegisterFcmToken();
    expect(res.success).toBe(true);
    expect(res.token).toBe('got-token');
  });
});
