// ============ Game configuration ============
// The birthday is confirmed on the first launch screen and can be changed later in
// «Меню → Настройки». This default is only used to pre-fill the date picker.
export const CONFIG = {
  version: '3.0.0',
  // month: 1..12, day: 1..31
  defaultBirthday: { month: 12, day: 16 },
  defaultName: '',
  // real-time needs decay per hour (same rates are used for offline progress)
  decay: { food: 2.4, clean: 1.4, mood: 1.0, love: 0.3 },
  // how often the save is written while playing (ms)
  autosaveMs: 12000,
  // real-time day length multiplier for the visual day/night cycle
  timeFlow: 1,
};
