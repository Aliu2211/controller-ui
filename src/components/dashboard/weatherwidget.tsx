import React, { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { Card, Text, ActivityIndicator, useTheme } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { fetchWeather, getCachedWeather, isWeatherDataStale, WeatherData } from '../../services/weather';
import { useApp } from '../../contexts/AppContext';
import { celsiusToFahrenheit } from '../../utils/helpers';

const WeatherWidget: React.FC = () => {
  const theme = useTheme();
  const { state } = useApp();
  const [weatherData, setWeatherData] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Get weather icon based on condition
  const getWeatherIcon = (condition: string): string => {
    const conditionLower = condition.toLowerCase();
    
    if (conditionLower.includes('rain') || conditionLower.includes('drizzle')) {
      return 'weather-rainy';
    } else if (conditionLower.includes('cloud')) {
      return 'weather-cloudy';
    } else if (conditionLower.includes('sun') || conditionLower.includes('clear')) {
      return 'weather-sunny';
    } else if (conditionLower.includes('snow')) {
      return 'weather-snowy';
    } else if (conditionLower.includes('thunder') || conditionLower.includes('storm')) {
      return 'weather-lightning';
    } else if (conditionLower.includes('fog') || conditionLower.includes('mist')) {
      return 'weather-fog';
    } else {
      return 'weather-partly-cloudy';
    }
  };

  // Format temperature based on user settings
  const formatTemperature = (celsius: number): string => {
    if (state.settings.temperatureUnit === 'F') {
      return `${Math.round(celsiusToFahrenheit(celsius))}°F`;
    }
    return `${Math.round(celsius)}°C`;
  };

  // Load weather data
  useEffect(() => {
    const loadWeather = async () => {
      try {
        setLoading(true);
        
        // Try to get cached weather data first
        const cached = await getCachedWeather();
        
        // Check if we need to fetch fresh data
        if (!cached || isWeatherDataStale(cached)) {
          // In a real app, you would get the user's location here
          // For this example, we'll use a fixed location (London)
          const fresh = await fetchWeather(51.5074, -0.1278);
          if (fresh) {
            setWeatherData(fresh);
          } else if (cached) {
            // Use cached data if fetch failed but we have cache
            setWeatherData(cached);
            setError('Using cached weather data');
          } else {
            setError('Unable to fetch weather data');
          }
        } else {
          setWeatherData(cached);
        }
      } catch (err) {
        console.error('Error loading weather:', err);
        setError('Error loading weather data');
      } finally {
        setLoading(false);
      }
    };
    
    loadWeather();
    
    // Refresh weather data periodically
    const interval = setInterval(() => {
      loadWeather();
    }, state.settings.refreshInterval * 60 * 1000); // Convert minutes to milliseconds
    
    return () => clearInterval(interval);
  }, [state.settings.refreshInterval]);

  if (loading) {
    return (
      <Card style={styles.card}>
        <Card.Content style={styles.loadingContainer}>
          <ActivityIndicator animating={true} color={theme.colors.primary} />
          <Text style={styles.loadingText}>Loading weather data...</Text>
        </Card.Content>
      </Card>
    );
  }

  if (error && !weatherData) {
    return (
      <Card style={styles.card}>
        <Card.Content>
          <Text style={styles.errorText}>{error}</Text>
        </Card.Content>
      </Card>
    );
  }

  if (!weatherData) {
    return null;
  }

  return (
    <Card style={styles.card}>
      <Card.Title 
        title="Weather Forecast" 
        subtitle={weatherData.location} 
      />
      <Card.Content>
        {/* Current Weather */}
        <View style={styles.currentWeather}>
          <MaterialCommunityIcons 
            name={getWeatherIcon(weatherData.current.condition)} 
            size={48} 
            color={theme.colors.primary} 
          />
          <View style={styles.currentDetails}>
            <Text style={styles.temperature}>
              {formatTemperature(weatherData.current.temperature)}
            </Text>
            <Text>{weatherData.current.condition}</Text>
            <Text>Humidity: {weatherData.current.humidity}%</Text>
          </View>
        </View>
        
        {/* Forecast */}
        <View style={styles.forecast}>
          {weatherData.forecast.map((day, index) => (
            <View key={index} style={styles.forecastDay}>
              <Text style={styles.dayName}>{day.day}</Text>
              <MaterialCommunityIcons 
                name={getWeatherIcon(day.condition)} 
                size={24} 
                color={theme.colors.primary} 
              />
              <Text style={styles.forecastTemp}>
                {formatTemperature(day.temperature)}
              </Text>
              <Text style={styles.precipChance}>
                {day.precipitationChance}%
              </Text>
            </View>
          ))}
        </View>
        
        {error && (
          <Text style={styles.cacheNotice}>{error}</Text>
        )}
      </Card.Content>
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    marginVertical: 8,
    elevation: 4,
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 8,
  },
  errorText: {
    color: 'red',
    textAlign: 'center',
  },
  currentWeather: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  currentDetails: {
    marginLeft: 16,
  },
  temperature: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  forecast: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    paddingTop: 16,
  },
  forecastDay: {
    alignItems: 'center',
    flex: 1,
  },
  dayName: {
    fontWeight: 'bold',
    marginBottom: 4,
  },
  forecastTemp: {
    marginTop: 4,
  },
  precipChance: {
    fontSize: 12,
    color: '#666',
  },
  cacheNotice: {
    fontSize: 12,
    color: 'orange',
    textAlign: 'center',
    marginTop: 8,
  },
});

export default WeatherWidget;