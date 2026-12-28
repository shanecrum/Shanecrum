import { StatusBar } from 'expo-status-bar';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Nav, Route } from './src/nav';
import AboutScreen from './src/screens/AboutScreen';
import HomeScreen from './src/screens/HomeScreen';
import NewProjectScreen from './src/screens/NewProjectScreen';
import PickMaterialsScreen from './src/screens/PickMaterialsScreen';
import ProjectScreen from './src/screens/ProjectScreen';
import { StoreProvider, useStore } from './src/store';
import { colors } from './src/ui';

function Screens() {
  const { loaded } = useStore();
  const [stack, setStack] = useState<Route[]>([{ name: 'home' }]);

  const nav: Nav = useMemo(
    () => ({
      push: (r) => setStack((s) => [...s, r]),
      replace: (r) => setStack((s) => [...s.slice(0, -1), r]),
      back: () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)),
      reset: (r) => setStack([r]),
    }),
    [],
  );

  if (!loaded) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const route = stack[stack.length - 1];
  switch (route.name) {
    case 'new':
      return <NewProjectScreen nav={nav} />;
    case 'pick':
      return <PickMaterialsScreen key={route.projectId} nav={nav} projectId={route.projectId} afterCreate={route.afterCreate} />;
    case 'project':
      return <ProjectScreen key={route.projectId} nav={nav} projectId={route.projectId} />;
    case 'about':
      return <AboutScreen nav={nav} />;
    default:
      return <HomeScreen nav={nav} />;
  }
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
          <Screens />
        </SafeAreaView>
      </StoreProvider>
      <StatusBar style="dark" />
    </SafeAreaProvider>
  );
}
