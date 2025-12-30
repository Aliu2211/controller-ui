import React from 'react';
import {View, StyleSheet} from 'react-native';
import {Card, Title, Paragraph, Button} from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialIcons';

interface ErrorBoundaryProps {
  error?: string;
  onRetry?: () => void;
  showRetry?: boolean;
}

const ErrorBoundary: React.FC<ErrorBoundaryProps> = ({
  error = 'Something went wrong',
  onRetry,
  showRetry = true,
}) => {
  return (
    <View style={styles.container}>
      <Card style={styles.card}>
        <Card.Content style={styles.content}>
          <Icon name="error-outline" size={64} color="#f44336" style={styles.icon} />
          <Title style={styles.title}>Oops!</Title>
          <Paragraph style={styles.message}>{error}</Paragraph>
          {showRetry && onRetry && (
            <Button mode="contained" onPress={onRetry} style={styles.button}>
              Try Again
            </Button>
          )}
        </Card.Content>
      </Card>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#f5f5f5',
  },
  card: {
    width: '100%',
    maxWidth: 400,
  },
  content: {
    alignItems: 'center',
    padding: 20,
  },
  icon: {
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    marginBottom: 8,
    color: '#333',
  },
  message: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 20,
    color: '#666',
  },
  button: {
    marginTop: 8,
  },
});

export default ErrorBoundary;
