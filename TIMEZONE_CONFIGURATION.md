# Timezone Configuration Guide

## Current Configuration

The app is configured to use **Africa/Accra** timezone (Ghana - GMT/UTC+0).

## Configuration Location

File: `src/services/scheduleService.ts`

```typescript
// Timezone Configuration
// Set this to override auto-detection. If null, will auto-detect from device.
export const FORCE_TIMEZONE: string | null = 'Africa/Accra'; // Ghana timezone
```

## How It Works

The `getUserTimezone()` function checks in this order:

1. **Forced Timezone** (if configured)
   ```typescript
   if (FORCE_TIMEZONE) {
     return 'Africa/Accra';  // ✅ Currently active
   }
   ```

2. **Auto-Detection** (if FORCE_TIMEZONE is null)
   ```typescript
   return Intl.DateTimeFormat().resolvedOptions().timeZone;
   // Would return device's timezone
   ```

3. **Fallback** (if error occurs)
   ```typescript
   return 'Africa/Accra';  // Safe default
   ```

## Current Behavior

With `FORCE_TIMEZONE = 'Africa/Accra'`:

### Example: Creating a schedule
```
User Input: 2025-01-15 14:00
Timezone: Africa/Accra (GMT+0)
Local Time: 2025-01-15 14:00
UTC Time: 2025-01-15T14:00:00.000Z (same as local, since GMT+0)
```

### Console Output
```
[ScheduleService] Using forced timezone: Africa/Accra
[ScheduleService] Parsed "2025-01-15 14:00" -> 2025-01-15T14:00:00.000Z (Africa/Accra)
[ScheduleService] Creating schedule:
  Local Start: 2025-01-15 14:00 (Africa/Accra)
  Local End: 2025-01-15 16:00 (Africa/Accra)
  ISO Start: 2025-01-15T14:00:00.000Z
  ISO End: 2025-01-15T16:00:00.000Z
  Timezone: Africa/Accra
```

## Important: Africa/Accra Timezone Details

**Africa/Accra** is:
- Located in Ghana, West Africa
- Follows **GMT (Greenwich Mean Time)** / **UTC+0**
- **No Daylight Saving Time** (DST) - time stays constant year-round
- Same as UTC/GMT with no offset

### Time Conversion Examples

| Local Time (Africa/Accra) | UTC Time | Offset |
|---------------------------|----------|--------|
| 14:00 | 14:00 | +0 hours |
| 09:00 | 09:00 | +0 hours |
| 23:00 | 23:00 | +0 hours |

Since Africa/Accra is GMT+0, **local time = UTC time**.

## Changing Timezone Configuration

### Option 1: Keep Africa/Accra (Current - Recommended)
```typescript
export const FORCE_TIMEZONE: string | null = 'Africa/Accra';
```
✅ Best for users in Ghana
✅ Consistent timezone regardless of device settings
✅ No DST complications

### Option 2: Auto-Detect from Device
```typescript
export const FORCE_TIMEZONE: string | null = null;
```
✅ Adapts to user's device timezone
⚠️ May cause issues if device timezone is wrong
⚠️ Users traveling will see different times

### Option 3: Use Different Timezone
```typescript
export const FORCE_TIMEZONE: string | null = 'America/New_York';
// or
export const FORCE_TIMEZONE: string | null = 'Europe/London';
// or
export const FORCE_TIMEZONE: string | null = 'Asia/Shanghai';
```

## Valid IANA Timezone Names

### Africa
- `Africa/Accra` (Ghana) - **Current**
- `Africa/Lagos` (Nigeria)
- `Africa/Cairo` (Egypt)
- `Africa/Johannesburg` (South Africa)
- `Africa/Nairobi` (Kenya)

### Europe
- `Europe/London` (UK)
- `Europe/Paris` (France)
- `Europe/Berlin` (Germany)

### Americas
- `America/New_York` (US Eastern)
- `America/Los_Angeles` (US Pacific)
- `America/Chicago` (US Central)

### Asia
- `Asia/Shanghai` (China)
- `Asia/Tokyo` (Japan)
- `Asia/Dubai` (UAE)

[Full list: IANA Time Zone Database](https://en.wikipedia.org/wiki/List_of_tz_database_time_zones)

## Testing Timezone Configuration

### 1. Check Current Timezone
Open the app and check the schedule screen. You should see:
```
14:30    Africa/Accra
```

### 2. Check Console Logs
When app starts, look for:
```
[ScheduleService] Using forced timezone: Africa/Accra
```

### 3. Create a Test Schedule
1. Create schedule for "2025-01-15 14:00" to "2025-01-15 16:00"
2. Check console logs:
   ```
   [ScheduleService] Creating schedule:
     Local Start: 2025-01-15 14:00 (Africa/Accra)
     ISO Start: 2025-01-15T14:00:00.000Z
     Timezone: Africa/Accra
   ```
3. Verify notification shows: `"scheduled from 14:00 to 16:00 (Africa/Accra)"`

## Backend Integration

When a schedule is created, the backend receives:

```json
{
  "deviceId": "dryline-abc123",
  "type": "one-time",
  "startAt": "2025-01-15T14:00:00.000Z",
  "endAt": "2025-01-15T16:00:00.000Z",
  "timezone": "Africa/Accra",
  "enableNotifications": true
}
```

The backend should:
1. Store UTC times: `startAt` and `endAt`
2. Store timezone: `Africa/Accra`
3. Execute schedule at UTC time
4. Convert to Africa/Accra when displaying to user

## Common Issues and Solutions

### Issue 1: Times are off by X hours
**Cause**: Device timezone doesn't match Africa/Accra
**Solution**: ✅ Already fixed - `FORCE_TIMEZONE = 'Africa/Accra'` overrides device timezone

### Issue 2: Schedule executes at wrong time
**Cause**: Backend not handling timezone correctly
**Solution**:
- Verify backend receives timezone: `"Africa/Accra"`
- Backend should execute at UTC time
- Since Africa/Accra = UTC+0, local time = UTC time

### Issue 3: Display shows wrong timezone
**Cause**: UI component not using `getUserTimezone()`
**Solution**: Always use `ScheduleService.getUserTimezone()` for timezone display

## Verification Checklist

- [x] `FORCE_TIMEZONE` set to `'Africa/Accra'`
- [ ] Console shows: `"Using forced timezone: Africa/Accra"`
- [ ] UI displays: `"14:30 Africa/Accra"`
- [ ] Notifications include: `"(Africa/Accra)"`
- [ ] Schedule logs show correct timezone
- [ ] Backend receives `"timezone": "Africa/Accra"`
- [ ] Schedule executes at correct local time

## Summary

✅ **Timezone is now FORCED to Africa/Accra (Ghana)**
✅ **No auto-detection - consistent for all users**
✅ **GMT+0 / UTC+0 - no offset complications**
✅ **No Daylight Saving Time changes**
✅ **Backend receives timezone context**
✅ **All timestamps in UTC, displayed as Africa/Accra**

The system is configured for **Ghana users** with proper timezone handling! 🇬🇭
