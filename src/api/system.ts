// Get all system statuses (summary)
export const getSystemStatusSummary = async () => {
  const response = await apiClient.get('/api/system/status');
  return response.data;
};

// Get all registered device statuses
export const getAllDeviceStatuses = async () => {
  const response = await apiClient.get('/api/system/device-status');
  return response.data;
};

// Get latest system status for a specific device
export const getDeviceSystemStatus = async (deviceId: string) => {
  const response = await apiClient.get(`/api/system/status/${deviceId}`);
  return response.data;
};
// src/api/system.ts

import apiClient from './index';

export interface DeviceStatus {
  deviceId: string;
  timestamp: string;
  humidity: {
    value: number;
    unit: string;
    status: string;
  };
  temperature: {
    value: number;
    unit: string;
    status: string;
  };
  weather: {
    condition: string;
    description: string;
  };
  lighting: {
    isDay: boolean;
    lightLevel: number;
    status: string;
  };
  gsm: {
    connected: boolean;
    signalStrength: number;
    signalQuality: string;
    networkOperator: string;
  };
  power: {
    batteryLevel: number;
    isCharging: boolean;
    powerSource: string;
  };
  system: {
    uptime: number;
    memoryUsage: number;
    wifiConnected: boolean;
  };
}

export interface SystemStatusResponse {
  success: boolean;
  data: {
    devices: DeviceStatus[];
    totalDevices: number;
    timestamp: string;
  };
  timestamp: string;
}

export const getSystemStatus = async (_id: string): Promise<SystemStatusResponse> => {
  try {
    const response = await apiClient.get<SystemStatusResponse>('/system/status');
    return response.data;
  } catch (error: any) {
    console.error('Failed to get system status:', error);
    throw error;
  }
};
