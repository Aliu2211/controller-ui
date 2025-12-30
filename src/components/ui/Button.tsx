import React from 'react';
import {View, StyleSheet} from 'react-native';
import {Button as PaperButton, ButtonProps} from 'react-native-paper';

interface CustomButtonProps extends Omit<ButtonProps, 'children'> {
  title: string;
  variant?: 'primary' | 'secondary' | 'outline' | 'text';
  size?: 'small' | 'medium' | 'large';
  fullWidth?: boolean;
}

const Button: React.FC<CustomButtonProps> = ({
  title,
  variant = 'primary',
  size = 'medium',
  fullWidth = false,
  style,
  ...props
}) => {
  const getMode = () => {
    switch (variant) {
      case 'primary':
        return 'contained';
      case 'secondary':
        return 'contained-tonal';
      case 'outline':
        return 'outlined';
      case 'text':
        return 'text';
      default:
        return 'contained';
    }
  };

  const getButtonStyle = () => {
    let buttonStyle = {...styles.button};

    if (size === 'small') {
      buttonStyle = {...buttonStyle, ...styles.small};
    } else if (size === 'large') {
      buttonStyle = {...buttonStyle, ...styles.large};
    }

    if (fullWidth) {
      buttonStyle = {...buttonStyle, ...styles.fullWidth};
    }

    return buttonStyle;
  };

  return (
    <View style={fullWidth ? styles.fullWidthContainer : undefined}>
      <PaperButton
        mode={getMode()}
        style={[getButtonStyle(), style]}
        {...props}>
        {title}
      </PaperButton>
    </View>
  );
};

const styles = StyleSheet.create({
  button: {
    borderRadius: 8,
  },
  small: {
    paddingVertical: 4,
    paddingHorizontal: 12,
  },
  large: {
    paddingVertical: 12,
    paddingHorizontal: 24,
  },
  fullWidth: {
    width: '100%',
  },
  fullWidthContainer: {
    width: '100%',
  },
});

export default Button;
