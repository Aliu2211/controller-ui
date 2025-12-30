import React from 'react';
import {View, StyleSheet} from 'react-native';
import {TextInput as PaperTextInput, TextInputProps, HelperText} from 'react-native-paper';

interface InputProps extends Omit<TextInputProps, 'theme'> {
  helperText?: string;
  errorText?: string;
  isError?: boolean;
}

const Input: React.FC<InputProps> = ({
  helperText,
  errorText,
  isError,
  style,
  ...props
}) => {
  const hasError = isError || !!errorText;

  return (
    <View style={styles.container}>
      <PaperTextInput
        mode="outlined"
        error={hasError}
        style={[styles.input, style]}
        {...props}
      />
      {(helperText || errorText) && (
        <HelperText type={hasError ? 'error' : 'info'} visible={true}>
          {errorText || helperText}
        </HelperText>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 8,
  },
  input: {
    backgroundColor: 'transparent',
  },
});

export default Input;
