const platformNames = new Map([
  ['PlayStation 5', 'PS5'],
  ['PlayStation 4', 'PS4'],
  ['PlayStation VR2', 'PS VR2'],
  ['Xbox Series X/S', 'Xbox Series X|S'],
  ['Xbox Series S/X', 'Xbox Series X|S'],
  ['Xbox Series', 'Xbox Series X|S'],
  ['Nintendo Switch', 'Switch'],
  ['Nintendo Switch 2', 'Switch 2'],
  ['macOS', 'Mac']
]);

export function normalizePlatform(name) {
  return platformNames.get(name) ?? name;
}
