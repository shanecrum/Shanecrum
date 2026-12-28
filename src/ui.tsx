// Shared look and small building blocks used on every screen.

import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, ViewStyle } from 'react-native';

export const colors = {
  bg: '#F6F3EE',
  card: '#FFFFFF',
  text: '#1F2A30',
  muted: '#6B7780',
  border: '#E2DDD5',
  primary: '#2E6B5E',
  primarySoft: '#E3F0EC',
  accent: '#D9822B',
  danger: '#B3261E',
  done: '#8A9A93',
};

export function Header({
  title,
  onBack,
  right,
  titleIcon,
}: {
  title: string;
  onBack?: () => void;
  right?: React.ReactNode;
  /** Shown just before the title, e.g. the project's picture. */
  titleIcon?: React.ReactNode;
}) {
  return (
    <View style={styles.header}>
      <View style={styles.headerSide}>
        {onBack ? (
          <Pressable onPress={onBack} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back">
            <Text style={styles.headerLink}>‹ Back</Text>
          </Pressable>
        ) : null}
      </View>
      {titleIcon ? (
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          {titleIcon}
          <Text style={[styles.headerTitle, { flex: 0, flexShrink: 1 }]} numberOfLines={1}>
            {title}
          </Text>
        </View>
      ) : (
        <Text style={styles.headerTitle} numberOfLines={1}>
          {title}
        </Text>
      )}
      <View style={[styles.headerSide, { alignItems: 'flex-end' }]}>{right}</View>
    </View>
  );
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  style,
  disabled,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger';
  style?: ViewStyle;
  disabled?: boolean;
}) {
  const bg = kind === 'primary' ? colors.primary : kind === 'danger' ? colors.card : colors.primarySoft;
  const fg = kind === 'primary' ? '#fff' : kind === 'danger' ? colors.danger : colors.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 },
        kind === 'danger' && { borderWidth: 1, borderColor: colors.danger },
        style,
      ]}
    >
      <Text style={[styles.buttonText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

/** − [ 3 ] + control for quantities. */
export function QtyStepper({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const n = parseFloat(value) || 0;
  const set = (next: number) => onChange(String(Math.max(0, Math.round(next * 100) / 100)));
  return (
    <View style={styles.stepper}>
      <Pressable onPress={() => set(n - 1)} hitSlop={8} style={styles.stepBtn} accessibilityLabel="Less">
        <Text style={styles.stepBtnText}>−</Text>
      </Pressable>
      <TextInput
        value={value}
        onChangeText={(t) => onChange(t.replace(/[^0-9.]/g, ''))}
        keyboardType="decimal-pad"
        style={styles.stepInput}
        selectTextOnFocus
        accessibilityLabel="Quantity"
      />
      <Pressable onPress={() => set(n + 1)} hitSlop={8} style={styles.stepBtn} accessibilityLabel="More">
        <Text style={styles.stepBtnText}>+</Text>
      </Pressable>
    </View>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.bg,
  },
  headerSide: { width: 80 },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '700', color: colors.text },
  headerLink: { fontSize: 17, color: colors.primary, fontWeight: '600' },
  button: { paddingVertical: 14, paddingHorizontal: 18, borderRadius: 12, alignItems: 'center' },
  buttonText: { fontSize: 16, fontWeight: '700' },
  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  h2: { fontSize: 20, fontWeight: '800', color: colors.text },
  label: { fontSize: 13, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  body: { fontSize: 15, color: colors.text },
  muted: { fontSize: 14, color: colors.muted },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: colors.text,
  },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { fontSize: 20, fontWeight: '700', color: colors.primary, marginTop: -2 },
  stepInput: {
    minWidth: 48,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingVertical: 4,
    backgroundColor: '#fff',
  },
});
