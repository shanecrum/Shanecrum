// Keeps the user's projects in memory and saves them on the phone.
// Nothing leaves the device: there is no account and no server.

import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getTemplate } from './data/templates';
import { Project } from './types';

const STORAGE_KEY = 'diy-supply-list:projects:v1';

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

interface Store {
  loaded: boolean;
  projects: Project[];
  getProject: (id: string) => Project | undefined;
  createProject: (name: string, templateId: string) => Project;
  updateProject: (id: string, change: (p: Project) => Project) => void;
  deleteProject: (id: string) => void;
}

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loaded, setLoaded] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) setProjects(JSON.parse(raw));
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  // Save shortly after each change, so typing notes doesn't write on every key.
  useEffect(() => {
    if (!loaded) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(projects)).catch(() => {});
    }, 300);
  }, [projects, loaded]);

  const getProject = useCallback((id: string) => projects.find((p) => p.id === id), [projects]);

  const createProject = useCallback((name: string, templateId: string) => {
    const template = getTemplate(templateId);
    const now = Date.now();
    const project: Project = {
      id: newId(),
      name: name.trim() || template.name,
      templateId,
      icon: template.icon,
      plannedFor: '',
      createdAt: now,
      updatedAt: now,
      items: [],
      measurements: template.suggestedMeasurements.map((label) => ({ id: newId(), label, value: '' })),
      notes: '',
    };
    setProjects((all) => [project, ...all]);
    return project;
  }, []);

  const updateProject = useCallback((id: string, change: (p: Project) => Project) => {
    setProjects((all) => all.map((p) => (p.id === id ? { ...change(p), updatedAt: Date.now() } : p)));
  }, []);

  const deleteProject = useCallback((id: string) => {
    setProjects((all) => all.filter((p) => p.id !== id));
  }, []);

  const value = useMemo(
    () => ({ loaded, projects, getProject, createProject, updateProject, deleteProject }),
    [loaded, projects, getProject, createProject, updateProject, deleteProject],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore must be used inside StoreProvider');
  return store;
}
