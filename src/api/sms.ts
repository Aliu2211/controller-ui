// // src/api/sms.ts
// import apiClient from './index';

// export interface SendSMSPayload {
//   to: string;
//   message: string;
//   provider: 'gsm' | 'infobip';
// }

// export interface SendSMSResponse {
//   success: boolean;
//   messageId?: string;
//   [key: string]: any; // If your backend returns extra fields
// }

// export const sendSMS = async (
//   payload: SendSMSPayload
// ): Promise<SendSMSResponse> => {
//   try {
//     const response = await apiClient.post<SendSMSResponse>(
//       '/sms/send',
//       payload
//     );
//     return response.data;
//   } catch (error: any) {
//     console.error('Failed to send SMS:', error);
//     throw error;
//   }
// };




// src/api/sms.ts

import apiClient from './index';

export interface SendSMSPayload {
  to: string;
  message: string;
  // which provider account to use (0 or 1 on backend), default to 0
  accountIndex?: number;
  callbackUrl?: string;
}

export interface SendSMSResponse {
  success: boolean;
  response?: any;
  data?: {
    messageId?: string;
    status?: string;
    to?: string;
    from?: string;
    message?: string;
    dateCreated?: string;
    [key: string]: any;
  };
  [key: string]: any;
}

export const sendSMS = async (
  payload: SendSMSPayload
): Promise<SendSMSResponse> => {
  try {
    // backend expects { to, message, accountIndex, callbackUrl }
    const body: any = {
      to: payload.to,
      message: payload.message,
    };
    if (typeof payload.accountIndex !== 'undefined') {body.accountIndex = payload.accountIndex;}
    if (payload.callbackUrl) {body.callbackUrl = payload.callbackUrl;}

    const response = await apiClient.post<SendSMSResponse>('/api/sms/send', body);
    return response.data;
  } catch (error: any) {
    console.error('Failed to send SMS:', error?.response?.data ?? error.message ?? error);
    throw error;
  }
};

// ✅ NEW: Types for status response
export interface SMSStatusResponse {
  success: boolean;
  data: {
    messageId: string;
    status: string;
    statusId: number;
    groupId: number;
    to: string;
    from: string;
    sentAt: string;
    doneAt: string;
    smsCount: number;
    mccMnc: string;
    price: {
      pricePerMessage: number;
      currency: string;
    };
  };
  timestamp: string;
}

// ✅ NEW: Get SMS status by messageId
export const getSMSStatus = async (messageId: string, accountIndex?: number): Promise<SMSStatusResponse> => {
  try {
    const url = `/api/sms/status/${encodeURIComponent(messageId)}` + (typeof accountIndex !== 'undefined' ? `?accountIndex=${encodeURIComponent(String(accountIndex))}` : '');
    const response = await apiClient.get<SMSStatusResponse>(url);
    return response.data;
  } catch (error: any) {
    console.error('Failed to get SMS status:', error?.response?.data ?? error.message ?? error);
    throw error;
  }
};
