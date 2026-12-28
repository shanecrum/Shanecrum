// One project: the shopping list to check off in the store, measurements and notes.

import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Share,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import MaterialPicture from '../components/MaterialPicture';
import ProjectPicture from '../components/ProjectPicture';
import CalculatorCard, { CalculatorLink, hasCalculator } from '../components/CalculatorCard';
import ImportCard from '../components/ImportCard';
import { Nav } from '../nav';
import { newId, useStore } from '../store';
import { CATEGORY_ORDER, Project, ProjectItem } from '../types';
import { Button, colors, Header, QtyStepper, styles } from '../ui';

type Tab = 'list' | 'measure' | 'notes';

export default function ProjectScreen({ nav, projectId }: { nav: Nav; projectId: string }) {
  const { getProject, updateProject, deleteProject } = useStore();
  const project = getProject(projectId);
  const [tab, setTab] = useState<Tab>('list');

  if (!project) return null;
  const update = (change: (p: Project) => Project) => updateProject(project.id, change);

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header
        title={project.name}
        titleIcon={<ProjectPicture templateId={project.templateId} icon={project.icon} size={30} />}
        onBack={nav.back}
      />
      <View style={{ flexDirection: 'row', margin: 16, marginBottom: 4, backgroundColor: colors.primarySoft, borderRadius: 12, padding: 4 }}>
        {(
          [
            ['list', 'Shopping list'],
            ['measure', 'Measurements'],
            ['notes', 'Notes'],
          ] as [Tab, string][]
        ).map(([key, label]) => (
          <Pressable
            key={key}
            onPress={() => setTab(key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === key }}
            style={{
              flex: 1,
              paddingVertical: 9,
              borderRadius: 9,
              alignItems: 'center',
              backgroundColor: tab === key ? colors.card : 'transparent',
            }}
          >
            <Text style={{ fontWeight: '700', color: tab === key ? colors.primary : colors.muted }}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {tab === 'list' ? (
        <ShoppingList
          project={project}
          update={update}
          onEdit={() => nav.push({ name: 'pick', projectId: project.id })}
          onCalc={hasCalculator(project.templateId) ? () => setTab('measure') : undefined}
          onToggleDone={() => {
            const done = !project.doneAt;
            update((p) => ({ ...p, doneAt: done ? Date.now() : undefined }));
            if (done) nav.back();
          }}
          onDelete={() => {
            nav.back();
            deleteProject(project.id);
          }}
        />
      ) : tab === 'measure' ? (
        <Measurements project={project} update={update} />
      ) : (
        <Notes project={project} update={update} />
      )}
    </KeyboardAvoidingView>
  );
}

function ShoppingList({
  project,
  update,
  onEdit,
  onCalc,
  onToggleDone,
  onDelete,
}: {
  project: Project;
  update: (c: (p: Project) => Project) => void;
  onEdit: () => void;
  onCalc?: () => void;
  onToggleDone: () => void;
  onDelete: () => void;
}) {
  const [hideDone, setHideDone] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);

  const setItem = (key: string, change: Partial<ProjectItem>) =>
    update((p) => ({ ...p, items: p.items.map((i) => (i.key === key ? { ...i, ...change } : i)) }));

  const total = project.items.length;
  const got = project.items.filter((i) => i.inCart).length;

  const share = () => {
    const lines = CATEGORY_ORDER.flatMap((cat) => {
      const items = project.items.filter((i) => i.category === cat);
      if (items.length === 0) return [];
      return [
        `\n${cat}`,
        ...items.map((i) => `${i.inCart ? '☑' : '☐'} ${i.qty} ${i.unit} – ${i.name}${i.detail ? ` (${i.detail})` : ''}`),
      ];
    });
    const measures = project.measurements.filter((m) => m.value.trim());
    const text = [
      `${project.name} – shopping list`,
      ...lines,
      ...(measures.length ? ['\nMeasurements', ...measures.map((m) => `${m.label}: ${m.value}`)] : []),
    ].join('\n');
    Share.share({ message: text }).catch(() => {});
  };

  if (total === 0) {
    return (
      <View style={{ flex: 1, padding: 24, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <Text style={{ fontSize: 48 }}>🛒</Text>
        <Text style={[styles.h2, { textAlign: 'center' }]}>Your list is empty</Text>
        <Text style={[styles.muted, { textAlign: 'center' }]}>Add materials now so nothing gets forgotten at the store.</Text>
        <Button label="Add materials" onPress={onEdit} style={{ alignSelf: 'stretch' }} />
        {onCalc ? <Button label="Work out amounts from your sizes" kind="secondary" onPress={onCalc} style={{ alignSelf: 'stretch' }} /> : null}
        <View style={{ alignSelf: 'stretch', marginTop: 12 }}>
          <ProjectActions project={project} onToggleDone={onToggleDone} onDelete={onDelete} />
        </View>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      {project.doneAt ? (
        <View style={[styles.card, { backgroundColor: colors.primarySoft, borderColor: colors.primary }]}>
          <Text style={[styles.body, { fontWeight: '700', color: colors.primary }]}>
            ✓ Done on {new Date(project.doneAt).toLocaleDateString()}
          </Text>
        </View>
      ) : null}
      <View style={[styles.card, { gap: 8 }]}>
        <Text style={styles.body}>
          <Text style={{ fontWeight: '800' }}>{got}</Text> of {total} in the cart
        </Text>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.primarySoft }}>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.primary, width: `${(got / total) * 100}%` }} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={styles.muted}>Hide items already in the cart</Text>
          <Switch value={hideDone} onValueChange={setHideDone} trackColor={{ true: colors.primary }} />
        </View>
      </View>

      {CATEGORY_ORDER.map((cat) => {
        const items = project.items.filter((i) => i.category === cat && !(hideDone && i.inCart));
        if (items.length === 0) return null;
        return (
          <View key={cat} style={{ gap: 8 }}>
            <Text style={styles.label}>{cat}</Text>
            {items.map((i) => (
              <View key={i.key} style={[styles.card, { padding: 0, overflow: 'hidden' }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Pressable
                    onPress={() => setItem(i.key, { inCart: !i.inCart })}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: i.inCart }}
                    accessibilityLabel={i.name}
                    style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}
                  >
                    <View
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 8,
                        borderWidth: 2,
                        borderColor: i.inCart ? colors.primary : colors.border,
                        backgroundColor: i.inCart ? colors.primary : '#fff',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {i.inCart ? <Text style={{ color: '#fff', fontWeight: '900' }}>✓</Text> : null}
                    </View>
                    <MaterialPicture materialKey={i.key} icon={i.icon} size={28} faded={i.inCart} />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.body,
                          { fontWeight: '700' },
                          i.inCart && { color: colors.done, textDecorationLine: 'line-through' },
                        ]}
                      >
                        {i.name}
                      </Text>
                      <Text style={styles.muted}>
                        {i.qty} {i.unit}
                        {i.detail ? `  ·  ${i.detail}` : ''}
                      </Text>
                    </View>
                  </Pressable>
                  <Pressable
                    onPress={() => setEditing(editing === i.key ? null : i.key)}
                    hitSlop={8}
                    style={{ padding: 14 }}
                    accessibilityLabel={`Edit ${i.name}`}
                  >
                    <Text style={{ fontSize: 16, color: colors.primary, fontWeight: '700' }}>
                      {editing === i.key ? 'Done' : 'Edit'}
                    </Text>
                  </Pressable>
                </View>
                {editing === i.key ? (
                  <View style={{ padding: 12, paddingTop: 0, gap: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Text style={styles.muted}>How many {i.unit}?</Text>
                      <QtyStepper value={i.qty} onChange={(v) => setItem(i.key, { qty: v })} />
                    </View>
                    <TextInput
                      value={i.detail}
                      onChangeText={(t) => setItem(i.key, { detail: t })}
                      placeholder="Size, length, color or brand (e.g. 12 ft, pressure treated)"
                      placeholderTextColor={colors.muted}
                      style={styles.input}
                    />
                    <Pressable
                      onPress={() => update((p) => ({ ...p, items: p.items.filter((x) => x.key !== i.key) }))}
                      hitSlop={6}
                    >
                      <Text style={{ color: colors.danger, fontWeight: '600' }}>Remove from list</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            ))}
          </View>
        );
      })}

      {onCalc ? <CalculatorLink onPress={onCalc} /> : null}
      <View style={{ gap: 10, marginTop: 6 }}>
        <Button label="Add or change materials" kind="secondary" onPress={onEdit} />
        <Button label="Share or text this list" kind="secondary" onPress={share} />
        {got > 0 ? (
          <Button
            label="Uncheck everything (new store trip)"
            kind="secondary"
            onPress={() => update((p) => ({ ...p, items: p.items.map((i) => ({ ...i, inCart: false })) }))}
          />
        ) : null}
      </View>
      <View style={{ marginTop: 18 }}>
        <ProjectActions project={project} onToggleDone={onToggleDone} onDelete={onDelete} />
      </View>
    </ScrollView>
  );
}

function Measurements({ project, update }: { project: Project; update: (c: (p: Project) => Project) => void }) {
  const setM = (id: string, change: { label?: string; value?: string }) =>
    update((p) => ({ ...p, measurements: p.measurements.map((m) => (m.id === id ? { ...m, ...change } : m)) }));

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <ImportCard project={project} update={update} />
      <CalculatorCard project={project} update={update} />
      <Text style={[styles.label, { marginTop: 6 }]}>Other measurements and notes</Text>
      <Text style={styles.muted}>Write down sizes while you're on site, so they're with you at the store.</Text>
      {project.measurements.map((m) => (
        <View key={m.id} style={[styles.card, { flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
          <TextInput
            value={m.label}
            onChangeText={(t) => setM(m.id, { label: t })}
            placeholder="What (e.g. Wall length)"
            placeholderTextColor={colors.muted}
            style={[styles.input, { flex: 1.3, borderWidth: 0, paddingHorizontal: 4, fontWeight: '600' }]}
          />
          <TextInput
            value={m.value}
            onChangeText={(t) => setM(m.id, { value: t })}
            placeholder={`e.g. 12' 6"`}
            placeholderTextColor={colors.muted}
            style={[styles.input, { flex: 1 }]}
          />
          <Pressable
            onPress={() => update((p) => ({ ...p, measurements: p.measurements.filter((x) => x.id !== m.id) }))}
            hitSlop={10}
            accessibilityLabel={`Remove ${m.label || 'measurement'}`}
          >
            <Text style={{ fontSize: 18, color: colors.danger }}>✕</Text>
          </Pressable>
        </View>
      ))}
      <Button
        label="+  Add a measurement"
        kind="secondary"
        onPress={() =>
          update((p) => ({ ...p, measurements: [...p.measurements, { id: newId(), label: '', value: '' }] }))
        }
      />
    </ScrollView>
  );
}

function Notes({ project, update }: { project: Project; update: (c: (p: Project) => Project) => void }) {
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <View style={{ gap: 6 }}>
        <Text style={styles.label}>Project name</Text>
        <TextInput value={project.name} onChangeText={(t) => update((p) => ({ ...p, name: t }))} style={styles.input} />
      </View>
      <View style={{ gap: 6 }}>
        <Text style={styles.label}>When do you plan to start?</Text>
        <TextInput
          value={project.plannedFor}
          onChangeText={(t) => update((p) => ({ ...p, plannedFor: t }))}
          placeholder="e.g. Spring 2027"
          placeholderTextColor={colors.muted}
          style={styles.input}
        />
      </View>
      <View style={{ gap: 6 }}>
        <Text style={styles.label}>Notes and ideas</Text>
        <TextInput
          value={project.notes}
          onChangeText={(t) => update((p) => ({ ...p, notes: t }))}
          placeholder="Ideas, colors, which store has it, questions to ask…"
          placeholderTextColor={colors.muted}
          multiline
          textAlignVertical="top"
          style={[styles.input, { minHeight: 180 }]}
        />
      </View>
      <Text style={[styles.muted, { fontSize: 12 }]}>
        Started {new Date(project.createdAt).toLocaleDateString()}. Everything saves on its own.
      </Text>
    </ScrollView>
  );
}

/** Bottom of the shopping list: mark the project done (or active again) and delete it. */
function ProjectActions({
  project,
  onToggleDone,
  onDelete,
}: {
  project: Project;
  onToggleDone: () => void;
  onDelete: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <View style={{ gap: 10 }}>
      <Button label={project.doneAt ? 'Move back to active projects' : '✓  Mark project done'} onPress={onToggleDone} />
      {confirming ? (
        <View style={[styles.card, { gap: 10 }]}>
          <Text style={styles.body}>Delete {project.name} and its list from this phone?</Text>
          <Button label="Yes, delete it" kind="danger" onPress={onDelete} />
          <Button label="Keep it" kind="secondary" onPress={() => setConfirming(false)} />
        </View>
      ) : (
        <Button label="Delete project" kind="danger" onPress={() => setConfirming(true)} />
      )}
    </View>
  );
}
