# Timezone Fix Documentation

## Problem Identified

The schedule system was experiencing timezone conversion issues where:

1. **User Input**: User selects "2025-01-15 14:00" in their local timezone
2. **Date Creation**: Code created Date object: `new Date(2025, 0, 15, 14, 0)` ✅ Correct in local timezone
3. **API Conversion**: Called `.toISOString()` which converted to UTC ⚠️ **Problem here**
4. **Backend**: Received time in UTC, but might interpret differently
5. **Display**: When displaying back, timezone mismatch caused confusion

### Example Issue:
```
User in America/New_York (UTC-5):
- Selects: 2025-01-15 14:00 (local time)
- Date created: 2025-01-15 14:00 EST
- toISOString(): "2025-01-15T19:00:00.000Z" (converted to UTC)
- Backend interprets as: 7:00 PM UTC (wrong context)
- User expects: 2:00 PM EST to be stored and executed
```

## Solution Implemented

### 1. **Added Timezone Utilities**

```typescript
// Get current timezone
export const getUserTimezone = (): string => {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
  // Returns: "America/New_York", "Europe/London", etc.
};

// Get timezone offset in minutes
export const getTimezoneOffset = (): number => {
  return new Date().getTimezoneOffset();
  // Returns: 300 for UTC-5, -60 for UTC+1, etc.
};
```

### 2. **Enhanced Date Parsing with Logging**

```typescript
export const parseDateTime = (dateTimeStr: string): Date => {
  // Input: "2025-01-15 14:00"
  const [, year, month, day, hour, minute] = parts;

  // Create date in LOCAL timezone (not UTC)
  const date = new Date(
    parseInt(year, 10),
    parseInt(month, 10) - 1,
    parseInt(day, 10),
    parseInt(hour, 10),
    parseInt(minute, 10),
    0, // seconds
    0  // milliseconds
  );

  // Log for debugging
  console.log(`Parsed "${dateTimeStr}" -> ${date.toISOString()} (${getUserTimezone()})`);

  return date;
};
```

**Example Log Output:**
```
Parsed "2025-01-15 14:00" -> 2025-01-15T19:00:00.000Z (America/New_York)
```

### 3. **Updated createSchedule with Comprehensive Logging**

```typescript
export const createSchedule = async (
  deviceId: string,
  startDate: Date,  // LOCAL timezone Date object
  endDate: Date,    // LOCAL timezone Date object
  options?: { phone?: string; enableNotifications?: boolean }
): Promise<any> => {
  const timezone = getUserTimezone();
  const startISO = startDate.toISOString();
  const endISO = endDate.toISOString();

  const payload = {
    deviceId,
    type: 'one-time',
    startAt: startISO,      // UTC ISO string
    endAt: endISO,          // UTC ISO string
    timezone,               // User's timezone for backend reference
    enableNotifications: true,
  };

  console.log('[ScheduleService] Creating schedule:');
  console.log('  Local Start:', formatDateTime(startDate), `(${timezone})`);
  console.log('  Local End:', formatDateTime(endDate), `(${timezone})`);
  console.log('  ISO Start:', startISO);
  console.log('  ISO End:', endISO);
  console.log('  Timezone:', timezone);

  // ... send to API
};
```

**Example Log Output:**
```
[ScheduleService] Creating schedule:
  Local Start: 2025-01-15 14:00 (America/New_York)
  Local End: 2025-01-15 16:00 (America/New_York)
  ISO Start: 2025-01-15T19:00:00.000Z
  ISO End: 2025-01-15T21:00:00.000Z
  Timezone: America/New_York
```

### 4. **Added Timezone Display in UI**

Updated `ScheduleProgress.tsx` to show current timezone:

```typescript
const currentTime = ScheduleService.formatTime(new Date());
const timezone = ScheduleService.getUserTimezone();

<View style={styles.timeRow}>
  <Text style={styles.currentTime}>{currentTime}</Text>
  <Text style={styles.timezone}>{timezone}</Text>
</View>
```

**Visual Display:**
```
14:30    America/New_York
```

### 5. **Enhanced Notification Messages**

```typescript
await NotificationService.displayNotification({
  title: 'Schedule Created',
  body: `Drying session scheduled from ${formatTime(startDate)} to ${formatTime(endDate)} (${timezone})`,
  type: 'schedule',
  data: {
    scheduleId: response?.id,
    deviceId,
    startTime: startISO,    // UTC for calculations
    endTime: endISO,        // UTC for calculations
    timezone,               // For display
  },
});
```

## How It Works Now

### Flow Diagram

```
1. User Input (Local Time)
   ↓
   "2025-01-15 14:00" in America/New_York

2. Parse to Date Object (Local Timezone)
   ↓
   new Date(2025, 0, 15, 14, 0) → Date object in local timezone

3. Convert to ISO for API
   ↓
   toISOString() → "2025-01-15T19:00:00.000Z" (UTC)

4. Send to Backend with Timezone Info
   ↓
   {
     startAt: "2025-01-15T19:00:00.000Z",
     timezone: "America/New_York"
   }

5. Backend Processing
   ↓
   Backend knows:
   - UTC time: 19:00
   - User timezone: America/New_York
   - Can calculate: 14:00 local time

6. Display Back to User
   ↓
   Convert UTC back to local: 14:00 (correct!)
```

## Verification Steps

### 1. **Check Logs When Creating Schedule**

When you create a schedule, you should see:

