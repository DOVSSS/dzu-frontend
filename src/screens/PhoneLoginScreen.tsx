import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, TextInput, Pressable, StyleSheet,
  ActivityIndicator, KeyboardAvoidingView, Platform, StatusBar, Linking, ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { sendPhoneCodeRequest } from '../services/authService';
import type { PhoneCodeMode, SendPhoneCodeResponse } from '../types/api.types';
import { closeAuthModal } from '../navigation/rootNavigation';
import SupportButton, { AUTH_SUPPORT_HINT } from '../components/SupportButton';
import { COLORS, SECTION_COLORS, SPACING } from '../constants/theme';

type Step = 'phone' | 'code' | 'call' | 'name';

const CODE_LENGTH = 4;
const CALL_POLL_MS = 3000;

/** Оставляет 10 цифр номера после кода страны (+7 / 8). */
function nationalDigits(input: string, prev: string): string {
  let s = input.trim();
  if (s.startsWith('+7')) s = s.slice(2);
  let digits = s.replace(/\D/g, '');
  if (digits.length === 11 && /^[78]/.test(digits)) digits = digits.slice(1);
  if (!prev && /^[78]$/.test(digits)) return '';
  return digits.slice(0, 10);
}

/** 10 цифр без кода страны: «900 123-45-67». */
function formatLocal(d: string): string {
  let out = d.slice(0, 3);
  if (d.length > 3) out += ' ' + d.slice(3, 6);
  if (d.length > 6) out += '-' + d.slice(6, 8);
  if (d.length > 8) out += '-' + d.slice(8, 10);
  return out;
}

function formatPhone(digits: string): string {
  return digits ? `+7 ${formatLocal(digits)}` : '+7';
}

function errorMessage(e: any): string {
  const message = e?.response?.data?.message || e?.message || 'Что-то пошло не так';
  return Array.isArray(message) ? message[0] : message;
}

