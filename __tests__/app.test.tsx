import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import App from '../App';

jest.useFakeTimers();

test('plan a deck, pick materials, check one off at the store', async () => {
  await render(<App />);
  await screen.findByText('My Projects');

  await fireEvent.press(screen.getByText('+  New project'));
  await fireEvent.changeText(screen.getByPlaceholderText('e.g. Backyard deck'), 'Back deck');
  await fireEvent.press(screen.getByText('Deck build'));
  await fireEvent.press(screen.getByText('Next: pick materials'));

  await screen.findByText('Pick materials');
  await fireEvent.press(screen.getByLabelText('Deck screws'));
  await fireEvent.press(screen.getByLabelText('Concrete mix'));
  await fireEvent.press(screen.getAllByLabelText('More')[0]);
  await fireEvent.changeText(screen.getByPlaceholderText('Item name, e.g. Outdoor light fixture'), 'Post cap lights');
  await fireEvent.press(screen.getByText('Add item'));
  await fireEvent.press(screen.getByText('Save list (3 items)'));

  await screen.findByText('Shopping list');
  expect(screen.getByText('2 bags')).toBeTruthy();
  expect(screen.getByText('Post cap lights')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Deck screws'));
  expect(screen.getByText(/of 3 in the cart/)).toBeTruthy();

  await fireEvent.press(screen.getByText('Measurements'));
  expect(screen.getByDisplayValue('Height off the ground')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Deck length (along the house)'), '16');
  await fireEvent.changeText(screen.getByLabelText('Deck depth (out from the house)'), '12');
  await fireEvent.press(screen.getByText('Put these amounts on my list'));
  expect(screen.getByText(/Done: added \d+ and updated 2 on your shopping list/)).toBeTruthy();
  await fireEvent.press(screen.getByText('Shopping list'));
  expect(screen.getByText('Deck boards (5/4x6 or composite)')).toBeTruthy();

  await fireEvent.press(screen.getByText('Notes'));
  await fireEvent.changeText(screen.getByPlaceholderText('e.g. Spring 2027'), 'Spring 2027');

  await fireEvent.press(screen.getByText('‹ Back'));
  await screen.findByText('My Projects');
  expect(screen.getByText('Back deck')).toBeTruthy();
  expect(screen.getByText(/1 of \d+ in the cart/)).toBeTruthy();

  await act(async () => { jest.advanceTimersByTime(500); });
  const AsyncStorage = require('@react-native-async-storage/async-storage');
  const saved = JSON.parse(await AsyncStorage.getItem('diy-supply-list:projects:v1'));
  expect(saved[0].items.length).toBeGreaterThan(10);
  expect(saved[0].calcInputs.length).toBe('16');
  const boards = saved[0].items.find((i: { key: string }) => i.key === 'deck-boards');
  expect(boards.qty).toBe('29');
  expect(boards.detail).toBe('16 ft');
  const screws = saved[0].items.find((i: { key: string }) => i.key === 'deck-screws');
  expect(screws.qty).toBe('2');
  expect(screws.inCart).toBe(true);
  expect(saved[0].plannedFor).toBe('Spring 2027');
});

test('mark a project done, see it under Done, then move it back', async () => {
  await render(<App />);
  await screen.findByText('My Projects');
  await fireEvent.press(screen.getByText('+  New project'));
  await fireEvent.changeText(screen.getByPlaceholderText('e.g. Backyard deck'), 'Guest bath fan');
  await fireEvent.press(screen.getByText('Replace a bathroom fan'));
  await fireEvent.press(screen.getByText('Next: pick materials'));
  await screen.findByText('Pick materials');
  await fireEvent.press(screen.getByLabelText('Bathroom exhaust fan'));
  await fireEvent.press(screen.getByText('Save list (1 item)'));

  await screen.findByText('Shopping list');
  expect(screen.getByText('Delete project')).toBeTruthy();
  await fireEvent.press(screen.getByText('✓  Mark project done'));
  await screen.findByText('My Projects');
  expect(screen.getByText('Done')).toBeTruthy();
  expect(screen.getByText(/✓ Done/)).toBeTruthy();

  await fireEvent.press(screen.getByText('Guest bath fan'));
  await screen.findByText('Shopping list');
  await fireEvent.press(screen.getByText('Move back to active projects'));
  expect(screen.queryByText('Move back to active projects')).toBeNull();
  await fireEvent.press(screen.getByText('Notes'));
  expect(screen.queryByText('Delete project')).toBeNull();
});

test('a saved project shows its drawn picture in the title, not the old emoji', async () => {
  await render(<App />);
  await screen.findByText('My Projects');
  await fireEvent.press(screen.getByText('+  New project'));
  await fireEvent.changeText(screen.getByPlaceholderText('e.g. Backyard deck'), 'Hall bath');
  await fireEvent.press(screen.getByText('Bathroom tile floor'));
  await fireEvent.press(screen.getByText('Next: pick materials'));
  await screen.findByText('Pick materials');
  await fireEvent.press(screen.getByLabelText('Floor tile'));
  await fireEvent.press(screen.getByText('Save list (1 item)'));
  await screen.findByText('Shopping list');
  expect(screen.getAllByText('Hall bath').length).toBeGreaterThan(0);
  expect(screen.queryByText(/🛁/)).toBeNull();
});

test('build an odd-shaped patio from pieces on the Measurements tab', async () => {
  await render(<App />);
  await screen.findByText('My Projects');
  await fireEvent.press(screen.getByText('+  New project'));
  await fireEvent.changeText(screen.getByPlaceholderText('e.g. Backyard deck'), 'Back patio');
  await fireEvent.press(screen.getByText('Lay a paver patio'));
  await fireEvent.press(screen.getByText('Next: pick materials'));
  await screen.findByText('Pick materials');
  await fireEvent.press(screen.getByLabelText('Pavers'));
  await fireEvent.press(screen.getByText('Save list (1 item)'));
  await screen.findByText('Shopping list');
  await fireEvent.press(screen.getByText('Measurements'));

  await fireEvent(screen.getByLabelText('Odd shape? Build it from pieces'), 'valueChange', true);
  await fireEvent.changeText(screen.getByLabelText('Piece 1 length'), '12');
  await fireEvent.changeText(screen.getByLabelText('Piece 1 width'), '10');
  await fireEvent.press(screen.getByText('+  Add a piece'));
  await fireEvent.press(screen.getAllByText('Half circle')[1]);
  await fireEvent.changeText(screen.getByLabelText('Piece 2 across'), '10');
  expect(screen.getByText('Total: 159 sq ft')).toBeTruthy();
  expect(screen.queryByLabelText('Patio length')).toBeNull();
  expect(screen.getByText(/159 sq ft, plus 7% for cuts/)).toBeTruthy();
});

test('paste sizes from 3D Builds, check them, then use them', async () => {
  await render(<App />);
  await screen.findByText('My Projects');
  await fireEvent.press(screen.getByText('+  New project'));
  await fireEvent.changeText(screen.getByPlaceholderText('e.g. Backyard deck'), 'Side patio');
  await fireEvent.press(screen.getByText('Lay a paver patio'));
  await fireEvent.press(screen.getByText('Next: pick materials'));
  await screen.findByText('Pick materials');
  await fireEvent.press(screen.getByLabelText('Pavers'));
  await fireEvent.press(screen.getByText('Save list (1 item)'));
  await screen.findByText('Shopping list');
  await fireEvent.press(screen.getByText('Measurements'));

  await fireEvent.press(screen.getByText('Paste a parts list or sizes'));
  await fireEvent.changeText(screen.getByLabelText('Sizes from 3D Builds'), 'Main: 12 ft x 10 ft\nSide: 6 ft x 4 ft');
  await fireEvent.press(screen.getByText('Read these sizes'));
  expect(screen.getByText(/Odd shape built from 2 pieces/)).toBeTruthy();
  await fireEvent.press(screen.getByText('Use these sizes'));
  expect(screen.getByText(/Done: added the sizes below and filled in Work out amounts/)).toBeTruthy();
  expect(screen.getByText('Total: 144 sq ft')).toBeTruthy();
  expect(screen.getByDisplayValue('3D Builds: Main')).toBeTruthy();
});
