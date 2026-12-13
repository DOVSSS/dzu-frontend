import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import PhoneLoginScreen from '../screens/PhoneLoginScreen';
import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import SupportButton, { AUTH_SUPPORT_HINT } from '../components/SupportButton';
import { COLORS } from '../constants/theme';

// Типизация маршрутов AuthStack
export type AuthStackParamList = {
  PhoneLogin: undefined;
  Login: undefined;
  Register: undefined;
};

const Stack = createNativeStackNavigator<AuthStackParamList>();

// src/navigation/AuthStack.tsx
export default function AuthStack() {
  return (
    <Stack.Navigator
      initialRouteName="PhoneLogin"
      screenOptions={{
        headerStyle: { backgroundColor: COLORS.card },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: COLORS.background },
      }}
    >
      {/* Основной вход: номер → код → имя для новых */}
      <Stack.Screen
        name="PhoneLogin"
        component={PhoneLoginScreen}
        options={{ headerShown: false }}
      />
      {/* Запасной вход для старых аккаунтов по email */}
      <Stack.Screen
        name="Login"
        component={LoginScreen}
        options={{
          title: 'Вход по email',
          headerRight: () => <SupportButton subtitle={AUTH_SUPPORT_HINT} />,
        }}
      />
      <Stack.Screen
        name="Register"
        component={RegisterScreen}
        options={{
          title: 'Регистрация по email',
          headerRight: () => <SupportButton subtitle={AUTH_SUPPORT_HINT} />,
        }}
      />
    </Stack.Navigator>
  );
}
