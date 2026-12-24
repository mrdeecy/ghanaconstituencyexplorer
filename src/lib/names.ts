/** "Kumasi Metropolitan" -> "Kumasi", "Ejisu Municipal" -> "Ejisu" (for map labels). */
export const shortName = (name: string) => name.replace(/\s+(Metropolitan|Municipal|District)$/, '');
