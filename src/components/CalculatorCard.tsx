// "Work out amounts" card: enter a few sizes and get suggested quantities,
// then put them on the shopping list in one tap.

import React, { useState } from 'react';
import { Pressable, Switch, Text, TextInput, View } from 'react-native';
import { Calculator, getCalculator, readInputs, readRuns, usesShape } from '../data/calculators';
import { newId } from '../store';
import { Piece, PIECE_KINDS, PieceKind, parsePieces, parseRuns, pieceArea } from '../data/shapes';
import { getTemplate } from '../data/templates';
import { Project, ProjectItem } from '../types';
import { Button, colors, styles } from '../ui';
import MaterialPicture from './MaterialPicture';

export default function CalculatorCard({
  project,
  update,
  onApplied,
}: {
  project: Project;
  update: (c: (p: Project) => Project) => void;
  onApplied?: () => void;
}) {
  const calc = getCalculator(project.templateId);
  const [done, setDone] = useState('');
  if (!calc) return null;

  const template = getTemplate(project.templateId);
  const saved = project.calcInputs ?? {};
  const values = readInputs(calc, saved);
  const results = (calc.compute(values, readRuns(calc, saved)) ?? []).filter((r) => r.qty > 0);
  const shaped = usesShape(calc, saved);
  const materialFor = (id: string) => template.materials.find((m) => m.id === id);

  const setInput = (key: string, value: string) => setInputs({ [key]: value });
  const setInputs = (change: Record<string, string>) => {
    setDone('');
    update((p) => ({ ...p, calcInputs: { ...(p.calcInputs ?? {}), ...change } }));
  };

  const merge = (current: ProjectItem[]) => {
    const items = [...current];
    let added = 0;
    let changed = 0;
    for (const r of results) {
      const m = materialFor(r.materialId);
      if (!m) continue;
      const at = items.findIndex((i) => i.key === m.id);
      if (at >= 0) {
        items[at] = { ...items[at], qty: String(r.qty), detail: items[at].detail || r.detail || '' };
        changed++;
      } else {
        items.push({
          key: m.id,
          name: m.name,
          icon: m.icon,
          unit: m.unit,
          category: m.category,
          qty: String(r.qty),
          detail: r.detail ?? '',
          inCart: false,
          custom: false,
        });
        added++;
      }
    }
    return { items, added, changed };
  };

  const apply = () => {
    const { added, changed } = merge(project.items);
    update((p) => ({ ...p, items: merge(p.items).items }));
    const parts = [added ? `added ${added}` : '', changed ? `updated ${changed}` : ''].filter(Boolean);
    setDone(`Done: ${parts.join(' and ')} on your shopping list.`);
    onApplied?.();
  };

  return (
    <View style={[styles.card, { gap: 12, borderColor: colors.primary, borderWidth: 1 }]}>
      <View style={{ gap: 4 }}>
        <Text style={styles.h2}>Work out amounts</Text>
        <Text style={styles.muted}>Enter your sizes and the app suggests how much to buy, with a little extra for waste.</Text>
      </View>

      {calc.inputs
        .filter((input) => !(shaped && calc.shape?.replaces.includes(input.key)))
        .map((input) =>
        input.kind === 'yesno' ? (
          <View key={input.key} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={[styles.body, { flex: 1 }]}>{input.label}</Text>
            <Switch
              value={values[input.key] > 0}
              onValueChange={(on) => setInput(input.key, on ? '1' : '0')}
              trackColor={{ true: colors.primary }}
              accessibilityLabel={input.label}
            />
          </View>
        ) : (
          <View key={input.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={[styles.body, { flex: 1 }]}>{input.label}</Text>
            <TextInput
              value={saved[input.key] ?? input.start ?? ''}
              onChangeText={(t) => setInput(input.key, t.replace(/[^0-9.]/g, ''))}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={colors.muted}
              selectTextOnFocus
              accessibilityLabel={input.label}
              style={[styles.input, { width: 80, textAlign: 'right' }]}
            />
            <Text style={[styles.muted, { width: 34 }]}>{input.unit}</Text>
          </View>
        ),
      )}
      {calc.shape ? <ShapeEditor calc={calc} saved={saved} values={values} setInputs={setInputs} /> : null}
      {calc.inputs.some((i) => i.unit === 'ft') || calc.shape ? (
        <Text style={[styles.muted, { fontSize: 12 }]}>Use decimals for inches: 12.5 ft is 12 ft 6 in.</Text>
      ) : null}

      {results.length === 0 ? (
        <Text style={[styles.muted, { fontStyle: 'italic' }]}>Fill in the sizes above to see amounts.</Text>
      ) : (
        <View style={{ gap: 8 }}>
          {results.map((r) => {
            const m = materialFor(r.materialId);
            if (!m) return null;
            return (
              <View key={r.materialId} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <MaterialPicture materialKey={m.id} icon={m.icon} size={22} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.body, { fontWeight: '700' }]}>
                    {r.qty} {m.unit}
                    {r.detail ? <Text style={{ fontWeight: '400' }}> ({r.detail})</Text> : null}
                  </Text>
                  <Text style={styles.muted}>
                    {m.name}. {r.why}.
                  </Text>
                </View>
              </View>
            );
          })}
          <Button label="Put these amounts on my list" onPress={apply} />
          {done ? <Text style={[styles.body, { color: colors.primary, fontWeight: '700' }]}>{done}</Text> : null}
          <Text style={[styles.muted, { fontSize: 12 }]}>
            Rough planning amounts. Check product labels and your local building rules before you buy.
          </Text>
        </View>
      )}
    </View>
  );
}

