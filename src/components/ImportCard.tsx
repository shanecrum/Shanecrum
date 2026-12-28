// "Bring in sizes from Claude 3D Builds": open an STL or 3MF file that 3D Builds exported,
// or paste a parts list or sizes copied from it. Shows what was found before anything changes.

import React, { useState } from 'react';
import { Platform, Pressable, Switch, Text, TextInput, View } from 'react-native';
import { getCalculator } from '../data/calculators';
import { FT_PER, Mesh, measureMesh, MeshSize, parse3MF, parseSizesText, parseSTL, Unit, UNIT_NAMES } from '../data/importers';
import { ImportPlan, planFromModel, planFromText } from '../data/importPlan';
import { newId } from '../store';
import { Project } from '../types';
import { Button, colors, styles } from '../ui';

type Stage =
  | { name: 'idle'; message?: string }
  | { name: 'paste'; text: string }
  | { name: 'stl'; file: string; mesh: Mesh; unit: Unit }
  | { name: 'preview'; source: string; plan: ImportPlan; size?: MeshSize };

/** Reads a picked file's bytes on a phone or in a browser. */
async function readPicked(asset: { uri: string; file?: File }): Promise<Uint8Array> {
  if (Platform.OS === 'web' && asset.file) return new Uint8Array(await asset.file.arrayBuffer());
  // Loaded here so the web build and tests don't need the native module.
  const { File: FsFile } = require('expo-file-system');
  return new Uint8Array(await new FsFile(asset.uri).arrayBuffer());
}

export default function ImportCard({ project, update }: { project: Project; update: (c: (p: Project) => Project) => void }) {
  const calc = getCalculator(project.templateId);
  const [stage, setStage] = useState<Stage>({ name: 'idle' });
  const [addMeasures, setAddMeasures] = useState(true);
  const [fillCalc, setFillCalc] = useState(true);

  const preview = (source: string, plan: ImportPlan, size?: MeshSize) => {
    setAddMeasures(plan.measurements.length > 0);
    setFillCalc(plan.calcLines.length > 0);
    setStage({ name: 'preview', source, plan, size });
  };

  const fromMesh = (file: string, mesh: Mesh, ftPerUnit: number, unitText: string) => {
    const size = measureMesh(mesh, ftPerUnit);
    if (!size.triangles) return setStage({ name: 'idle', message: `${file} has no shapes in it.` });
    preview(`${file} (${unitText})`, planFromModel(calc, size), size);
  };

  const pickFile = async () => {
    try {
      const DocumentPicker = require('expo-document-picker');
      const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      const name: string = asset.name ?? 'file';
      const ext = name.toLowerCase().split('.').pop();
      if (ext === 'step' || ext === 'stp') {
        return setStage({
          name: 'idle',
          message: 'STEP files can\'t be read here. In 3D Builds, export the design as 3MF or STL instead, or copy its parts list and paste it.',
        });
      }
      if (ext !== 'stl' && ext !== '3mf') {
        return setStage({ name: 'idle', message: 'Choose an STL or 3MF file exported from Claude 3D Builds.' });
      }
      const bytes = await readPicked(asset);
      if (ext === '3mf') {
        const { mesh, ftPerUnit, unitName } = parse3MF(bytes);
        fromMesh(name, mesh, ftPerUnit, `sizes in ${unitName}s`);
      } else {
        setStage({ name: 'stl', file: name, mesh: parseSTL(bytes), unit: 'mm' });
      }
    } catch (e) {
      setStage({ name: 'idle', message: e instanceof Error ? e.message : 'That file couldn\'t be read.' });
    }
  };

  const apply = (plan: ImportPlan) => {
    update((p) => {
      const have = new Set(p.measurements.map((m) => `${m.label}|${m.value}`));
      const extra = addMeasures
        ? plan.measurements.filter((m) => !have.has(`${m.label}|${m.value}`)).map((m) => ({ id: newId(), ...m }))
        : [];
      return {
        ...p,
        measurements: [...p.measurements, ...extra],
        calcInputs: fillCalc ? { ...(p.calcInputs ?? {}), ...plan.calcChanges } : p.calcInputs,
      };
    });
    const parts = [addMeasures && plan.measurements.length ? 'added the sizes below' : '', fillCalc && plan.calcLines.length ? 'filled in Work out amounts' : ''].filter(Boolean);
    setStage({ name: 'idle', message: parts.length ? `Done: ${parts.join(' and ')}.` : 'Nothing was changed.' });
  };

  return (
    <View style={[styles.card, { gap: 10 }]}>
      <Text style={styles.h2}>Bring in sizes from Claude 3D Builds</Text>

      {stage.name === 'idle' ? (
        <>
          <Text style={styles.muted}>
            Open an STL or 3MF file you exported from 3D Builds, or paste a parts list or sizes copied from it. You'll see
            what was found before anything changes.
          </Text>
          <Button label="Open a 3D file (STL or 3MF)" kind="secondary" onPress={pickFile} />
          <Button label="Paste a parts list or sizes" kind="secondary" onPress={() => setStage({ name: 'paste', text: '' })} />
          {stage.message ? <Text style={[styles.body, { color: colors.primary, fontWeight: '600' }]}>{stage.message}</Text> : null}
        </>
      ) : null}

      {stage.name === 'paste' ? (
        <>
          <TextInput
            value={stage.text}
            onChangeText={(t) => setStage({ name: 'paste', text: t })}
            placeholder={'e.g.\nMain deck: 16 ft x 12 ft\nLanding: 6\' 6" x 4\'\nRail run A: 24 ft'}
            placeholderTextColor={colors.muted}
            multiline
            textAlignVertical="top"
            accessibilityLabel="Sizes from 3D Builds"
            style={[styles.input, { minHeight: 140 }]}
          />
          <Text style={[styles.muted, { fontSize: 12 }]}>Sizes need units (ft, in, mm, cm or m), like 16 ft x 12 ft or 1800 mm.</Text>
          <Button
            label="Read these sizes"
            onPress={() => {
              const found = parseSizesText(stage.text);
              if (!found.rects.length && !found.lengths.length && !found.areas.length) {
                return setStage({ name: 'idle', message: 'No sizes with units were found in that text.' });
              }
              preview('pasted text', planFromText(calc, found));
            }}
          />
          <Button label="Cancel" kind="secondary" onPress={() => setStage({ name: 'idle' })} />
        </>
      ) : null}

      {stage.name === 'stl' ? (
        <StlUnits
          file={stage.file}
          mesh={stage.mesh}
          unit={stage.unit}
          onUnit={(u) => setStage({ ...stage, unit: u })}
          onNext={() => fromMesh(stage.file, stage.mesh, FT_PER[stage.unit], `sizes in ${UNIT_NAMES[stage.unit]}`)}
          onCancel={() => setStage({ name: 'idle' })}
        />
      ) : null}

      {stage.name === 'preview' ? (
        <>
          <Text style={styles.muted}>From {stage.source}. Check these before you use them.</Text>
          {stage.plan.measurements.length ? (
            <View style={{ gap: 6 }}>
              <Row label={`Add ${stage.plan.measurements.length} size${stage.plan.measurements.length > 1 ? 's' : ''} to Measurements`} value={addMeasures} onChange={setAddMeasures} />
              {stage.plan.measurements.map((m, i) => (
                <Text key={i} style={styles.body}>
                  • {m.label.replace(/^3D Builds: /, '')}: <Text style={{ fontWeight: '700' }}>{m.value}</Text>
                </Text>
              ))}
            </View>
          ) : null}
          {stage.plan.calcLines.length ? (
            <View style={{ gap: 6 }}>
              <Row label="Fill in Work out amounts" value={fillCalc} onChange={setFillCalc} />
              {stage.plan.calcLines.map((l, i) => (
                <Text key={i} style={styles.body}>
                  • {l}
                </Text>
              ))}
            </View>
          ) : (
            <Text style={[styles.muted, { fontSize: 13 }]}>None of these sizes fit this project's calculator, so it stays as it is.</Text>
          )}
          <Button label="Use these sizes" onPress={() => apply(stage.plan)} />
          <Button label="Cancel" kind="secondary" onPress={() => setStage({ name: 'idle' })} />
        </>
      ) : null}
    </View>
  );
}

