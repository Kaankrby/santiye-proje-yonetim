import type { ProjectDrawingSheet } from './project-drawings.ts';

/**
 * Varsayılan başlangıç pafta listesi boştur; kullanıcılar "Yeni Proje / PDF Yükle"
 * sihirbazıyla kendi Revit/AutoCAD vektörel PDF veya PNG/WebP paftalarını ekleyebilir.
 */
export const DEFAULT_DRAWING_SHEETS: readonly ProjectDrawingSheet[] = [];