export const hasCalculator = (templateId: string) => !!getCalculator(templateId);

export function CalculatorLink({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[styles.card, { flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
      <Text style={{ fontSize: 26 }}>📐</Text>
      <View style={{ flex: 1 }}>
        <Text style={[styles.body, { fontWeight: '700' }]}>Work out amounts from your sizes</Text>
        <Text style={styles.muted}>Enter a few measurements and fill in quantities for you.</Text>
      </View>
      <Text style={{ fontSize: 22, color: colors.muted }}>›</Text>
    </Pressable>
  );
}

const numOnly = (t: string) => t.replace(/[^0-9.]/g, '');
const fmt = (n: number) => (n >= 100 ? Math.round(n).toLocaleString() : String(Math.round(n * 10) / 10));

/** Build an odd-shaped area from pieces, or a length from several runs. */
function ShapeEditor({
  calc,
  saved,
  values,
  setInputs,
}: {
  calc: Calculator;
  saved: Record<string, string>;
  values: Record<string, number>;
  setInputs: (change: Record<string, string>) => void;
}) {
  const shape = calc.shape!;
  const on = usesShape(calc, saved);
  const isArea = shape.kind === 'area';

  const toggle = (next: boolean) => {
    if (!next) return setInputs({ __mode: 'simple' });
    if (isArea) {
      const pieces = parsePieces(saved.__pieces);
      const seed: Piece[] = pieces.length
        ? pieces
        : [
            {
              id: newId(),
              kind: 'rect',
              a: shape.replaces.includes('length') ? saved.length ?? '' : '',
              b: shape.replaces.includes('width') ? saved.width ?? '' : '',
            },
          ];
      const edge = saved.__edge ?? (shape.simpleEdge && values.__edge > 0 ? String(Math.round(values.__edge * 10) / 10) : '');
      setInputs({ __mode: 'pieces', __pieces: JSON.stringify(seed), ...(shape.edgeLabel ? { __edge: edge } : {}) });
    } else {
      const runs = parseRuns(saved.__runs);
      const seed = runs.length ? runs : [saved.length ?? '', ''];
      setInputs({ __mode: 'runs', __runs: JSON.stringify(seed) });
    }
  };

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Text style={[styles.body, { flex: 1 }]}>
          {isArea ? 'Odd shape? Build it from pieces' : `Several separate runs of ${shape.what}?`}
        </Text>
        <Switch
          value={on}
          onValueChange={toggle}
          trackColor={{ true: colors.primary }}
          accessibilityLabel={isArea ? 'Odd shape? Build it from pieces' : 'Several separate runs'}
        />
      </View>
      {on ? (isArea ? <PiecesEditor calc={calc} saved={saved} values={values} setInputs={setInputs} /> : <RunsEditor calc={calc} saved={saved} values={values} setInputs={setInputs} />) : null}
    </View>
  );
}

function PiecesEditor({
  calc,
  saved,
  values,
  setInputs,
}: {
  calc: Calculator;
  saved: Record<string, string>;
  values: Record<string, number>;
  setInputs: (change: Record<string, string>) => void;
}) {
  const shape = calc.shape!;
  const pieces = parsePieces(saved.__pieces);
  const save = (next: Piece[]) => setInputs({ __pieces: JSON.stringify(next) });
  const change = (id: string, c: Partial<Piece>) => save(pieces.map((p) => (p.id === id ? { ...p, ...c } : p)));

  return (
    <View style={{ gap: 10 }}>
      <Text style={[styles.muted, { fontSize: 13 }]}>
        Split the {shape.what} into simple shapes and add them up. Use Cut out for anything inside it you won't cover, like a hot
        tub or a planter. Sizes in ft.
      </Text>
      {pieces.map((p, n) => {
        const kind = PIECE_KINDS.find((k) => k.kind === p.kind) ?? PIECE_KINDS[0];
        const area = pieceArea(p);
        return (
          <View key={p.id} style={{ gap: 8, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: p.minus ? colors.danger : colors.border }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {PIECE_KINDS.map((k) => (
                <Chip key={k.kind} label={k.label} on={p.kind === k.kind} onPress={() => change(p.id, { kind: k.kind as PieceKind })} />
              ))}
            </View>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Chip label="Add" on={!p.minus} onPress={() => change(p.id, { minus: false })} />
              <Chip label="Cut out" on={!!p.minus} danger onPress={() => change(p.id, { minus: true })} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <SizeBox label={`Piece ${n + 1} ${kind.a.toLowerCase()}`} shown={kind.a} value={p.a} onChange={(t) => change(p.id, { a: t })} />
              {kind.b ? (
                <SizeBox label={`Piece ${n + 1} ${kind.b.toLowerCase()}`} shown={kind.b} value={p.b} onChange={(t) => change(p.id, { b: t })} />
              ) : null}
            </View>
            {kind.hint ? <Text style={[styles.muted, { fontSize: 12 }]}>{kind.hint}</Text> : null}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={[styles.body, { fontWeight: '700', color: p.minus ? colors.danger : colors.text }]}>
                {p.minus ? '− ' : ''}
                {fmt(area)} sq ft
              </Text>
              {pieces.length > 1 ? (
                <Pressable onPress={() => save(pieces.filter((x) => x.id !== p.id))} hitSlop={6} accessibilityRole="button">
                  <Text style={{ color: colors.danger, fontWeight: '600' }}>Remove</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        );
      })}
      <Button label="+  Add a piece" kind="secondary" onPress={() => save([...pieces, { id: newId(), kind: 'rect', a: '', b: '' }])} />
      <Text style={[styles.body, { fontWeight: '800' }]}>Total: {fmt(values.__area ?? 0)} sq ft</Text>
      {shape.edgeLabel ? (
        <View style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={[styles.body, { flex: 1 }]}>{shape.edgeLabel}</Text>
            <TextInput
              value={saved.__edge ?? ''}
              onChangeText={(t) => setInputs({ __edge: numOnly(t) })}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={colors.muted}
              selectTextOnFocus
              accessibilityLabel={shape.edgeLabel}
              style={[styles.input, { width: 80, textAlign: 'right' }]}
            />
            <Text style={[styles.muted, { width: 34 }]}>ft</Text>
          </View>
          <Text style={[styles.muted, { fontSize: 12 }]}>Add up each side as you walk the edge. Amounts that go along the edge need it.</Text>
        </View>
      ) : null}
      {shape.note ? <Text style={[styles.muted, { fontSize: 12 }]}>{shape.note}</Text> : null}
    </View>
  );
}

function RunsEditor({
  calc,
  saved,
  values,
  setInputs,
}: {
  calc: Calculator;
  saved: Record<string, string>;
  values: Record<string, number>;
  setInputs: (change: Record<string, string>) => void;
}) {
  const shape = calc.shape!;
  const runs = parseRuns(saved.__runs);
  const save = (next: string[]) => setInputs({ __runs: JSON.stringify(next) });
  return (
    <View style={{ gap: 8 }}>
      <Text style={[styles.muted, { fontSize: 13 }]}>Enter each straight stretch of {shape.what} on its own line.</Text>
      {runs.map((r, n) => (
        <View key={n} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={[styles.body, { flex: 1 }]}>Run {n + 1}</Text>
          <TextInput
            value={r}
            onChangeText={(t) => save(runs.map((x, i) => (i === n ? numOnly(t) : x)))}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={colors.muted}
            selectTextOnFocus
            accessibilityLabel={`Run ${n + 1}`}
            style={[styles.input, { width: 80, textAlign: 'right' }]}
          />
          <Text style={[styles.muted, { width: 18 }]}>ft</Text>
          {runs.length > 1 ? (
            <Pressable onPress={() => save(runs.filter((_, i) => i !== n))} hitSlop={6} accessibilityLabel={`Remove run ${n + 1}`}>
              <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 18 }}>×</Text>
            </Pressable>
          ) : (
            <View style={{ width: 10 }} />
          )}
        </View>
      ))}
      <Button label="+  Add a run" kind="secondary" onPress={() => save([...runs, ''])} />
      <Text style={[styles.body, { fontWeight: '800' }]}>Total: {fmt(values.__run ?? 0)} ft</Text>
      {shape.note ? <Text style={[styles.muted, { fontSize: 12 }]}>{shape.note}</Text> : null}
    </View>
  );
}

function SizeBox({ label, shown, value, onChange }: { label: string; shown: string; value: string; onChange: (t: string) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Text style={styles.body}>{shown}</Text>
      <TextInput
        value={value}
        onChangeText={(t) => onChange(numOnly(t))}
        keyboardType="decimal-pad"
        placeholder="0"
        placeholderTextColor={colors.muted}
        selectTextOnFocus
        accessibilityLabel={label}
        style={[styles.input, { width: 70, textAlign: 'right' }]}
      />
      <Text style={styles.muted}>{shown === 'Sq ft' ? '' : 'ft'}</Text>
    </View>
  );
}

function Chip({ label, on, danger, onPress }: { label: string; on: boolean; danger?: boolean; onPress: () => void }) {
  const tint = danger ? colors.danger : colors.primary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={{
        paddingVertical: 6,
        paddingHorizontal: 10,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: on ? tint : colors.border,
        backgroundColor: on ? (danger ? '#FBE9E7' : colors.primarySoft) : colors.card,
      }}
    >
      <Text style={{ fontSize: 13, fontWeight: '700', color: on ? tint : colors.muted }}>{label}</Text>
    </Pressable>
  );
}