function StlUnits({
  file,
  mesh,
  unit,
  onUnit,
  onNext,
  onCancel,
}: {
  file: string;
  mesh: Mesh;
  unit: Unit;
  onUnit: (u: Unit) => void;
  onNext: () => void;
  onCancel: () => void;
}) {
  const s = measureMesh(mesh, FT_PER[unit], 40);
  return (
    <>
      <Text style={styles.body}>STL files don't say what units they use. Which units is {file} in?</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(['mm', 'cm', 'm', 'in', 'ft'] as Unit[]).map((u) => (
          <Pressable
            key={u}
            onPress={() => onUnit(u)}
            accessibilityRole="button"
            accessibilityState={{ selected: unit === u }}
            style={{
              paddingVertical: 6,
              paddingHorizontal: 12,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: unit === u ? colors.primary : colors.border,
              backgroundColor: unit === u ? colors.primarySoft : colors.card,
            }}
          >
            <Text style={{ fontWeight: '700', color: unit === u ? colors.primary : colors.muted }}>{UNIT_NAMES[u]}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.muted}>
        In {UNIT_NAMES[unit]}, it's about {Math.round(s.x * 10) / 10} x {Math.round(s.y * 10) / 10} ft. Pick the units that give
        a size that looks right.
      </Text>
      <Button label="Next" onPress={onNext} />
      <Button label="Cancel" kind="secondary" onPress={onCancel} />
    </>
  );
}

function Row({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <Text style={[styles.body, { flex: 1, fontWeight: '700' }]}>{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.primary }} accessibilityLabel={label} />
    </View>
  );
}
