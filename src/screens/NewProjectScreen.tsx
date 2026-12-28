// Name a new project and pick what kind of project it is.

import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { TEMPLATES } from '../data/templates';
import ProjectPicture from '../components/ProjectPicture';
import { Nav } from '../nav';
import { useStore } from '../store';
import { Button, colors, Header, styles } from '../ui';

export default function NewProjectScreen({ nav }: { nav: Nav }) {
  const { createProject } = useStore();
  const [name, setName] = useState('');
  const [templateId, setTemplateId] = useState<string | null>(null);

  const chosen = TEMPLATES.find((t) => t.id === templateId);

  const create = () => {
    if (!templateId) return;
    const project = createProject(name, templateId);
    if (chosen && chosen.materials.length > 0) {
      nav.replace({ name: 'pick', projectId: project.id, afterCreate: true });
    } else {
      nav.replace({ name: 'project', projectId: project.id });
    }
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title="New project" onBack={nav.back} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 8 }}>
          <Text style={styles.label}>Project name</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={chosen ? `e.g. ${chosen.name}` : 'e.g. Backyard deck'}
            placeholderTextColor={colors.muted}
            style={styles.input}
            returnKeyType="done"
          />
        </View>

        <View style={{ gap: 8 }}>
          <Text style={styles.label}>What kind of project?</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {TEMPLATES.map((t) => {
              const selected = t.id === templateId;
              return (
                <Pressable
                  key={t.id}
                  onPress={() => setTemplateId(t.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={[
                    styles.card,
                    {
                      width: '48%',
                      flexGrow: 1,
                      alignItems: 'center',
                      gap: 6,
                      paddingVertical: 18,
                      borderWidth: selected ? 2 : 1,
                      borderColor: selected ? colors.primary : colors.border,
                      backgroundColor: selected ? colors.primarySoft : colors.card,
                    },
                  ]}
                >
                  <ProjectPicture templateId={t.id} icon={t.icon} size={64} />
                  <Text style={[styles.body, { fontWeight: '700', textAlign: 'center' }]}>{t.name}</Text>
                  <Text style={[styles.muted, { fontSize: 12, textAlign: 'center' }]} numberOfLines={2}>
                    {t.materials.length > 0 ? `${t.materials.length} materials to pick from` : t.description}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>
      <View style={{ padding: 16 }}>
        <Button
          label={chosen && chosen.materials.length > 0 ? 'Next: pick materials' : 'Create project'}
          onPress={create}
          disabled={!templateId}
        />
      </View>
    </KeyboardAvoidingView>
  );
}