export default function PhoneLoginScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { loginWithPhone, checkPhoneCall, updateUser } = useAuth();

  const [step, setStep] = useState<Step>('phone');
  const [digits, setDigits] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [mode, setMode] = useState<PhoneCodeMode>('sms');
  const [callInfo, setCallInfo] = useState<SendPhoneCodeResponse | null>(null);
  const [resendIn, setResendIn] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const finished = useRef(false);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn(s => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  // Аккаунт уже создан — не даём закрыть модалку, пока не введено имя
  useEffect(() => {
    if (step !== 'name') return;
    return navigation.addListener('beforeRemove', (e: any) => {
      if (!finished.current) e.preventDefault();
    });
  }, [navigation, step]);

  const phone = `+7${digits}`;

  // Ждём, пока пользователь позвонит на выданный номер
  useEffect(() => {
    if (step !== 'call' || !callInfo?.token) return;
    const token = callInfo.token;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    const poll = async () => {
      try {
        const res = await checkPhoneCall(phone, token);
        if (cancelled) return;
        if (res) {
          if (res.needsName) setStep('name');
          return;
        }
      } catch (e: any) {
        if (cancelled) return;
        const status = e?.response?.status;
        if (status && status < 500) {
          setError(errorMessage(e));
          setStep('phone');
          return;
        }
      }
      timer = setTimeout(poll, CALL_POLL_MS);
    };

    timer = setTimeout(poll, CALL_POLL_MS);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [step, callInfo, phone, checkPhoneCall]);

  const dial = (number?: string) => {
    if (number) Linking.openURL(`tel:${number}`).catch(() => {});
  };

  const sendCode = async () => {
    setError('');
    if (digits.length !== 10) { setError('Введите номер полностью'); return; }
    setIsLoading(true);
    try {
      const res = await sendPhoneCodeRequest(phone);
      setMode(res.mode);
      setResendIn(res.resendIn);
      setCode('');
      if (res.mode === 'callcheck') {
        setCallInfo(res);
        setStep('call');
        return;
      }
      setStep('code');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setIsLoading(false);
    }
  };

  const verify = async (value: string) => {
    setError('');
    setIsLoading(true);
    try {
      const { needsName } = await loginWithPhone(phone, value);
      if (needsName) setStep('name');
    } catch (e) {
      setError(errorMessage(e));
      setCode('');
    } finally {
      setIsLoading(false);
    }
  };

  const onCodeChange = (t: string) => {
    const value = t.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setCode(value);
    setError('');
    if (value.length === CODE_LENGTH && !isLoading) verify(value);
  };

  const saveName = async () => {
    setError('');
    if (name.trim().length < 2) { setError('Введите имя'); return; }
    setIsLoading(true);
    try {
      await updateUser({ name: name.trim() });
      finished.current = true;
      closeAuthModal();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setIsLoading(false);
    }
  };

  const stepIndex = step === 'phone' ? 0 : step === 'name' ? 2 : 1;

  const title =
    step === 'phone' ? 'Номер телефона' :
    step === 'code' ? 'Код подтверждения' :
    step === 'call' ? 'Позвоните нам' :
    'Как вас зовут?';

  const subtitle =
    step === 'phone' ? 'Подтвердим, что номер ваш. Звонок бесплатный.' :
    step === 'call'
      ? `Позвоните с номера ${formatPhone(digits)}. Мы сразу сбросим звонок.`
      :
    step === 'code'
      ? (mode === 'call'
        ? `Вам позвонят на ${formatPhone(digits)}. Введите последние 4 цифры входящего номера.`
        : `Код отправлен по СМС на ${formatPhone(digits)}.`)
      : 'Имя увидят курьер и ресторан.';

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <StatusBar barStyle="dark-content" />
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <SupportButton subtitle={AUTH_SUPPORT_HINT} />
      </View>
      <ScrollView
        contentContainerStyle={[styles.inner, { paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.steps} accessibilityRole="progressbar">
          {[0, 1, 2].map(i => (
            <View key={i} style={[styles.stepBar, i <= stepIndex && styles.stepBarOn]} />
          ))}
        </View>

        <Text style={styles.title}>{title}</Text>
        <View style={styles.underline} />
        <Text style={styles.subtitle}>{subtitle}</Text>

        {error ? (
          <View style={styles.errorBox} accessibilityRole="alert">
            <Ionicons name="alert-circle" size={18} color={COLORS.error} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {step === 'phone' && (
          <>
            <Text style={styles.label}>Телефон</Text>
            <View style={styles.phoneField}>
              <Text style={styles.phonePrefix}>+7</Text>
              <TextInput
                style={styles.phoneInput}
                placeholder="900 000-00-00"
                placeholderTextColor={COLORS.textMuted}
                value={formatLocal(digits)}
                onChangeText={t => { setDigits(prev => nationalDigits(t, prev)); setError(''); }}
                keyboardType="phone-pad"
                textContentType="telephoneNumber"
                autoComplete="tel"
                autoFocus
                editable={!isLoading}
                accessibilityLabel="Номер телефона после +7"
              />
            </View>
            <PrimaryButton
              label="Продолжить"
              onPress={sendCode}
              disabled={digits.length !== 10}
              loading={isLoading}
            />
            <Pressable
              onPress={() => navigation.navigate('Login')}
              disabled={isLoading}
              hitSlop={8}
              accessibilityRole="button"
              style={styles.linkHit}
            >
              <Text style={styles.link}>
                Не получается по номеру?{'\n'}
                <Text style={styles.linkBold}>Войти или зарегистрироваться по email</Text>
              </Text>
            </Pressable>
          </>
        )}

        {step === 'code' && (
          <>
            <Text style={styles.label}>Код из {mode === 'call' ? 'звонка' : 'СМС'}</Text>
            <TextInput
              style={[styles.input, styles.codeInput]}
              placeholder={'0'.repeat(CODE_LENGTH)}
              placeholderTextColor={COLORS.textMuted}
              value={code}
              onChangeText={onCodeChange}
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="sms-otp"
              maxLength={CODE_LENGTH}
              autoFocus
              editable={!isLoading}
              accessibilityLabel="Код подтверждения"
            />
            {isLoading ? <ActivityIndicator color={COLORS.primary} style={styles.spinner} /> : null}
            <Pressable
              onPress={sendCode}
              disabled={isLoading || resendIn > 0}
              hitSlop={8}
              accessibilityRole="button"
              style={styles.linkHit}
            >
              <Text style={styles.link}>
                {resendIn > 0
                  ? `Отправить повторно через ${resendIn} сек.`
                  : <Text style={styles.linkBold}>Отправить код повторно</Text>}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => { setStep('phone'); setError(''); }}
              disabled={isLoading}
              hitSlop={8}
              accessibilityRole="button"
              style={styles.linkHit}
            >
              <Text style={styles.link}>Изменить номер</Text>
            </Pressable>
          </>
        )}

        {step === 'call' && callInfo && (
          <>
            <Pressable
              onPress={() => dial(callInfo.callPhone)}
              accessibilityRole="button"
              accessibilityLabel={`Позвонить на ${callInfo.callPhonePretty}`}
              style={({ pressed }) => [styles.callPlate, pressed && styles.pressed]}
            >
              <View style={styles.callIcon}>
                <Ionicons name="call" size={22} color={COLORS.primary} />
              </View>
              <Text style={styles.callNumber}>{callInfo.callPhonePretty}</Text>
            </Pressable>
            <PrimaryButton
              label="Позвонить"
              icon="call"
              onPress={() => dial(callInfo.callPhone)}
              loading={false}
            />
            {callInfo.callPhone2 ? (
              <Pressable
                onPress={() => dial(callInfo.callPhone2)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Запасной номер ${callInfo.callPhone2Pretty}`}
                style={styles.linkHit}
              >
                <Text style={styles.link}>
                  Не получается дозвониться? Запасной номер{' '}
                  <Text style={styles.linkBold}>{callInfo.callPhone2Pretty}</Text>
                </Text>
              </Pressable>
            ) : null}
            <View style={styles.waitRow}>
              <ActivityIndicator color={COLORS.primary} />
              <Text style={styles.waitText}>Ждём ваш звонок</Text>
            </View>
            <Pressable
              onPress={() => { setStep('phone'); setError(''); }}
              hitSlop={8}
              accessibilityRole="button"
              style={styles.linkHit}
            >
              <Text style={styles.link}>Изменить номер</Text>
            </Pressable>
          </>
        )}

        {step === 'name' && (
          <>
            <Text style={styles.label}>Имя</Text>
            <TextInput
              style={styles.input}
              placeholder="Как к вам обращаться"
              placeholderTextColor={COLORS.textMuted}
              value={name}
              onChangeText={t => { setName(t); setError(''); }}
              autoCapitalize="words"
              textContentType="givenName"
              autoComplete="name"
              autoFocus
              editable={!isLoading}
              onSubmitEditing={saveName}
              accessibilityLabel="Ваше имя"
            />
            <PrimaryButton
              label="Готово"
              icon="checkmark"
              onPress={saveName}
              disabled={name.trim().length < 2}
              loading={isLoading}
            />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function PrimaryButton({
  label,
  icon,
  onPress,
  disabled,
  loading,
}: {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  disabled?: boolean;
  loading: boolean;
}) {
  const inactive = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: loading }}
      style={({ pressed }) => [
        styles.button,
        inactive && styles.buttonDisabled,
        pressed && !inactive && styles.pressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <View style={styles.buttonInner}>
          <Text style={styles.buttonText}>{label}</Text>
          {icon ? <Ionicons name={icon} size={20} color="#fff" /> : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  topBar: { alignItems: 'flex-end', paddingHorizontal: 12 },
  inner: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: SPACING.screen + 8,
    paddingTop: 12,
  },
  steps: { flexDirection: 'row', gap: 8, marginBottom: 28 },
  stepBar: {
    flex: 1, height: 4, borderRadius: 2, backgroundColor: COLORS.border,
  },
  stepBarOn: { backgroundColor: COLORS.primary },
  title: {
    fontSize: 28, lineHeight: 34, fontWeight: '800', color: SECTION_COLORS.title,
  },
  underline: {
    width: 72, height: 4, borderRadius: 2,
    backgroundColor: COLORS.primary, marginTop: 8, marginBottom: 12,
  },
  subtitle: {
    fontSize: 15, lineHeight: 22, color: SECTION_COLORS.subtitle, marginBottom: 24,
  },
  label: {
    fontSize: 13, fontWeight: '600', color: SECTION_COLORS.subtitle, marginBottom: 8,
  },
  errorBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: COLORS.errorLight, borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 10, marginBottom: 16,
  },
  errorText: { flex: 1, color: COLORS.error, fontSize: 14, lineHeight: 20 },
  input: {
    height: 56, borderWidth: 1.5, borderColor: COLORS.border,
    borderRadius: 16, paddingHorizontal: 16, fontSize: 20, fontWeight: '700',
    color: SECTION_COLORS.title, backgroundColor: COLORS.card, marginBottom: 16,
  },
  phoneField: {
    flexDirection: 'row', alignItems: 'center',
    height: 56, borderWidth: 1.5, borderColor: COLORS.border,
    borderRadius: 16, paddingHorizontal: 16, backgroundColor: COLORS.card, marginBottom: 16,
  },
  phonePrefix: {
    fontSize: 20, fontWeight: '700', color: SECTION_COLORS.title, marginRight: 8,
  },
  phoneInput: {
    flex: 1, height: '100%', fontSize: 20, fontWeight: '700',
    color: SECTION_COLORS.title, padding: 0,
  },
  codeInput: { textAlign: 'center', fontSize: 28, letterSpacing: 10 },
  callPlate: {
    minHeight: 88, borderRadius: 22, backgroundColor: COLORS.primaryLight,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 12, paddingHorizontal: 16, marginBottom: 16,
  },
  callIcon: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: COLORS.card,
    alignItems: 'center', justifyContent: 'center',
  },
  callNumber: { fontSize: 22, fontWeight: '800', color: SECTION_COLORS.title },
  button: {
    height: 52, backgroundColor: COLORS.primary,
    borderRadius: 16, alignItems: 'center', justifyContent: 'center',
  },
  buttonDisabled: { opacity: 0.45 },
  pressed: { opacity: 0.85 },
  buttonInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  linkHit: { minHeight: 44, justifyContent: 'center', marginTop: 4 },
  link: { textAlign: 'center', color: SECTION_COLORS.subtitle, fontSize: 14, lineHeight: 20 },
  linkBold: { color: COLORS.primary, fontWeight: '700' },
  waitRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, minHeight: 44,
  },
  waitText: { color: SECTION_COLORS.subtitle, fontSize: 14 },
  spinner: { marginBottom: 8 },
});
