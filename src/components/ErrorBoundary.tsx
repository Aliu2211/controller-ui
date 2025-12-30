import React from 'react';
import { View, Text, StyleSheet, Button } from 'react-native';
import BootSplash from 'react-native-bootsplash';

type State = { hasError: boolean; error?: Error | null };

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: any) {
    // Hide boot splash to avoid hang and log the error
    try {
      BootSplash.hide({ fade: true });
    } catch (e) {
      // ignore
    }
    console.error('Uncaught error in ErrorBoundary:', error, info);
  }

  handleReload = () => {
    // Reload the app in development; in production you might navigate to a safe screen
    try {
      const DevSettings = require('react-native').DevSettings;
      if (DevSettings && DevSettings.reload) {
        DevSettings.reload();
        return;
      }
    } catch (e) {
      // ignore
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.container}>
          <Text style={styles.title}>Something went wrong</Text>
          <Text style={styles.message}>{String(this.state.error || 'Unknown error')}</Text>
          <View style={styles.reloadWrap}>
            <Button title="Reload" onPress={this.handleReload} />
          </View>
        </View>
      );
    }

    return this.props.children as React.ReactElement;
  }
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  title: { fontSize: 18, fontWeight: '700', marginBottom: 8 },
  message: { color: '#666', textAlign: 'center' },
  reloadWrap: { marginTop: 12 },
});

export default ErrorBoundary;