```
[ScheduleService] Parsed "2025-01-15 14:00" -> 2025-01-15T19:00:00.000Z (America/New_York)
[ScheduleService] Parsed "2025-01-15 16:00" -> 2025-01-15T21:00:00.000Z (America/New_York)
[ScheduleService] Creating schedule:
  Local Start: 2025-01-15 14:00 (America/New_York)
  Local End: 2025-01-15 16:00 (America/New_York)
  ISO Start: 2025-01-15T19:00:00.000Z
  ISO End: 2025-01-15T21:00:00.000Z
  Timezone: America/New_York
  Payload: {
    "deviceId": "...",
    "type": "one-time",
    "startAt": "2025-01-15T19:00:00.000Z",
    "endAt": "2025-01-15T21:00:00.000Z",
    "timezone": "America/New_York",
    "enableNotifications": true
  }
```

### 2. **Verify UI Display**

- Top of schedule screen should show: `14:30 America/New_York`
- Notification should say: `"Drying session scheduled from 14:00 to 16:00 (America/New_York)"`

### 3. **Test Schedule Execution**

Create a schedule for 2 minutes from now and verify:
- Schedule starts at the correct local time
- Progress bar updates correctly
- Completion happens at the correct local time

## Common Timezone Scenarios

### Scenario 1: User in UTC+0 (London)
```
Input: 2025-01-15 14:00
Date: new Date(2025, 0, 15, 14, 0)
ISO: "2025-01-15T14:00:00.000Z"
Timezone: "Europe/London"
Backend receives: 14:00 UTC with timezone context
```

### Scenario 2: User in UTC+8 (Shanghai)
```
Input: 2025-01-15 14:00
Date: new Date(2025, 0, 15, 14, 0)
ISO: "2025-01-15T06:00:00.000Z"
Timezone: "Asia/Shanghai"
Backend receives: 06:00 UTC with timezone context (14:00 local)
```

### Scenario 3: User in UTC-5 (New York)
```
Input: 2025-01-15 14:00
Date: new Date(2025, 0, 15, 14, 0)
ISO: "2025-01-15T19:00:00.000Z"
Timezone: "America/New_York"
Backend receives: 19:00 UTC with timezone context (14:00 local)
```

## Backend Requirements

For the backend to handle this correctly, it should:

1. **Receive**: UTC ISO string + timezone
   ```json
   {
     "startAt": "2025-01-15T19:00:00.000Z",
     "timezone": "America/New_York"
   }
   ```

2. **Store**: Both UTC time and timezone
   - Use UTC for calculations and comparisons
   - Use timezone for user-facing displays

3. **Execute**: Schedule at the correct UTC time
   - Convert UTC to local for display
   - Execute based on UTC timestamp

4. **Return**: Schedules with UTC timestamps
   - Frontend will convert back to local for display

## Testing Checklist

- [ ] Create schedule in your timezone
- [ ] Verify logs show correct local and UTC times
- [ ] Check notification shows local time with timezone
- [ ] Verify schedule UI shows local times
- [ ] Test schedule execution happens at correct local time
- [ ] Check progress bar updates correctly
- [ ] Verify completed schedules show correct times
- [ ] Test across different timezones (if possible with VPN/timezone change)
- [ ] Verify backend receives correct UTC + timezone info

## Debugging Tips

### If Schedule Starts at Wrong Time

1. Check console logs for timezone conversion:
   ```
   [ScheduleService] Local Start: 2025-01-15 14:00 (Your/Timezone)
   [ScheduleService] ISO Start: [check this matches expected UTC]
   ```

2. Verify timezone is correct:
   ```javascript
   console.log(ScheduleService.getUserTimezone());
   // Should show your actual timezone
   ```

3. Check backend logs to see what it received

### If Display Shows Wrong Time

1. Check if backend returns UTC timestamps
2. Verify frontend converts UTC to local:
   ```javascript
   const localDate = new Date(utcString);
   console.log(ScheduleService.formatDateTime(localDate));
   ```

## Summary of Changes

| File | Changes | Purpose |
|------|---------|---------|
| `scheduleService.ts` | Added `getUserTimezone()` and `getTimezoneOffset()` | Get user's timezone |
| `scheduleService.ts` | Enhanced `parseDateTime()` with logging | Debug timezone parsing |
| `scheduleService.ts` | Updated `createSchedule()` with comprehensive logs | Debug API payload |
| `scheduleService.ts` | Added timezone to notification body | User clarity |
| `ScheduleProgress.tsx` | Added timezone display | Show current timezone |

## Best Practices

1. **Always log timezone operations** during development
2. **Display timezone** to users for clarity
3. **Send timezone context** to backend
4. **Use UTC for storage** and local for display
5. **Test with different timezones** before production
6. **Document timezone handling** for backend team

## API Contract

### Schedule Creation Payload
```typescript
{
  deviceId: string;
  type: "one-time";
  startAt: string;      // ISO 8601 in UTC
  endAt: string;        // ISO 8601 in UTC
  timezone: string;     // IANA timezone (e.g., "America/New_York")
  phone?: string;
  enableNotifications: boolean;
}
```

### Schedule Response
```typescript
{
  id: string;
  deviceId: string;
  startTime: string;    // ISO 8601 in UTC
  endTime: string;      // ISO 8601 in UTC
  status: "pending" | "active" | "completed";
  enableNotifications: boolean;
}
```

Frontend will convert UTC timestamps to local time for display using the device's timezone.
