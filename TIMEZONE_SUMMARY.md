# Timezone Configuration - Quick Reference

## ✅ Current Setting

**Timezone: Africa/Accra (Ghana - GMT+0)**

## 📍 Where It's Configured

### Primary Configuration:
```typescript
// File: src/services/scheduleService.ts (Line ~25)
export const FORCE_TIMEZONE: string | null = 'Africa/Accra';
```

### Reference:
```typescript
// File: config.ts
export const APP_TIMEZONE = 'Africa/Accra';
```

## 🌍 Africa/Accra Details

| Property | Value |
|----------|-------|
| **Country** | Ghana 🇬🇭 |
| **Timezone** | Africa/Accra |
| **UTC Offset** | +0 (GMT) |
| **Daylight Saving** | No |
| **Note** | Same as UTC/GMT |

## 💡 What This Means

### For Time Display:
- ✅ All times shown in Africa/Accra timezone
- ✅ UI displays: `14:30 Africa/Accra`
- ✅ Notifications include timezone: `"(Africa/Accra)"`

### For Schedule Creation:
```
User selects: 2025-01-15 14:00
Stored as: 2025-01-15T14:00:00.000Z (UTC)
Displayed as: 2025-01-15 14:00 (Africa/Accra)
Backend receives:
  - startAt: "2025-01-15T14:00:00.000Z"
  - timezone: "Africa/Accra"
```

### For Schedule Execution:
- Schedule set for 14:00 local time
- Executes at 14:00 Africa/Accra time
- Since Africa/Accra = UTC+0, this is also 14:00 UTC

## 🔍 How to Verify

### 1. Check UI
Open Schedule Screen → Top should show:
```
14:30    Africa/Accra
```

### 2. Check Console
When app starts:
```
[ScheduleService] Using forced timezone: Africa/Accra
```

When creating schedule:
```
[ScheduleService] Creating schedule:
  Local Start: 2025-01-15 14:00 (Africa/Accra)
  ISO Start: 2025-01-15T14:00:00.000Z
  Timezone: Africa/Accra
```

### 3. Check Notifications
Should say:
```
"Drying session scheduled from 14:00 to 16:00 (Africa/Accra)"
```

## ⚙️ To Change Timezone

Edit: `src/services/scheduleService.ts`

```typescript
// Current (Ghana):
export const FORCE_TIMEZONE: string | null = 'Africa/Accra';

// To use device's timezone:
export const FORCE_TIMEZONE: string | null = null;

// Other examples:
export const FORCE_TIMEZONE: string | null = 'Africa/Lagos'; // Nigeria
export const FORCE_TIMEZONE: string | null = 'Europe/London'; // UK
export const FORCE_TIMEZONE: string | null = 'America/New_York'; // US East
```

Then update: `config.ts`
```typescript
export const APP_TIMEZONE = 'Your/Timezone';
```

## 📚 Related Documentation

- **Detailed Guide**: See `TIMEZONE_CONFIGURATION.md`
- **Technical Fix**: See `TIMEZONE_FIX.md`
- **Service Implementation**: See `src/services/scheduleService.ts`

## ✨ Key Benefits

1. **Consistent** - Same timezone for all users regardless of device settings
2. **Clear** - Timezone displayed in UI for user awareness
3. **Accurate** - Proper conversion between local and UTC times
4. **Logged** - Comprehensive logging for debugging
5. **Flexible** - Easy to change if needed

## 🚀 Status

✅ **CONFIGURED AND READY** - App is set to use Africa/Accra timezone for all schedule operations.
