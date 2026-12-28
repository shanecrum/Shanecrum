// First screen: the user's saved projects.

import React from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { Nav } from '../nav';
import { useStore } from '../store';
import { Project } from '../types';
import { Button, colors, Header, styles } from '../ui';
import ProjectPicture from '../components/ProjectPicture';

export default function HomeScreen({ nav }: { nav: Nav }) {
  const { projects } = useStore();
  const active = projects.filter((p) => !p.doneAt);
  const done = projects.filter((p) => p.doneAt).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));

  const row = (p: Project) => {
    const total = p.items.length;
    const got = p.items.filter((i) => i.inCart).length;
    return (
      <Pressable
        onPress={() => nav.push({ name: 'project', projectId: p.id })}
        style={({ pressed }) => [
          styles.card,
          { flexDirection: 'row', alignItems: 'center', gap: 14, opacity: pressed ? 0.85 : p.doneAt ? 0.75 : 1 },
        ]}
      >
        <ProjectPicture templateId={p.templateId} icon={p.icon} size={52} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={[styles.body, { fontWeight: '700', fontSize: 17 }]} numberOfLines={1}>
            {p.name}
          </Text>
          <Text style={styles.muted}>
            {p.doneAt
              ? `✓ Done ${new Date(p.doneAt).toLocaleDateString()}`
              : total === 0
                ? 'No materials yet'
                : `${got} of ${total} in the cart`}
            {!p.doneAt && p.plannedFor ? `  ·  ${p.plannedFor}` : ''}
          </Text>
          {total > 0 && !p.doneAt ? (
            <View style={{ height: 5, borderRadius: 3, backgroundColor: colors.primarySoft, marginTop: 4 }}>
              <View style={{ height: 5, borderRadius: 3, backgroundColor: colors.primary, width: `${(got / total) * 100}%` }} />
            </View>
          ) : null}
        </View>
        <Text style={{ fontSize: 22, color: colors.muted }}>›</Text>
      </Pressable>
    );
  };

  return (
    <View style={styles.screen}>
      <Header
        title="My Projects"
        right={
          <Pressable onPress={() => nav.push({ name: 'about' })} hitSlop={12} accessibilityLabel="About and privacy">
            <Text style={{ fontSize: 20, color: colors.primary }}>ⓘ</Text>
          </Pressable>
        }
      />
      <FlatList
        data={active}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ padding: 16, gap: 12, flexGrow: 1 }}
        ListEmptyComponent={done.length > 0 ? undefined : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 }}>
            <Text style={{ fontSize: 56 }}>🧰</Text>
            <Text style={[styles.h2, { textAlign: 'center' }]}>Plan it now, buy it right later</Text>
            <Text style={[styles.muted, { textAlign: 'center', lineHeight: 20 }]}>
              Start a project, pick the materials you need, and jot down your measurements. Your list is
              ready whenever you get to the store.
            </Text>
          </View>
        )}
        renderItem={({ item }) => row(item)}
        ListFooterComponent={
          done.length > 0 ? (
            <View style={{ gap: 12, marginTop: active.length > 0 ? 12 : 0 }}>
              <Text style={styles.label}>Done</Text>
              {done.map((p) => (
                <React.Fragment key={p.id}>{row(p)}</React.Fragment>
              ))}
            </View>
          ) : undefined
        }
      />
      <View style={{ padding: 16 }}>
        <Button label="+  New project" onPress={() => nav.push({ name: 'new' })} />
      </View>
    </View>
  );
}
