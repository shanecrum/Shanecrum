// Pick materials by picture. Tap a card to add it, set how many, skip the rest.

import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import MaterialPicture from '../components/MaterialPicture';
import { getTemplate } from '../data/templates';
import { Nav } from '../nav';
import { newId, useStore } from '../store';
import { CATEGORY_ORDER, ProjectItem, TemplateMaterial } from '../types';
import { Button, colors, Header, QtyStepper, styles } from '../ui';

export default function PickMaterialsScreen({
  nav,
  projectId,
  afterCreate,
}: {
  nav: Nav;
  projectId: string;
  afterCreate?: boolean;
}) {
  const { getProject, updateProject } = useStore();
  const project = getProject(projectId);
  const template = getTemplate(project?.templateId ?? 'blank');
  const templateKeys = useMemo(() => new Set(template.materials.map((m) => m.id)), [template]);

  // Quantities for chosen template materials, keyed by material id.
  const [chosen, setChosen] = useState<Record<string, string>>(() => {
    const start: Record<string, string> = {};
    project?.items.forEach((i) => {
      if (templateKeys.has(i.key)) start[i.key] = i.qty;
    });
    return start;
  });
  // The user's own items (not from the template).
  const [extras, setExtras] = useState<ProjectItem[]>(
    () => project?.items.filter((i) => !templateKeys.has(i.key)) ?? [],
  );
  const [newName, setNewName] = useState('');
  const [newUnit, setNewUnit] = useState('');
  const [newQty, setNewQty] = useState('1');

  if (!project) return null;

  const toggle = (m: TemplateMaterial) =>
    setChosen((c) => {
      const next = { ...c };
      if (m.id in next) delete next[m.id];
      else next[m.id] = '1';
      return next;
    });

  const addExtra = () => {
    if (!newName.trim()) return;
    setExtras((e) => [
      ...e,
      {
        key: newId(),
        name: newName.trim(),
        icon: '🛠️',
        unit: newUnit.trim() || 'pieces',
        category: 'Other',
        qty: newQty || '1',
        detail: '',
        inCart: false,
        custom: true,
      },
    ]);
    setNewName('');
    setNewUnit('');
    setNewQty('1');
  };

  const save = () => {
    updateProject(project.id, (p) => {
      const existing = new Map(p.items.map((i) => [i.key, i]));
      const fromTemplate: ProjectItem[] = template.materials
        .filter((m) => m.id in chosen)
        .map((m) => {
          const old = existing.get(m.id);
          return {
            key: m.id,
            name: m.name,
            icon: m.icon,
            unit: m.unit,
            category: m.category,
            qty: chosen[m.id] || '1',
            detail: old?.detail ?? '',
            inCart: old?.inCart ?? false,
            custom: false,
          };
        });
      return { ...p, items: [...fromTemplate, ...extras] };
    });
    nav.replace({ name: 'project', projectId: project.id });
  };

  const count = Object.keys(chosen).length + extras.length;
  const groups = CATEGORY_ORDER.map((cat) => ({
    cat,
    materials: template.materials.filter((m) => m.category === cat),
  })).filter((g) => g.materials.length > 0);

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title="Pick materials" onBack={afterCreate ? save : nav.back} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        <Text style={styles.muted}>
          Tap what you'll need for {project.name} and set how many. Skip anything you already have.
        </Text>

        {groups.map(({ cat, materials }) => (
          <View key={cat} style={{ gap: 10 }}>
            <Text style={styles.label}>{cat}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {materials.map((m) => {
                const selected = m.id in chosen;
                return (
                  <Pressable
                    key={m.id}
                    onPress={() => toggle(m)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                    accessibilityLabel={m.name}
                    style={[
                      styles.card,
                      {
                        width: '48%',
                        flexGrow: 1,
                        padding: 12,
                        gap: 6,
                        borderWidth: selected ? 2 : 1,
                        borderColor: selected ? colors.primary : colors.border,
                        backgroundColor: selected ? colors.primarySoft : colors.card,
                      },
                    ]}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <MaterialPicture materialKey={m.id} icon={m.icon} size={38} />
                      <Text style={{ fontSize: 20, color: selected ? colors.primary : colors.border }}>
                        {selected ? '✓' : '○'}
                      </Text>
                    </View>
                    <Text style={[styles.body, { fontWeight: '700' }]}>{m.name}</Text>
                    <Text style={[styles.muted, { fontSize: 12 }]}>Sold in {m.unit}</Text>
                    {selected ? (
                      <View style={{ gap: 6 }}>
                        <QtyStepper value={chosen[m.id]} onChange={(v) => setChosen((c) => ({ ...c, [m.id]: v }))} />
                        {m.tip ? <Text style={[styles.muted, { fontSize: 12, fontStyle: 'italic' }]}>💡 {m.tip}</Text> : null}
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}

        <View style={{ gap: 10 }}>
          <Text style={styles.label}>Your own items</Text>
          {extras.map((e) => (
            <View key={e.key} style={[styles.card, { flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
              <MaterialPicture materialKey={e.key} icon={e.icon} size={26} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.body, { fontWeight: '700' }]}>{e.name}</Text>
                <Text style={styles.muted}>{e.unit}</Text>
              </View>
              <QtyStepper
                value={e.qty}
                onChange={(v) => setExtras((all) => all.map((x) => (x.key === e.key ? { ...x, qty: v } : x)))}
              />
              <Pressable
                onPress={() => setExtras((all) => all.filter((x) => x.key !== e.key))}
                hitSlop={10}
                accessibilityLabel={`Remove ${e.name}`}
              >
                <Text style={{ fontSize: 18, color: colors.danger }}>✕</Text>
              </Pressable>
            </View>
          ))}
          <View style={[styles.card, { gap: 8 }]}>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="Item name, e.g. Outdoor light fixture"
              placeholderTextColor={colors.muted}
              style={styles.input}
            />
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <TextInput
                value={newUnit}
                onChangeText={setNewUnit}
                placeholder="Sold in (pieces, bags…)"
                placeholderTextColor={colors.muted}
                style={[styles.input, { flex: 1 }]}
              />
              <QtyStepper value={newQty} onChange={setNewQty} />
            </View>
            <Button label="Add item" kind="secondary" onPress={addExtra} disabled={!newName.trim()} />
          </View>
        </View>
      </ScrollView>
      <View style={{ padding: 16, borderTopWidth: 1, borderTopColor: colors.border }}>
        <Button label={count === 0 ? 'Save list' : `Save list (${count} ${count === 1 ? 'item' : 'items'})`} onPress={save} />
      </View>
    </KeyboardAvoidingView>
  );
}
